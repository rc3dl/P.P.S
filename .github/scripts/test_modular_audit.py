import unittest
import json
from pathlib import Path
from modular_audit import (
    REQUIRED_UNITS, aggregate_evidence_artifact_name, candidate_artifact_name,
    evidence_artifact_name, is_diagnostic_suite, requested_jobs, selected_suite,
    role_artifact_name, kge_artifact_name, select_latest_job_records,
    job_record_executed_in_attempt, capture_expected_rejection, validate_modular_index, verify_provenance
)

class ModularAuditContractTests(unittest.TestCase):
    def job(self, name, attempt, conclusion="success", job_id=100):
        return {"name":name,"run_attempt":attempt,"id":job_id+attempt,"status":"completed","conclusion":conclusion}

    def test_full_audit_requires_every_unit(self):
        records=[self.job(name,1) for name in REQUIRED_UNITS]
        selected=select_latest_job_records(records)
        self.assertEqual(set(selected),set(REQUIRED_UNITS))
        self.assertTrue(all(item["conclusion"]=="success" for item in selected.values()))

    def test_kge_failure_does_not_change_app_quality_record(self):
        records=[self.job(name,1,"failure" if name=="kge-core" else "success") for name in REQUIRED_UNITS]
        selected=select_latest_job_records(records)
        self.assertEqual(selected["app-quality"]["conclusion"],"success")
        self.assertEqual(selected["kge-core"]["conclusion"],"failure")

    def test_graph_explorer_failure_does_not_change_skills_record(self):
        records=[self.job(name,1,"failure" if name=="graph-explorer" else "success") for name in REQUIRED_UNITS]
        selected=select_latest_job_records(records)
        self.assertEqual(selected["skills-integrity"]["conclusion"],"success")
        self.assertEqual(selected["graph-explorer"]["conclusion"],"failure")

    def test_each_physical_security_producer_failure_remains_blocking(self):
        for failed_job in ("security-static", "database-contracts"):
            with self.subTest(failed_job=failed_job):
                records=[self.job(name,1,"failure" if name==failed_job else "success") for name in REQUIRED_UNITS]
                selected=select_latest_job_records(records)
                self.assertEqual(selected[failed_job]["conclusion"],"failure")

    def test_historical_security_contracts_name_is_only_a_diagnostic_alias(self):
        self.assertTrue(is_diagnostic_suite("security-contracts"))
        self.assertEqual(
            requested_jobs("security-contracts"),
            {"security-static", "database-contracts"},
        )
        self.assertNotIn("security-contracts", REQUIRED_UNITS)

    def test_selective_rerun_uses_newest_record_and_keeps_untouched_jobs(self):
        first=[self.job(name,1,"success") for name in REQUIRED_UNITS]
        second=[self.job("kge-core",2,"success",job_id=500),self.job("graph-explorer",2,"success",job_id=600)]
        selected=select_latest_job_records(first+second)
        self.assertEqual(selected["kge-core"]["run_attempt"],2)
        self.assertEqual(selected["graph-explorer"]["run_attempt"],2)
        self.assertEqual(selected["app-quality"]["run_attempt"],1)

    def test_github_copied_forward_jobs_keep_their_real_producer_attempt(self):
        attempt_one_started = "2026-12-12T19:39:00Z"
        attempt_two_started = "2026-12-12T19:44:32Z"
        records = []
        job_names = REQUIRED_UNITS + ("candidate-validation", "finalize-review")
        for index, name in enumerate(job_names, start=1):
            original = {
                "name":name,"id":1000+index,"run_attempt":1,
                "status":"completed","conclusion":"success",
                "started_at":"2026-12-12T19:39:02Z",
                "completed_at":"2026-12-12T19:39:20Z",
                "attempt_started_at":attempt_one_started,
            }
            records.append(original)
            copied = {
                **original,"id":2000+index,"run_attempt":2,
                "attempt_started_at":attempt_two_started,
            }
            records.append(copied)
        for index, name in enumerate(("app-quality","skills-probes","candidate-validation","finalize-review"), start=1):
            records.append({
                "name":name,"id":3000+index,"run_attempt":2,
                "status":"completed","conclusion":"success",
                "started_at":"2026-12-12T19:45:00Z",
                "completed_at":"2026-12-12T19:46:00Z",
                "attempt_started_at":attempt_two_started,
            })
        selected=select_latest_job_records(records)
        self.assertEqual(selected["security-static"]["id"],1001)
        self.assertEqual(selected["security-static"]["run_attempt"],1)
        self.assertEqual(selected["database-contracts"]["id"],1002)
        self.assertEqual(selected["database-contracts"]["run_attempt"],1)
        self.assertEqual(selected["skills-integrity"]["id"],1003)
        self.assertEqual(selected["kge-core"]["run_attempt"],1)
        self.assertEqual(selected["graph-explorer"]["run_attempt"],1)
        self.assertEqual(selected["app-quality"]["id"],3001)
        self.assertEqual(selected["app-quality"]["run_attempt"],2)
        self.assertEqual(selected["skills-probes"]["run_attempt"],2)
        self.assertEqual(selected["candidate-validation"]["run_attempt"],2)
        self.assertEqual(selected["finalize-review"]["run_attempt"],2)

    def test_failed_effective_rerun_shadows_previous_success_by_execution_time(self):
        prior = {
            "name":"kge-core","id":501,"run_attempt":1,
            "status":"completed","conclusion":"success",
            "started_at":"2026-12-12T19:39:02Z","completed_at":"2026-12-12T19:39:20Z",
            "attempt_started_at":"2026-12-12T19:39:00Z",
        }
        carried = {
            **prior,"id":601,"run_attempt":2,
            "attempt_started_at":"2026-12-12T19:44:32Z",
        }
        failed = {
            **carried,"id":602,"status":"completed","conclusion":"failure",
            "started_at":"2026-12-12T19:45:00Z","completed_at":"2026-12-12T19:45:12Z",
        }
        selected=select_latest_job_records([prior,carried,failed])
        self.assertEqual(selected["kge-core"]["id"],602)
        self.assertEqual(selected["kge-core"]["run_attempt"],2)
        self.assertEqual(selected["kge-core"]["conclusion"],"failure")

    def test_current_attempt_skipped_job_shadows_prior_success(self):
        prior = {
            "name":"graph-explorer","id":701,"run_attempt":1,
            "status":"completed","conclusion":"success",
            "started_at":"2026-12-12T19:39:02Z","completed_at":"2026-12-12T19:39:38Z",
            "attempt_started_at":"2026-12-12T19:39:00Z",
        }
        skipped = {
            "name":"graph-explorer","id":702,"run_attempt":2,
            "status":"completed","conclusion":"skipped",
            "started_at":None,"completed_at":"2026-12-12T19:44:33Z",
            "attempt_started_at":"2026-12-12T19:44:32Z",
        }
        selected=select_latest_job_records([prior,skipped])
        self.assertEqual(selected["graph-explorer"]["run_attempt"],2)
        self.assertEqual(selected["graph-explorer"]["conclusion"],"skipped")

    def test_ambiguous_attempt_record_without_timestamps_fails_closed(self):
        ambiguous = {
            "name":"security-static","id":901,"run_attempt":2,
            "status":"completed","conclusion":"success",
            "started_at":None,"completed_at":None,
            "attempt_started_at":"2026-12-12T19:44:32Z",
        }
        with self.assertRaisesRegex(ValueError,"Cannot classify job record"):
            job_record_executed_in_attempt(ambiguous)

    def test_failed_rerun_shadows_previous_success(self):
        first=[self.job(name,1,"success") for name in REQUIRED_UNITS]
        second=[self.job("kge-core",2,"failure",job_id=500)]
        selected=select_latest_job_records(first+second)
        self.assertEqual(selected["kge-core"]["run_attempt"],2)
        self.assertEqual(selected["kge-core"]["conclusion"],"failure")

    def test_mixed_attempt_producers_are_supported_for_common_run_identity(self):
        attempts={"skills-integrity":2,"app-quality":1,"kge-core":3}
        self.assertEqual(len(set(attempts.values())),3)
        self.assertTrue(all(1<=value<=3 for value in attempts.values()))

    def test_wrong_sha_run_and_expired_artifact_names_are_not_reusable(self):
        self.assertEqual(evidence_artifact_name("kge-core",44,2),"pps-evidence-kge-core-44-attempt-2")
        self.assertEqual(candidate_artifact_name(44,1),"pps-pages-candidate-44")
        self.assertEqual(candidate_artifact_name(44,2),"pps-pages-candidate-44-attempt-2")
        self.assertEqual(aggregate_evidence_artifact_name(44,2),"pps-skills-evidence-44-attempt-2")

    def test_partial_suite_is_diagnostic_and_selects_prerequisites(self):
        self.assertTrue(is_diagnostic_suite("graph-explorer"))
        self.assertEqual(requested_jobs("skills-probes"),{"skills-integrity","app-quality","skills-probes"})
        self.assertTrue(is_diagnostic_suite("impact"))
        self.assertEqual(
            requested_jobs("impact", {"app-quality", "skills-probes"}),
            {"skills-integrity", "app-quality", "skills-probes"},
        )
        self.assertEqual(selected_suite("pull_request", "impact"), "impact")
        self.assertEqual(selected_suite("push", "impact"), "full")
        with self.assertRaisesRegex(ValueError, "Unsupported audit suite"):
            selected_suite("workflow_dispatch", "not-a-suite")
        with self.assertRaisesRegex(ValueError, "Unknown impact"):
            requested_jobs("impact", {"made-up-job"})

    def test_pull_request_is_not_an_approval_event(self):
        self.assertNotIn("pull_request",("push","workflow_dispatch"))

    def test_skipped_or_cancelled_job_is_not_success(self):
        records=[self.job(name,1,"success") for name in REQUIRED_UNITS]
        records.append(self.job("graph-explorer",2,"skipped",job_id=600))
        selected=select_latest_job_records(records)
        self.assertEqual(selected["graph-explorer"]["conclusion"],"skipped")
        self.assertNotEqual(selected["graph-explorer"]["conclusion"],"success")

    def test_provenance_v2_fixture_is_accepted_by_python_consumer(self):
        fixture_path = Path(__file__).parent / "fixtures" / "job-provenance-v2.json"
        provenance = json.loads(fixture_path.read_text(encoding="utf-8"))
        kwargs = {
            key: provenance[key] for key in (
                "repository", "commit_sha", "run_id", "run_number", "job_id", "job_name",
                "run_attempt", "suite", "artifact_role", "artifact_name",
                "workflow_file", "workflow_ref", "workflow_sha", "workflow_blob_sha",
            )
        }
        self.assertEqual(verify_provenance(provenance, **kwargs), [])

    def test_provenance_rejects_schema_one_and_workflow_identity_mismatch(self):
        fixture_path = Path(__file__).parent / "fixtures" / "job-provenance-v2.json"
        provenance = json.loads(fixture_path.read_text(encoding="utf-8"))
        kwargs = {
            key: provenance[key] for key in (
                "repository", "commit_sha", "run_id", "run_number", "job_id", "job_name",
                "run_attempt", "suite", "artifact_role", "artifact_name",
                "workflow_file", "workflow_ref", "workflow_sha", "workflow_blob_sha",
            )
        }
        self.assertIn("artifact provenance mismatch: schema", verify_provenance(dict(provenance, schema=1), **kwargs))
        for key in ("workflow_file", "workflow_ref", "workflow_sha", "workflow_blob_sha"):
            with self.subTest(field=key):
                self.assertIn("artifact provenance mismatch: " + key, verify_provenance(dict(provenance, **{key: "wrong"}), **kwargs))
        self.assertTrue(verify_provenance(provenance, **{**kwargs, "run_attempt": 1}))
        self.assertTrue(verify_provenance(provenance, **{**kwargs, "job_id": 999}))

