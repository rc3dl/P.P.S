#!/usr/bin/env python3
import hashlib, io, json, tempfile, unittest, zipfile
from pathlib import Path
import deployment_preflight as preflight

SHA="a"*40
RUN_ID=123456
RUN_NUMBER=42
RUN_ATTEMPT=1
CANDIDATE_ID=101
CANDIDATE_DIGEST="sha256:"+"b"*64
MANIFEST_SHA="c"*64
REVIEW_ID=102
REVIEW_DIGEST="sha256:"+"d"*64

class DeploymentPreflightTests(unittest.TestCase):
    def make_review_packet(self,sha=SHA,run_id=RUN_ID,eligible=True,complete=True):
        report={"schema":2,"status":"verified","repository":preflight.REPO,"commit_sha":sha,
            "audit_run_id":run_id,"audit_run_number":RUN_NUMBER,"audit_run_attempt":RUN_ATTEMPT,
            "artifact_id":CANDIDATE_ID,"artifact_digest":CANDIDATE_DIGEST,
            "manifest_sha256":MANIFEST_SHA,"artifact_name":"pps-pages-candidate-42-attempt-1",
            "candidate_validation_job_id":777,"candidate_validation_attempt":1,
            "candidate_validation_job_name":"candidate-validation","source_app_build":{"artifact_id":333,"digest":"sha256:"+"f"*64}}
        manifest_text="\n".join(["MANIFEST_SHA256="+MANIFEST_SHA,
            "candidate_artifact_id="+str(CANDIDATE_ID),"candidate_artifact_digest="+CANDIDATE_DIGEST,
            "candidate_verified_sha="+sha,"candidate_verified_run_id="+str(run_id)])+"\n"
        files={"GPT6-REVIEW-PACKET.md":b"review packet",
            "evidence/artifacts/skills-audit/candidate-verification.json":json.dumps(report,sort_keys=True).encode(),
            "evidence/artifacts/skills-audit/pages-artifact-manifest.txt":manifest_text.encode(),
            "evidence/audit-evidence-index.json":b"{}"}
        listed=[{"path":n,"bytes":len(v),"sha256":hashlib.sha256(v).hexdigest()} for n,v in files.items()]
        manifest={"schema":2,"repository":preflight.REPO,"commit_sha":sha,"run_id":run_id,
            "run_number":RUN_NUMBER,"run_attempt":RUN_ATTEMPT,"suite":"full",
            "diagnostic_only":False,"complete_audit":complete,"candidate_eligible":eligible,
            "packet_sha256":hashlib.sha256(files["GPT6-REVIEW-PACKET.md"]).hexdigest(),"files":listed}
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,"w",compression=zipfile.ZIP_DEFLATED) as archive:
            for name,value in files.items():archive.writestr(name,value)
            archive.writestr("gpt6-review-manifest.json",json.dumps(manifest,sort_keys=True))
        return stream.getvalue()

    def verify(self,data,digest=None,sha=SHA):
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/"review.zip"
            path.write_bytes(data)
            return preflight.verify_review_packet(path,digest or "sha256:"+hashlib.sha256(data).hexdigest(),
                sha,RUN_ID,RUN_NUMBER,RUN_ATTEMPT,CANDIDATE_ID,CANDIDATE_DIGEST,MANIFEST_SHA)

    def test_candidate_audit_binding_requires_exact_run_and_attempt(self):
        report={"commit_sha":SHA,"audit_run_id":RUN_ID,"audit_run_number":RUN_NUMBER,"audit_run_attempt":2}
        audit={"run_number":RUN_NUMBER,"run_attempt":2}
        self.assertTrue(preflight.validate_candidate_audit_binding(report,audit,SHA,RUN_ID))
        with self.assertRaisesRegex(ValueError,"audit_run_attempt"):
            preflight.validate_candidate_audit_binding(report,{"run_number":RUN_NUMBER,"run_attempt":1},SHA,RUN_ID)

    def test_review_packet_artifact_name_tracks_actual_finalizer_attempt(self):
        self.assertEqual("pps-gpt6-review-packet-42",preflight.review_packet_artifact_name(42,1))
        self.assertEqual("pps-gpt6-review-packet-42-attempt-2",preflight.review_packet_artifact_name(42,2))

    def test_review_packet_exposes_verified_candidate_provenance(self):
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/"review.zip"
            path.write_bytes(self.make_review_packet())
            report=preflight.extract_candidate_identity(path)
            self.assertEqual(CANDIDATE_ID,report["artifact_id"])
            self.assertEqual(777,report["candidate_validation_job_id"])
            self.assertEqual(1,report["candidate_validation_attempt"])

    def test_review_packet_missing_producer_provenance_is_rejected(self):
        report={"schema":2,"status":"verified","repository":preflight.REPO}
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,"w") as archive:
            archive.writestr("evidence/artifacts/skills-audit/candidate-verification.json",json.dumps(report))
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/"review.zip"
            path.write_bytes(stream.getvalue())
            with self.assertRaisesRegex(ValueError,"lacks required producer provenance"):
                preflight.extract_candidate_identity(path)

    def test_positive_review_packet_exact_candidate_and_inventory(self):
        result=self.verify(self.make_review_packet())
        self.assertTrue(result["candidate_eligible"])
        self.assertTrue(result["complete_audit"])

    def test_altered_review_packet_digest_rejected(self):
        with self.assertRaisesRegex(ValueError,"digest"):
            self.verify(self.make_review_packet(),REVIEW_DIGEST)

    def test_review_packet_wrong_sha_rejected(self):
        with self.assertRaisesRegex(ValueError,"exact complete audited candidate"):
            self.verify(self.make_review_packet(sha="e"*40))

    def test_review_packet_not_eligible_rejected(self):
        with self.assertRaisesRegex(ValueError,"exact complete audited candidate"):
            self.verify(self.make_review_packet(eligible=False))

    def test_review_packet_internal_file_tamper_rejected(self):
        source=zipfile.ZipFile(io.BytesIO(self.make_review_packet()))
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,"w",compression=zipfile.ZIP_DEFLATED) as altered:
            for name in source.namelist():
                value=source.read(name)
                if name=="GPT6-REVIEW-PACKET.md":value=b"tampered"
                altered.writestr(name,value)
        source.close()
        with self.assertRaisesRegex(ValueError,"file hash/size mismatch"):
            self.verify(stream.getvalue())

    def test_review_packet_path_traversal_rejected(self):
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,"w") as archive:archive.writestr("../escape.txt","bad")
        with self.assertRaisesRegex(ValueError,"unsafe|traversal"):
            self.verify(stream.getvalue())

    def test_pages_source_must_be_github_actions(self):
        good={"build_type":"workflow","html_url":preflight.PAGES_URL}
        self.assertEqual("workflow",preflight.validate_pages_config(good)["build_type"])
        with self.assertRaisesRegex(ValueError,"GitHub Actions"):
            preflight.validate_pages_config({"build_type":"legacy","html_url":preflight.PAGES_URL})

    def test_pages_url_must_match_project_domain(self):
        with self.assertRaisesRegex(ValueError,"URL"):
            preflight.validate_pages_config({"build_type":"workflow","html_url":"https://example.com/"})

    def _environment(self,reviewer="rc3dl",bypass=False,branches=("main",)):
        return {"name":"github-pages","can_admins_bypass":bypass,
            "protection_rules":[{"type":"required_reviewers","reviewers":[
                {"type":"User","reviewer":{"login":reviewer}}]}],
            "deployment_branch_policy":{"custom_branch_policies":True}},[{"name":x} for x in branches]

    def test_environment_requires_reviewer_admin_lock_and_main_only(self):
        env,branches=self._environment()
        result=preflight.validate_environment_config(env,branches)
        self.assertEqual(["main"],result["allowed_branches"])
        env,branches=self._environment(bypass=True)
        with self.assertRaisesRegex(ValueError,"administrator bypass"):
            preflight.validate_environment_config(env,branches)
        env,branches=self._environment(branches=("main","release"))
        with self.assertRaisesRegex(ValueError,"only main"):
            preflight.validate_environment_config(env,branches)

    def test_environment_requires_owner_reviewer(self):
        env,branches=self._environment(reviewer="other")
        with self.assertRaisesRegex(ValueError,"require review"):
            preflight.validate_environment_config(env,branches)

    def test_duplicate_deployment_guard(self):
        self.assertTrue(preflight.ensure_no_prior_deployment([]))
        with self.assertRaisesRegex(ValueError,"duplicate deployment blocked"):
            preflight.ensure_no_prior_deployment([{"id":9001}])

    def test_workflow_uses_environment_as_only_human_gate(self):
        workflow=(preflight.ROOT/".github/workflows/deploy.yml").read_text(encoding="utf-8")
        self.assertIn("workflow_dispatch:",workflow)
        self.assertIn("environment:",workflow)
        self.assertNotIn("approval_gate.py",workflow)
        self.assertNotIn("issues: read",workflow)
        self.assertIn("GitHub Environment",workflow)
        self.assertNotRegex(workflow,r"(?m)^  (push|pull_request|schedule):")
        self.assertIn("group: pps-pages-production",workflow)
        self.assertIn("cancel-in-progress: false",workflow)
        pre=workflow.split("  preflight:",1)[1].split("  publish:",1)[0]
        publish=workflow.split("  publish:",1)[1]
        self.assertNotIn("pages: write",pre)
        self.assertIn("pages: write",publish)
        self.assertIn("needs: preflight",publish)
        self.assertIn("environment:",publish)
        self.assertIn("actions/deploy-pages@",publish)

if __name__=="__main__":unittest.main(verbosity=2)
