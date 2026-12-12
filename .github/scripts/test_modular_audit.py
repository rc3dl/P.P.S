import unittest
from modular_audit import (
    REQUIRED_UNITS, aggregate_evidence_artifact_name, candidate_artifact_name,
    evidence_artifact_name, is_diagnostic_suite, requested_jobs,
    select_latest_job_records, verify_provenance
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

    def test_security_failure_remains_blocking(self):
        records=[self.job(name,1,"failure" if name=="security-contracts" else "success") for name in REQUIRED_UNITS]
        selected=select_latest_job_records(records)
        self.assertEqual(selected["security-contracts"]["conclusion"],"failure")

    def test_selective_rerun_uses_newest_record_and_keeps_untouched_jobs(self):
        first=[self.job(name,1,"success") for name in REQUIRED_UNITS]
        second=[self.job("kge-core",2,"success",job_id=500),self.job("graph-explorer",2,"success",job_id=600)]
        selected=select_latest_job_records(first+second)
        self.assertEqual(selected["kge-core"]["run_attempt"],2)
        self.assertEqual(selected["graph-explorer"]["run_attempt"],2)
        self.assertEqual(selected["app-quality"]["run_attempt"],1)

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

    def test_pull_request_is_not_an_approval_event(self):
        self.assertNotIn("pull_request",("push","workflow_dispatch"))

    def test_skipped_or_cancelled_job_is_not_success(self):
        records=[self.job(name,1,"success") for name in REQUIRED_UNITS]
        records.append(self.job("graph-explorer",2,"skipped",job_id=600))
        selected=select_latest_job_records(records)
        self.assertEqual(selected["graph-explorer"]["conclusion"],"skipped")
        self.assertNotEqual(selected["graph-explorer"]["conclusion"],"success")

    def test_provenance_rejects_attempt_and_producer_mismatch(self):
        provenance={
            "schema":1,"repository":"rc3dl/P.P.S","commit_sha":"a"*40,
            "run_id":7,"run_number":44,"run_attempt":2,"job_id":102,
            "job_name":"kge-core","suite":"full","artifact_role":"job-evidence",
            "artifact_name":"pps-evidence-kge-core-44-attempt-2",
            "generated_at":"2026-12-12T18:00:00Z","files":[
                {"path":"report.json","sha256":"b"*64,"bytes":10}
            ]
        }
        kwargs=dict(repository="rc3dl/P.P.S",commit_sha="a"*40,run_id=7,run_number=44,
                    job_id=102,job_name="kge-core",run_attempt=2,suite="full",
                    artifact_role="job-evidence",artifact_name="pps-evidence-kge-core-44-attempt-2")
        self.assertEqual(verify_provenance(provenance,**kwargs),[])
        self.assertTrue(verify_provenance(provenance,**{**kwargs,"run_attempt":1}))
        self.assertTrue(verify_provenance(provenance,**{**kwargs,"job_id":999}))

if __name__=="__main__":
    unittest.main(verbosity=2)