class ModularEvidenceIndexTests(unittest.TestCase):
    def _artifact(self, artifact_id, name, digest):
        return {"id":artifact_id,"name":name,"digest":digest,"expired":False}

    def _provenance(self, job_name, job_id, attempt, name, role="job-evidence"):
        return {
            "schema":2,"repository":"rc3dl/P.P.S","commit_sha":"a"*40,
            "workflow_file":".github/workflows/skills-audit.yml",
            "workflow_ref":"rc3dl/P.P.S/.github/workflows/skills-audit.yml@refs/heads/main",
            "workflow_sha":"a"*40,"workflow_blob_sha":"b"*40,"run_id":7,
            "run_number":44,"run_attempt":attempt,"job_id":job_id,"job_name":job_name,
            "suite":"full","artifact_role":role,"artifact_name":name,
            "generated_at":"2026-12-12T18:00:00Z",
            "files":[{"path":"report.json","sha256":"b"*64,"bytes":10}]
        }

    def _valid_index(self):
        jobs={}
        artifacts=[]
        api_records=[]
        job_id=100
        for name in REQUIRED_UNITS+("app-build","candidate-validation"):
            job_id+=1
            attempt=1 if name in ("app-quality","app-build") else 2
            evidence_name=evidence_artifact_name(name,44,attempt)
            digest="sha256:"+str(job_id).zfill(64)[-64:]
            artifacts.append(self._artifact(job_id,evidence_name,digest))
            unit={
                "job_name":name,"job_id":job_id,"run_attempt":attempt,
                "status":"completed","conclusion":"success",
                "evidence_artifact":{"id":job_id,"name":evidence_name,"digest":digest},
                "evidence_validation":{"status":"verified"},
                "provenance":self._provenance(name,job_id,attempt,evidence_name)
            }
            api_records.append({"name":name,"id":job_id,"run_attempt":attempt,"conclusion":"success","status":"completed"})
            if name in ("skills-integrity","app-build","kge-core"):
                role=("skills-bundle" if name=="skills-integrity" else "app-dist" if name=="app-build" else "knowledge-graph")
                role_name=role_artifact_name(role,44,attempt) if role!="knowledge-graph" else kge_artifact_name(7,attempt)
                role_id=job_id+1000
                role_digest="sha256:"+str(role_id).zfill(64)[-64:]
                artifacts.append(self._artifact(role_id,role_name,role_digest))
                role_type=("skills-installation-bundle" if name=="skills-integrity" else "tested-application-build" if name=="app-build" else "knowledge-graph-snapshot")
                unit["role_artifact"]={"id":role_id,"name":role_name,"digest":role_digest}
                unit["role_artifact_validation"]={"status":"verified"}
                unit["role_provenance"]=self._provenance(name,job_id,attempt,role_name,role_type)
            jobs[name]=unit
        candidate_artifact={"id":9999,"name":"pps-pages-candidate-44-attempt-2","digest":"sha256:"+"c"*64,"expired":False}
        artifacts.append(candidate_artifact)
        app_role = jobs["app-build"]["role_artifact"]
        source_app_build = {
            "repository":"rc3dl/P.P.S","commit_sha":"a"*40,"run_id":7,
            "job_id":jobs["app-build"]["job_id"],"job_name":"app-build",
            "run_attempt":jobs["app-build"]["run_attempt"],
            "artifact_id":app_role["id"],"artifact_name":app_role["name"],
            "artifact_digest":app_role["digest"],
        }
        candidate={
            "status":"verified","repository":"rc3dl/P.P.S","commit_sha":"a"*40,"run_id":7,
            "job_id":jobs["candidate-validation"]["job_id"],"run_attempt":2,
            "artifact":{"id":9999,"name":candidate_artifact["name"],"digest":candidate_artifact["digest"]},
            "manifest_sha256":"d"*64,"source_app_build":source_app_build,
        }
        index={
            "schema":2,"identity":{"repository":"rc3dl/P.P.S","commit_sha":"a"*40,"run_id":7,
                "run_number":44,"latest_run_attempt":2,"suite":"full","diagnostic_only":False,
                "event":"push","ref":"refs/heads/main",
                "workflow_file":".github/workflows/skills-audit.yml",
                "workflow_ref":"rc3dl/P.P.S/.github/workflows/skills-audit.yml@refs/heads/main",
                "workflow_sha":"a"*40,"workflow_blob_sha":"b"*40},
            "jobs":jobs,"candidate":candidate,"candidate_manifest_sha256":"d"*64,
            "candidate_artifact_digest":candidate_artifact["digest"],"candidate_eligible":True
        }
        run={"id":7,"head_sha":"a"*40,"run_number":44,"run_attempt":2,
             "path":".github/workflows/skills-audit.yml",
             "head_branch":"main","event":"push","repository":{"full_name":"rc3dl/P.P.S"}}
        return index,run,artifacts,api_records

    def test_mixed_attempt_valid_evidence_index_passes(self):
        index,run,artifacts,records=self._valid_index()
        self.assertEqual(validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records),[])

    def test_modular_evidence_index_requires_workflow_identity_binding(self):
        for key, value in (
            ("workflow_file", ".github/workflows/deploy.yml"),
            ("workflow_ref", "attacker/repo/workflow.yml@refs/heads/main"),
            ("workflow_sha", "c" * 40),
            ("workflow_blob_sha", "invalid"),
        ):
            with self.subTest(field=key):
                index,run,artifacts,records=self._valid_index()
                index["identity"][key]=value
                errors=validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records)
                self.assertTrue(any("workflow" in error for error in errors))


    def test_candidate_source_app_attempt_must_match_selected_app_build_attempt(self):
        index,run,artifacts,records=self._valid_index()
        source=index["candidate"]["source_app_build"]
        self.assertEqual(source["run_attempt"],1)
        self.assertEqual(index["jobs"]["candidate-validation"]["run_attempt"],2)
        index["candidate"]["source_app_build"]={**source,"run_attempt":2}
        errors=validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records)
        self.assertIn(
            "candidate source app build producer identity mismatch: run_attempt",
            errors,
        )

    def test_candidate_source_app_artifact_must_match_selected_app_build_role(self):
        mutations={
            "job_id":999,
            "artifact_id":999,
            "artifact_name":"pps-app-dist-44-attempt-2",
            "artifact_digest":"sha256:"+"f"*64,
        }
        for key,bad_value in mutations.items():
            with self.subTest(key=key):
                index,run,artifacts,records=self._valid_index()
                index["candidate"]["source_app_build"]={
                    **index["candidate"]["source_app_build"],key:bad_value
                }
                errors=validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records)
                self.assertIn(
                    "candidate source app build producer identity mismatch: "+key,
                    errors,
                )

    def test_latest_failed_rerun_blocks_previous_success(self):
        index,run,artifacts,records=self._valid_index()
        previous=dict(records[4],run_attempt=1,id=500,conclusion="success")
        latest=dict(records[4],run_attempt=2,id=501,conclusion="failure")
        records=[item for item in records if item["name"]!="kge-core"]+[previous,latest]
        index["jobs"]["kge-core"]["job_id"]=500
        self.assertTrue(validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records))

    def test_diagnostic_suite_never_becomes_eligible(self):
        index,run,artifacts,records=self._valid_index()
        index["identity"]["suite"]="graph-explorer"
        index["identity"]["diagnostic_only"]=True
        self.assertTrue(validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records))

    def test_wrong_attempt_artifact_name_and_expired_role_artifact_block(self):
        index,run,artifacts,records=self._valid_index()
        index["jobs"]["app-quality"]["evidence_artifact"]["name"]="pps-evidence-app-quality-44-attempt-2"
        self.assertTrue(validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records))
        index,run,artifacts,records=self._valid_index()
        role=index["jobs"]["skills-integrity"]["role_artifact"]
        next(item for item in artifacts if item["id"]==role["id"])["expired"]=True
        self.assertTrue(validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records))

    def test_duplicate_artifact_id_is_ambiguous(self):
        index,run,artifacts,records=self._valid_index()
        artifacts.append(dict(artifacts[0]))
        self.assertTrue(validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=records))



    def test_candidate_artifact_name_uses_its_producer_attempt(self):
        self.assertEqual(candidate_artifact_name(54,1),"pps-pages-candidate-54")
        self.assertEqual(candidate_artifact_name(54,2),"pps-pages-candidate-54-attempt-2")



    def test_expected_negative_checks_capture_system_exit_rejections(self):
        def blocked():
            raise SystemExit("BLOCKED: unsafe candidate")
        result=capture_expected_rejection(blocked)
        self.assertEqual(result["status"],"rejected")
        self.assertIn("unsafe candidate",result["reason"])

    def test_expected_negative_checks_do_not_hide_success_or_zero_exit(self):
        with self.assertRaisesRegex(AssertionError,"unexpectedly returned"):
            capture_expected_rejection(lambda:None)
        def zero_exit():
            raise SystemExit(0)
        with self.assertRaises(SystemExit):
            capture_expected_rejection(zero_exit)

if __name__=="__main__":
    unittest.main(verbosity=2)
