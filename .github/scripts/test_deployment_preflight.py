#!/usr/bin/env python3
import hashlib, io, json, tempfile, unittest, zipfile
from pathlib import Path
import approval_gate as gate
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
            "audit_run_id":run_id,"artifact_id":CANDIDATE_ID,"artifact_digest":CANDIDATE_DIGEST,
            "manifest_sha256":MANIFEST_SHA}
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

    def _payload_and_gate_output(self,candidate_id=CANDIDATE_ID):
        payload=gate.sample_payload(SHA,f"https://github.com/{preflight.REPO}/actions/runs/{RUN_ID}")
        payload.update({"candidate_artifact_digest":CANDIDATE_DIGEST,"manifest_sha256":MANIFEST_SHA,
            "audit_run_id":RUN_ID,"candidate_artifact_id":candidate_id,
            "candidate_artifact_name":"pps-pages-candidate-42",
            "review_packet_artifact_id":REVIEW_ID,"review_packet_sha256":REVIEW_DIGEST})
        output={"candidate_artifact_name":"pps-pages-candidate-42","manifest_sha256":MANIFEST_SHA,
            "review_packet_artifact_id":str(REVIEW_ID),"review_packet_artifact_digest":REVIEW_DIGEST,
            "approval_author":preflight.OWNER,"approval_comment_id":"55",
            "approval_created_at":"2026-12-13T04:00:00Z"}
        args=type("Args",(),{"sha":SHA,"audit_run_id":RUN_ID,"artifact_id":CANDIDATE_ID,
            "artifact_digest":CANDIDATE_DIGEST})()
        return payload,output,args

    def test_exact_owner_approval_binds_candidate_and_review_packet(self):
        payload,output,args=self._payload_and_gate_output()
        self.assertEqual([],gate.validate_payload(payload,preflight.OWNER,SHA))
        self.assertTrue(preflight.validate_approval_binding(payload,output,args))

    def test_owner_approval_for_different_artifact_rejected(self):
        payload,output,args=self._payload_and_gate_output(CANDIDATE_ID+1)
        with self.assertRaisesRegex(ValueError,"candidate_artifact_id"):
            preflight.validate_approval_binding(payload,output,args)

    def test_missing_owner_approval_is_not_accepted(self):
        self.assertIsNone(gate.latest_owner_marker([],preflight.OWNER))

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

    def test_workflow_manual_serial_protected_minimal_permissions(self):
        workflow=(preflight.ROOT/".github/workflows/deploy.yml").read_text(encoding="utf-8")
        self.assertIn("workflow_dispatch:",workflow)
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
