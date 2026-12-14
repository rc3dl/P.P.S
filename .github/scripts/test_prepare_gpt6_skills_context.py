#!/usr/bin/env python3
import hashlib
import importlib.util
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).with_name("prepare-gpt6-skills-context.py")
SPEC = importlib.util.spec_from_file_location("prepare_gpt6_skills_context", SCRIPT)
module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(module)


class PrepareGPT6SkillsContextTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.bundle = self.root / "bundle"
        skill = self.bundle / "skills" / "demo-skill"
        skill.mkdir(parents=True)
        files = {
            "SKILL.md": "---\nname: demo-skill\n---\nA sufficiently detailed demo instruction file for the fixture. This extended text ensures the installed source is large enough to resemble a real agent Skill rather than a placeholder.\n",
            "REFERENCE.md": "Pinned reference data for the demo Skill.\n",
        }
        manifest_files = []
        for name, content in files.items():
            path = skill / name
            path.write_text(content, encoding="utf-8")
            manifest_files.append({"path": name, "bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
        spec = {"id": "demo-skill", "declared_name": "demo-skill", "repo": "example/demo", "ref": "1" * 40,
                "source_path": "skills/demo-skill", "required_paths": ["SKILL.md", "REFERENCE.md"],
                "mode": "instruction-only", "compatibility": "model-read"}
        source = {"id": "demo-skill", "repository": "example/demo", "commit": "1" * 40,
                  "source_path": "skills/demo-skill", "file_manifest": manifest_files}
        (skill / "SOURCE.json").write_text(json.dumps(source), encoding="utf-8")
        self.spec = spec
        (self.bundle / "manifest.json").write_text(json.dumps({"skills": [spec]}), encoding="utf-8")
        record = {"id": "demo-skill", "repository": "example/demo", "commit": "1" * 40,
                  "file_manifest": manifest_files, "files": 2, "status": "installed"}
        (self.bundle / "skills-install.json").write_text(json.dumps({"skills_installed": 1, "skills": [record]}), encoding="utf-8")
        verified = {"id": "demo-skill", "repository": "example/demo", "commit": "1" * 40,
                    "status": "installed-and-integrity-verified"}
        (self.bundle / "skills-verification.json").write_text(json.dumps({"installed_count": 1, "total": 1, "failures": [], "skills": [verified]}), encoding="utf-8")
        provenance = {"repository": "example/repo", "commit_sha": "a" * 40, "run_id": 12, "run_number": 3,
                      "run_attempt": 1, "ref": "refs/heads/feature", "job_name": "skills-integrity",
                      "job_id": 77, "artifact_name": "skills-bundle", "artifact_role": "skills-installation-bundle"}
        (self.bundle / "artifact-provenance.json").write_text(json.dumps(provenance), encoding="utf-8")
        self.out = self.root / "out"

    def tearDown(self):
        self.temp.cleanup()

    def run_main(self, *args):
        with patch("sys.argv", [str(SCRIPT), *args]):
            return module.main()

    def test_verified_bundle_produces_readable_agent_context(self):
        env = {"GITHUB_REPOSITORY": "example/repo", "GITHUB_SHA": "a" * 40,
               "GITHUB_RUN_ID": "12", "GITHUB_RUN_NUMBER": "3", "GITHUB_RUN_ATTEMPT": "1",
               "GITHUB_REF": "refs/heads/feature"}
        with patch.dict(os.environ, env, clear=False):
            self.assertEqual(0, self.run_main("--bundle-root", str(self.bundle), "--out-dir", str(self.out)))
        context = json.loads((self.out / "context.json").read_text(encoding="utf-8"))
        self.assertEqual("verified", context["status"])
        self.assertEqual(1, context["verified_skill_count"])
        self.assertEqual("demo-skill", context["skills"][0]["id"])
        self.assertIn("GPT-6 agent working on P.P.S", (self.out / "GPT6-SKILLS-CONTEXT.md").read_text(encoding="utf-8"))

    def test_changed_original_file_invalidates_context(self):
        (self.bundle / "skills" / "demo-skill" / "SKILL.md").write_text("tampered", encoding="utf-8")
        self.assertEqual(0, self.run_main("--bundle-root", str(self.bundle), "--out-dir", str(self.out)))
        context = json.loads((self.out / "context.json").read_text(encoding="utf-8"))
        self.assertEqual("invalid", context["status"])
        self.assertTrue(context["errors"])

    def test_missing_bundle_is_explicit_and_non_fatal_to_finalizer(self):
        self.assertEqual(0, self.run_main("--out-dir", str(self.out), "--missing-reason", "producer job was skipped"))
        context = json.loads((self.out / "context.json").read_text(encoding="utf-8"))
        self.assertEqual("missing", context["status"])
        self.assertIn("producer job was skipped", context["errors"][0])


if __name__ == "__main__":
    unittest.main(verbosity=2)
