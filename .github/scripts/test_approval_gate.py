#!/usr/bin/env python3
import importlib.util
import unittest
from pathlib import Path

SPEC=importlib.util.spec_from_file_location("approval_gate",Path(__file__).with_name("approval_gate.py"))
gate=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(gate)

class ApprovalGateTests(unittest.TestCase):
    def setUp(self):
        self.sha="a"*40
        self.run={"id":123456,"name":"P.P.S · Skills and Quality Audit","path":".github/workflows/skills-audit.yml",
                  "head_sha":self.sha,"head_branch":"main","event":"push","status":"completed","conclusion":"success",
                  "updated_at":"2026-12-12T10:00:00Z","run_number":9}
        self.artifacts=[{"name":"pps-skills-evidence-9","expired":False},{"name":"pps-pages-candidate-9","expired":False}]
        self.payload=gate.sample_payload(self.sha,"https://github.com/rc3dl/P.P.S/actions/runs/123456")

    def test_positive_exact_commit_and_evidence(self):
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

    def test_blocker_blocks(self):
        broken=dict(self.payload); broken["blockers"]=1
        self.assertTrue(gate.validate_payload(broken,"rc3dl",self.sha))

    def test_missing_artifact_blocks(self):
        self.assertTrue(gate.validate_remote_evidence(self.payload,self.run,[],self.sha,"2026-12-12T10:01:00Z"))

    def test_failed_audit_blocks(self):
        broken=dict(self.run,conclusion="failure")
        self.assertTrue(gate.validate_remote_evidence(self.payload,broken,self.artifacts,self.sha,"2026-12-12T10:01:00Z"))

    def test_stale_approval_before_audit_blocks(self):
        self.assertTrue(gate.validate_remote_evidence(self.payload,self.run,self.artifacts,self.sha,"2026-12-12T09:59:00Z"))

if __name__=="__main__":
    unittest.main(verbosity=2)
