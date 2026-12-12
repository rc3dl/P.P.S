#!/usr/bin/env python3
import importlib.util
import json
import os
import sys
import tempfile
import unittest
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
                  "updated_at":"2026-12-12T10:00:00Z","run_number":9}
        self.artifacts=[
            {"name":"pps-skills-evidence-9","expired":False},
            {"name":"pps-pages-candidate-9","expired":False,"digest":"sha256:"+"c"*64},
        ]
        self.payload=gate.sample_payload(self.sha,"https://github.com/rc3dl/P.P.S/actions/runs/123456")

    def test_positive_exact_commit_evidence_and_artifact_digest(self):
        self.assertEqual([],gate.validate_payload(self.payload,"rc3dl",self.sha))
        self.assertEqual([],gate.validate_remote_evidence(self.payload,self.run,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_author_blocked(self):
        self.assertTrue(gate.validate_payload(self.payload,"someone-else",self.sha))

    def test_wrong_commit_blocked(self):
        self.assertTrue(gate.validate_payload(self.payload,"rc3dl","b"*40))

    def test_missing_skill_blocked(self):
        broken=dict(self.payload); broken["skills"]=broken["skills"][:-1]
        self.assertTrue(gate.validate_payload(broken,"rc3dl",self.sha))

    def test_incomplete_skill_review_blocked(self):
        broken=dict(self.payload); broken["skill_reviews"]=dict(broken["skill_reviews"]); broken["skill_reviews"]["animate"]="pending"
        self.assertTrue(gate.validate_payload(broken,"rc3dl",self.sha))

    def test_missing_audit_area_blocked(self):
        broken=dict(self.payload); broken["area_reviews"]=dict(broken["area_reviews"]); broken["area_reviews"].pop("animation")
        self.assertTrue(gate.validate_payload(broken,"rc3dl",self.sha))

    def test_blocker_blocks(self):
        broken=dict(self.payload); broken["blockers"]=1
        self.assertTrue(gate.validate_payload(broken,"rc3dl",self.sha))

    def test_missing_artifact_blocks(self):
        self.assertTrue(gate.validate_remote_evidence(self.payload,self.run,[],self.sha,"2026-12-12T10:01:00Z"))

    def test_wrong_artifact_digest_blocks(self):
        broken=dict(self.payload); broken["candidate_artifact_digest"]="sha256:"+"e"*64
        self.assertTrue(gate.validate_remote_evidence(broken,self.run,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_missing_manifest_digest_blocks(self):
        broken=dict(self.payload); broken.pop("manifest_sha256")
        self.assertTrue(gate.validate_payload(broken,"rc3dl",self.sha))

    def test_failed_audit_blocks(self):
        broken=dict(self.run,conclusion="failure")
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

    def test_integrated_gate_positive_fixture_accepts_exact_artifacts(self):
        body=gate.APPROVAL_MARKER+"\n"+chr(96)*3+"json\n"+json.dumps(self.payload)+"\n"+chr(96)*3
        comments=[{"user":{"login":"rc3dl"},"created_at":"2026-12-12T10:01:00Z","body":body}]
        with tempfile.TemporaryDirectory() as directory:
            output=Path(directory)/"github-output.txt"
            with patch.object(gate,"fetch_comments",return_value=comments) as fetch:
                with patch.object(gate,"api_get",side_effect=[self.run,{"artifacts":self.artifacts}]):
                    with patch.dict(os.environ,{"GITHUB_TOKEN":"fixture-token"}):
                        with patch.object(sys,"argv",["approval_gate.py","--sha",self.sha,"--repo","rc3dl/P.P.S","--issue","1","--owner","rc3dl","--github-output",str(output)]):
                            with redirect_stdout(StringIO()):
                                result=gate.main()
            self.assertEqual(0,result)
            self.assertIn("manifest_sha256="+self.payload["manifest_sha256"],output.read_text())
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

if __name__=="__main__":
    unittest.main(verbosity=2)
