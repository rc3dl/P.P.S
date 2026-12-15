#!/usr/bin/env python3
import hashlib
import importlib.util
import io
import json
import os
import sys
import tempfile
import unittest
import zipfile
from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
from unittest.mock import patch
from pathlib import Path

SPEC=importlib.util.spec_from_file_location("approval_gate",Path(__file__).with_name("approval_gate.py"))
gate=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(gate)

class ApprovalGateTests(unittest.TestCase):
    def setUp(self):
        self.sha="a"*40
        self.run={"id":123456,"name":"P.P.S Skills and Quality Audit","path":".github/workflows/skills-audit.yml",
                  "head_sha":self.sha,"head_branch":"main","event":"push","status":"completed","conclusion":"success",
                  "updated_at":"2026-12-12T10:00:00Z","run_number":9,"run_attempt":1}
        self.payload=gate.sample_payload(self.sha,"https://github.com/rc3dl/P.P.S/actions/runs/123456")
        self.evidence_zip=self.make_evidence_zip()
        self.artifacts=[
            {"id":44,"name":"pps-skills-evidence-9","expired":False,"digest":"sha256:"+hashlib.sha256(self.evidence_zip).hexdigest(),"archive_download_url":"https://example.invalid/evidence.zip"},
            {"id":55,"name":"pps-pages-candidate-9","expired":False,"digest":"sha256:"+"c"*64},
            {"id":56,"name":"pps-gpt6-review-packet-9","expired":False,"digest":"sha256:"+"f"*64},
        ]

    def validate_payload(self, payload, author, sha):
        return gate.validate_payload(payload, author, sha, source_reader=gate._fixture_source_sha256)

    def make_evidence_zip(self):
        manifest_text=chr(10).join([
            "MANIFEST_SHA256="+self.payload["manifest_sha256"],
            "MANIFEST_FILES=5",
            "candidate_artifact_digest="+self.payload["candidate_artifact_digest"],
            "candidate_artifact_id=55",
            "candidate_archive_verified=true",
            "candidate_verified_sha="+self.sha,
            "candidate_verified_run_id=123456",
            "candidate_verified_run_attempt=1",
        ])+"\n"
        report={"schema":1,"status":"verified","repository":"rc3dl/P.P.S","commit_sha":self.sha,
                "audit_run_id":123456,"audit_run_attempt":1,"artifact_id":55,"artifact_name":"pps-pages-candidate-9",
                "artifact_digest":self.payload["candidate_artifact_digest"],"manifest_sha256":self.payload["manifest_sha256"]}
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("artifacts/skills-audit/pages-artifact-manifest.txt",manifest_text)
            archive.writestr("artifacts/skills-audit/candidate-verification.json",json.dumps(report))
        return stream.getvalue()

    def test_positive_exact_commit_evidence_and_artifact_digest(self):
        self.assertEqual([],self.validate_payload(self.payload,"rc3dl",self.sha))
        self.assertEqual([],gate.validate_remote_evidence(self.payload,self.run,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_author_blocked(self):
        self.assertTrue(self.validate_payload(self.payload,"someone-else",self.sha))

    def test_wrong_commit_blocked(self):
        self.assertTrue(self.validate_payload(self.payload,"rc3dl","b"*40))

    def test_missing_skill_blocked(self):
        broken=dict(self.payload); broken["review_record"]=dict(broken["review_record"]); broken["review_record"]["skills"]=dict(broken["review_record"]["skills"]); broken["review_record"]["skills"].pop("animate")
        self.assertTrue(self.validate_payload(broken,"rc3dl",self.sha))

    def test_incomplete_skill_review_blocked(self):
        broken=dict(self.payload); broken["review_record"]=dict(broken["review_record"]); broken["review_record"]["skills"]=dict(broken["review_record"]["skills"]); broken["review_record"]["skills"]["animate"]=dict(broken["review_record"]["skills"]["animate"]); broken["review_record"]["skills"]["animate"]["status"]="pending"
        self.assertTrue(self.validate_payload(broken,"rc3dl",self.sha))

    def test_missing_audit_area_blocked(self):
        broken=dict(self.payload); broken["review_record"]=dict(broken["review_record"]); broken["review_record"]["areas"]=dict(broken["review_record"]["areas"]); broken["review_record"]["areas"].pop("animation")
        self.assertTrue(self.validate_payload(broken,"rc3dl",self.sha))

    def test_blocker_blocks(self):
        broken=dict(self.payload); broken["blockers"]=1
        self.assertTrue(self.validate_payload(broken,"rc3dl",self.sha))

    def test_skill_review_requires_every_pinned_source_file_and_hash(self):
        broken = json.loads(json.dumps(self.payload))
        files_read = broken["review_record"]["skills"]["fix-layout-shift"]["files_read"]
        files_read.pop()
        self.assertTrue(any("required pinned files" in item for item in self.validate_payload(broken, "rc3dl", self.sha)))

    def test_forged_skill_hash_with_valid_sha256_shape_is_rejected(self):
        broken = json.loads(json.dumps(self.payload))
        broken["review_record"]["skills"]["emil-design-eng"]["files_read"][0]["sha256"] = "a" * 64
        errors = self.validate_payload(broken, "rc3dl", self.sha)
        self.assertTrue(any("SHA-256 does not match the exact source bytes" in item for item in errors))

    def test_forged_area_hash_with_valid_sha256_shape_is_rejected(self):
        broken = json.loads(json.dumps(self.payload))
        broken["review_record"]["areas"]["frontend-react"]["inspected_files"][0]["sha256"] = "b" * 64
        errors = self.validate_payload(broken, "rc3dl", self.sha)
        self.assertTrue(any("SHA-256 does not match the exact source bytes" in item for item in errors))

    def test_skill_review_rejects_a_different_upstream_pin(self):
        broken = json.loads(json.dumps(self.payload))
        broken["review_record"]["skills"]["mobile-native"]["ref"] = "0" * 40
        self.assertTrue(any("source identity" in item for item in self.validate_payload(broken, "rc3dl", self.sha)))

    def test_area_review_requires_inspected_files_and_passing_verification(self):
        broken = json.loads(json.dumps(self.payload))
        broken["review_record"]["areas"]["layout-stability"]["inspected_files"] = []
        broken["review_record"]["areas"]["layout-stability"]["verification"][0]["result"] = "skipped"
        errors = self.validate_payload(broken, "rc3dl", self.sha)
        self.assertTrue(any("inspected_files" in item for item in errors))
        self.assertTrue(any("did not pass" in item for item in errors))

    def test_high_severity_finding_must_be_resolved(self):
        broken = json.loads(json.dumps(self.payload))
        broken["review_record"]["areas"]["mobile-native-behavior"]["findings"] = [{
            "id": "MOB-001", "severity": "high", "path": "src/App.jsx",
            "evidence": "Touch pointer movement changes decorative tilt while scrolling.",
            "recommendation": "Keep hover tilt on non-touch pointers only.",
            "resolution": "Pending implementation", "status": "accepted"
        }]
        self.assertTrue(any("high/critical severity must be resolved" in item for item in self.validate_payload(broken, "rc3dl", self.sha)))

    def test_review_record_must_bind_the_exact_commit_and_audit_run(self):
        broken = json.loads(json.dumps(self.payload))
        broken["review_record"]["commit_sha"] = "b" * 40
        broken["review_record"]["audit_run"] = "https://github.com/rc3dl/P.P.S/actions/runs/777"
        errors = self.validate_payload(broken, "rc3dl", self.sha)
        self.assertTrue(any("exact audited commit" in item for item in errors))
        self.assertTrue(any("does not bind" in item for item in errors))


    def test_missing_artifact_blocks(self):
        self.assertTrue(gate.validate_remote_evidence(self.payload,self.run,[],self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_artifact_digest_blocks(self):
        broken=dict(self.payload); broken["candidate_artifact_digest"]="sha256:"+"e"*64
        self.assertTrue(gate.validate_remote_evidence(broken,self.run,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_downloaded_evidence_binds_manifest_and_candidate(self):
        self.assertEqual([],gate.validate_evidence_packet(self.payload,self.run,self.artifacts,self.evidence_zip))

    def test_evidence_manifest_digest_mismatch_blocks(self):
        broken=dict(self.payload); broken["manifest_sha256"]="e"*64
        self.assertTrue(gate.validate_evidence_packet(broken,self.run,self.artifacts,self.evidence_zip))

    def test_evidence_candidate_id_mismatch_blocks(self):
        bad=self.evidence_zip
        stream=io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(bad),"r") as source, zipfile.ZipFile(stream,"w") as target:
            for item in source.infolist():
                data=source.read(item.filename)
                if item.filename.endswith("pages-artifact-manifest.txt"):
                    data=data.replace(b"candidate_artifact_id=55",b"candidate_artifact_id=99")
                target.writestr(item.filename,data)
        self.assertTrue(gate.validate_evidence_packet(self.payload,self.run,self.artifacts,stream.getvalue()))

    def test_evidence_binds_candidate_id_when_multiple_attempt_artifacts_exist(self):
        old={"id":54,"name":"pps-pages-candidate-9","expired":False,"digest":"sha256:"+"d"*64}
        artifacts=[self.artifacts[0],old,self.artifacts[1]]
        self.assertEqual([],gate.validate_evidence_packet(self.payload,self.run,artifacts,self.evidence_zip))

    def test_evidence_report_artifact_id_mismatch_blocks(self):
        stream=io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(self.evidence_zip),"r") as source, zipfile.ZipFile(stream,"w") as target:
            for item in source.infolist():
                data=source.read(item.filename)
                if item.filename.endswith("candidate-verification.json"):
                    report=json.loads(data.decode("utf-8"))
                    report["artifact_id"]=99
                    data=json.dumps(report).encode("utf-8")
                target.writestr(item.filename,data)
        self.assertTrue(gate.validate_evidence_packet(self.payload,self.run,self.artifacts,stream.getvalue()))

    def test_missing_evidence_artifact_digest_blocks(self):
        artifacts=[dict(item) for item in self.artifacts]
        artifacts[0].pop("digest")
        self.assertTrue(gate.validate_evidence_packet(self.payload,self.run,artifacts,self.evidence_zip))

    def test_artifact_from_another_run_blocks(self):
        wrong_run=dict(self.run,run_number=10)
        self.assertTrue(gate.validate_remote_evidence(self.payload,wrong_run,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_audit_run_id_blocks(self):
        wrong_run=dict(self.run,id=123457)
        self.assertTrue(gate.validate_remote_evidence(self.payload,wrong_run,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_audit_run_attempt_blocks(self):
        wrong_run=dict(self.run,run_attempt=2)
        self.assertTrue(gate.validate_evidence_packet(self.payload,wrong_run,self.artifacts,self.evidence_zip))

    def test_malformed_approval_json_is_rejected(self):
        with self.assertRaises(Exception):
            gate.extract_payload(gate.APPROVAL_MARKER+"\n"+chr(96)*3+"json\n{not-json}\n"+chr(96)*3)

    def test_non_owner_approval_is_ignored(self):
        comments=[{"user":{"login":"someone-else"},"created_at":"2026-12-12T10:01:00Z","body":gate.APPROVAL_MARKER}]
        self.assertIsNone(gate.latest_owner_marker(comments,"rc3dl"))

    def test_missing_manifest_digest_blocks(self):
        broken=dict(self.payload); broken.pop("manifest_sha256")
        self.assertTrue(self.validate_payload(broken,"rc3dl",self.sha))

    def test_failed_audit_blocks(self):
        broken=dict(self.run,conclusion="failure")
        self.assertTrue(gate.validate_remote_evidence(self.payload,broken,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_non_main_branch_audit_blocks(self):
        broken=dict(self.run,head_branch="feature/audit")
        self.assertTrue(gate.validate_remote_evidence(self.payload,broken,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_audit_workflow_path_blocks(self):
        broken=dict(self.run,path=".github/workflows/deploy.yml")
        self.assertTrue(gate.validate_remote_evidence(self.payload,broken,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_audit_workflow_name_blocks(self):
        broken=dict(self.run,name="Other workflow")
        self.assertTrue(gate.validate_remote_evidence(self.payload,broken,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_pull_request_audit_cannot_authorize_deploy(self):
        broken=dict(self.run,event="pull_request")
        self.assertTrue(gate.validate_remote_evidence(self.payload,broken,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_audit_sha_blocks(self):
        broken=dict(self.run,head_sha="b"*40)
        self.assertTrue(gate.validate_remote_evidence(self.payload,broken,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_stale_approval_before_audit_blocks(self):
        self.assertTrue(gate.validate_remote_evidence(self.payload,self.run,self.artifacts,self.sha,"2026-12-12T09:59:00Z"))

    def test_latest_owner_revocation_wins(self):
        comments=[
            {"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:01:00Z","body":gate.APPROVAL_MARKER},
            {"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:02:00Z","body":gate.REVOKE_MARKER},
            {"user":{"login":"other"},"created_at":"2026-12-12T10:03:00Z","body":gate.APPROVAL_MARKER},
        ]
        latest=gate.latest_owner_marker(comments,"rc3dl")
        self.assertIn(gate.REVOKE_MARKER,latest["body"])

    def test_older_revocation_does_not_override_new_approval(self):
        comments=[
            {"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:01:00Z","body":gate.REVOKE_MARKER},
            {"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:02:00Z","body":gate.APPROVAL_MARKER},
        ]
        latest=gate.latest_owner_marker(comments,"rc3dl")
        self.assertIn(gate.APPROVAL_MARKER,latest["body"])

    def test_integrated_gate_rejects_legacy_packet_without_modular_index(self):
        body=gate.APPROVAL_MARKER+"\n"+chr(96)*3+"json\n"+json.dumps(self.payload)+"\n"+chr(96)*3
        comments=[{"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:01:00Z","body":body}]
        with patch.object(gate,"fetch_comments",return_value=comments) as fetch:
            with patch.object(gate,"api_get",side_effect=[self.run,{"artifacts":self.artifacts}]):
                with patch.object(gate,"download_artifact_bytes",return_value=self.evidence_zip):
                    with patch.object(gate,"fetch_attempt_job_records",return_value=[]):
                        with patch.dict(os.environ,{"GITHUB_TOKEN":"fixture-token"}):
                            with patch.object(sys,"argv",["approval_gate.py","--sha",self.sha,"--repo","rc3dl/P.P.S","--issue","1","--owner","rc3dl"]):
                                with redirect_stdout(StringIO()),redirect_stderr(StringIO()):
                                    result=gate.main()
        self.assertEqual(1,result)
        fetch.assert_called_once_with("fixture-token","rc3dl/P.P.S",1)

    def test_integrated_gate_rejects_latest_owner_revocation(self):
        approval=gate.APPROVAL_MARKER+"\n"+chr(96)*3+"json\n"+json.dumps(self.payload)+"\n"+chr(96)*3
        comments=[
            {"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:01:00Z","body":approval},
            {"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:02:00Z","body":gate.REVOKE_MARKER},
        ]
        with patch.object(gate,"fetch_comments",return_value=comments):
            with patch.object(gate,"api_get") as api:
                with patch.dict(os.environ,{"GITHUB_TOKEN":"fixture-token"}):
                    with patch.object(sys,"argv",["approval_gate.py","--sha",self.sha]):
                        with redirect_stderr(StringIO()):
                            result=gate.main()
        self.assertEqual(1,result)
        api.assert_not_called()

    def test_fetch_comments_paginates_beyond_twenty_pages(self):
        pages=[]
        for page in range(20):
            pages.append([{"id":page*100+index} for index in range(100)])
        pages.append([{"id":2000},{"id":2001},{"id":2002}])
        with patch.object(gate,"api_get",side_effect=pages) as request:
            comments=gate.fetch_comments("fixture-token","rc3dl/P.P.S",1)
        self.assertEqual(len(comments),2003)
        self.assertEqual(comments[-1]["id"],2002)
        self.assertEqual(request.call_count,21)
        self.assertIn("page=21",request.call_args_list[-1].args[0])

    def test_artifact_pagination_fails_closed_at_the_hard_page_limit(self):
        with patch.object(gate,"api_get",return_value={"artifacts":[{"id":1}]*100}) as request:
            with self.assertRaisesRegex(RuntimeError,"refusing incomplete artifacts inventory"):
                gate.api_list("fixture-token","https://api.github.com/repos/rc3dl/P.P.S/actions/runs/1/artifacts","artifacts",max_pages=2)
        self.assertEqual(request.call_count,2)

    def test_api_list_accepts_artifact_collections_across_pages(self):
        responses=[
            {"artifacts":[{"id":index} for index in range(100)]},
            {"artifacts":[{"id":100},{"id":101}]}
        ]
        with patch.object(gate,"api_get",side_effect=responses) as request:
            artifacts=gate.api_list("fixture-token","https://api.github.com/repos/rc3dl/P.P.S/actions/runs/1/artifacts","artifacts")
        self.assertEqual(len(artifacts),102)
        self.assertEqual(artifacts[-1]["id"],101)
        self.assertEqual(request.call_count,2)

class ModularApprovalGateTests(unittest.TestCase):
    def setUp(self):
        self.sha="a"*40
        self.run={"id":123456,"name":"P.P.S Skills and Quality Audit","path":".github/workflows/skills-audit.yml",
                  "head_sha":self.sha,"head_branch":"main","event":"push","status":"completed","conclusion":"success",
                  "updated_at":"2026-12-12T10:00:00Z","run_number":9,"run_attempt":1}
        self.payload=gate.sample_payload(self.sha,"https://github.com/rc3dl/P.P.S/actions/runs/123456")
        self.report={"schema":1,"status":"verified","repository":"rc3dl/P.P.S","commit_sha":self.sha,
                     "audit_run_id":123456,"audit_run_attempt":1,"artifact_id":55,"artifact_name":"pps-pages-candidate-9",
                     "artifact_digest":self.payload["candidate_artifact_digest"],"manifest_sha256":self.payload["manifest_sha256"]}
        manifest_text="\\n".join([
            "MANIFEST_SHA256="+self.payload["manifest_sha256"],
            "candidate_artifact_digest="+self.payload["candidate_artifact_digest"],
            "candidate_artifact_id=55","candidate_archive_verified=true",
            "candidate_verified_sha="+self.sha,"candidate_verified_run_id=123456",
            "candidate_verified_run_attempt=1"
        ])+"\\n"
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("artifacts/skills-audit/pages-artifact-manifest.txt",manifest_text)
            archive.writestr("artifacts/skills-audit/candidate-verification.json",json.dumps(self.report))
        self.evidence_zip=stream.getvalue()
        self.artifacts=[
            {"id":44,"name":"pps-skills-evidence-9","expired":False,
             "digest":"sha256:"+hashlib.sha256(self.evidence_zip).hexdigest()},
            {"id":55,"name":"pps-pages-candidate-9","expired":False,
             "digest":self.payload["candidate_artifact_digest"]},
            {"id":56,"name":"pps-gpt6-review-packet-9","expired":False,"digest":"sha256:"+"f"*64},
        ]

    def test_evidence_attempt_name_tracks_latest_finalizer_attempt(self):
        self.assertEqual(gate.aggregate_evidence_artifact_name(9,1),"pps-skills-evidence-9")
        self.assertEqual(gate.aggregate_evidence_artifact_name(9,2),"pps-skills-evidence-9-attempt-2")

    def test_attempt_job_lookup_queries_each_attempt_endpoint(self):
        pages=[
            {"jobs":[
                {"id":10,"name":"security-static","conclusion":"success"},
                {"id":11,"name":"database-contracts","conclusion":"success"},
            ]},
            {"jobs":[{"id":20,"name":"kge-core","conclusion":"success"}]},
        ]
        with patch.object(gate,"api_get",side_effect=pages) as request:
            result=gate.fetch_attempt_job_records("token","rc3dl/P.P.S",123,2)
        self.assertEqual([(item["id"],item["run_attempt"]) for item in result],[(10,1),(11,1),(20,2)])
        self.assertIn("/attempts/1/jobs",request.call_args_list[0].args[0])
        self.assertIn("/attempts/2/jobs",request.call_args_list[1].args[0])

    def test_evidence_zip_uses_only_canonical_aggregate_paths(self):
        data=io.BytesIO()
        with zipfile.ZipFile(data,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("artifacts/skills-audit/pages-artifact-manifest.txt","canonical")
            archive.writestr("artifacts/skills-audit/candidate-verification.json","{}")
            archive.writestr("units/candidate-validation/artifacts/job-evidence/artifacts/skills-audit/pages-artifact-manifest.txt","raw per-job copy")
            archive.writestr("units/candidate-validation/artifacts/job-evidence/artifacts/skills-audit/candidate-verification.json","raw per-job copy")
        with zipfile.ZipFile(io.BytesIO(data.getvalue())) as archive:
            names=archive.namelist()
        manifest_paths=[name for name in names if name=="artifacts/skills-audit/pages-artifact-manifest.txt"]
        report_paths=[name for name in names if name=="artifacts/skills-audit/candidate-verification.json"]
        self.assertEqual(len(manifest_paths),1)
        self.assertEqual(len(report_paths),1)

    def test_duplicate_canonical_candidate_records_remain_ambiguous(self):
        data=io.BytesIO()
        with zipfile.ZipFile(data,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("artifacts/skills-audit/pages-artifact-manifest.txt","one")
            archive.writestr("artifacts/skills-audit/pages-artifact-manifest.txt","two")
            archive.writestr("artifacts/skills-audit/candidate-verification.json","{}")
        with zipfile.ZipFile(io.BytesIO(data.getvalue())) as archive:
            names=archive.namelist()
        self.assertEqual(sum(name=="artifacts/skills-audit/pages-artifact-manifest.txt" for name in names),2)

    def test_modular_evidence_cannot_be_accepted_without_index(self):
        errors=gate.validate_evidence_packet(
            self.payload,self.run,self.artifacts,self.evidence_zip,require_modular=True
        )
        self.assertTrue(any("audit-evidence-index" in error for error in errors))

    def test_latest_finalizer_evidence_artifact_must_match_run_attempt(self):
        payload=self.payload
        run=dict(self.run,run_attempt=2)
        artifacts=[
            {"id":1,"name":"pps-skills-evidence-9","expired":False,"digest":"sha256:"+"a"*64},
            {"id":2,"name":"pps-skills-evidence-9-attempt-2","expired":False,"digest":"sha256:"+"b"*64},
            {"id":3,"name":"pps-pages-candidate-9","expired":False,"digest":payload["candidate_artifact_digest"]},
            {"id":4,"name":"pps-gpt6-review-packet-9-attempt-2","expired":False,"digest":"sha256:"+"f"*64},
        ]
        errors=gate.validate_remote_evidence(payload,run,artifacts,self.sha,"2026-12-12T10:01:00Z")
        self.assertFalse(any("aggregate evidence artifact" in error for error in errors))
        self.assertFalse(any("GPT-6 review packet" in error for error in errors))



    def test_modular_candidate_attempt_matches_numeric_report_to_text_manifest(self):
        source_build={
            "repository":"rc3dl/P.P.S","commit_sha":self.sha,"run_id":123456,
            "job_id":88,"job_name":"app-quality","run_attempt":1,
            "artifact_id":99,"artifact_name":"pps-app-dist-9-attempt-1",
            "artifact_digest":"sha256:"+"a"*64
        }

        def validate(manifest_attempt):
            report={
                "schema":2,"status":"verified","repository":"rc3dl/P.P.S","commit_sha":self.sha,
                "audit_run_id":123456,"artifact_id":55,"artifact_name":"pps-pages-candidate-9",
                "artifact_digest":self.payload["candidate_artifact_digest"],
                "manifest_sha256":self.payload["manifest_sha256"],
                "candidate_validation_job_id":77,
                "candidate_validation_job_name":"candidate-validation",
                "candidate_validation_attempt":1,
                "source_app_build":source_build
            }
            manifest_text=chr(10).join([
                "MANIFEST_SHA256="+self.payload["manifest_sha256"],
                "candidate_artifact_digest="+self.payload["candidate_artifact_digest"],
                "candidate_archive_verified=true",
                "candidate_verified_sha="+self.sha,
                "candidate_verified_run_id=123456",
                "candidate_validation_job_id=77",
                "candidate_validation_attempt="+manifest_attempt,
            ])+chr(10)
            index={
                "schema":2,
                "candidate":{
                    "job_id":77,"run_attempt":1,"artifact":{"id":55},
                    "source_app_build":source_build
                }
            }
            stream=io.BytesIO()
            with zipfile.ZipFile(stream,"w",compression=zipfile.ZIP_DEFLATED) as archive:
                archive.writestr("artifacts/skills-audit/pages-artifact-manifest.txt",manifest_text)
                archive.writestr("artifacts/skills-audit/candidate-verification.json",json.dumps(report))
                archive.writestr("artifacts/skills-audit/audit-evidence-index.json",json.dumps(index))
            archive_bytes=stream.getvalue()
            artifacts=[dict(item) for item in self.artifacts]
            next(item for item in artifacts if item["id"]==44)["digest"]="sha256:"+hashlib.sha256(archive_bytes).hexdigest()
            with patch.object(gate,"validate_modular_index",return_value=[]):
                return gate.validate_evidence_packet(
                    self.payload,self.run,artifacts,archive_bytes,
                    attempt_job_records=[],require_modular=True
                )

        self.assertEqual([],validate("1"))
        rejected=validate("2")
        self.assertIn("candidate report/manifest producer attempt mismatch",rejected)

if __name__=="__main__":
    unittest.main(verbosity=2)
