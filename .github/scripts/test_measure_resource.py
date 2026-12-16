from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("measure_resource.py")


class MeasureResourceTests(unittest.TestCase):
    def make_git_repo(self, root: Path) -> dict[str, str]:
        (root / ".github/workflows").mkdir(parents=True)
        (root / ".github/workflows/system-validation.yml").write_text("name: test\n", encoding="utf-8")
        (root / "package.json").write_text('{"name":"fixture"}\n', encoding="utf-8")
        subprocess.run(["git", "init", "-q"], cwd=root, check=True)
        subprocess.run(["git", "config", "user.email", "ci@example.test"], cwd=root, check=True)
        subprocess.run(["git", "config", "user.name", "CI Test"], cwd=root, check=True)
        subprocess.run(["git", "add", "."], cwd=root, check=True)
        subprocess.run(["git", "commit", "-qm", "test fixture"], cwd=root, check=True)
        sha = subprocess.run(["git", "rev-parse", "HEAD"], cwd=root, check=True, capture_output=True, text=True).stdout.strip()
        env = dict(os.environ)
        env.update({
            "GITHUB_REPOSITORY": "example/engineering-system",
            "GITHUB_SHA": sha,
            "GITHUB_RUN_ID": "999",
            "GITHUB_RUN_NUMBER": "999",
            "GITHUB_RUN_ATTEMPT": "1",
            "GITHUB_WORKFLOW": "AI Engineering System Validation",
            "GITHUB_WORKFLOW_REF": "example/engineering-system/.github/workflows/system-validation.yml@refs/heads/fixture",
            "GITHUB_EVENT_NAME": "push",
            "GITHUB_REF": "refs/heads/fixture",
            "SYSTEM_WORKFLOW_FILE": ".github/workflows/system-validation.yml",
            "SYSTEM_SUITE": "impact",
            "RUNNER_OS": "Linux",
            "RUNNER_ARCH": "X64",
            "RUNNER_TEMP": str(root / "runner-temp"),
        })
        return env

    def invoke(self, root: Path, env: dict[str, str], output: Path, code: str, observe: str | None = None):
        cmd = [
            sys.executable, str(SCRIPT),
            "--resource", "test-resource",
            "--operation", "test-operation",
            "--job-name", "test-job",
            "--output", str(output),
        ]
        if observe:
            cmd.extend(["--observe", observe])
        cmd.extend(["--", sys.executable, "-c", code])
        return subprocess.run(cmd, cwd=root, env=env, check=False, capture_output=True, text=True)

    def test_records_command_and_instrumentation_metrics_and_caches_context(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            env = self.make_git_repo(root)
            output = root / "events.jsonl"
            observed = root / "observed"
            observed.mkdir()
            script = f"from pathlib import Path; Path({str(observed / 'made.txt')!r}).write_text('measured')"
            first = self.invoke(root, env, output, script, f"out={observed}")
            second = self.invoke(root, env, output, "pass", f"out={observed}")
            self.assertEqual(first.returncode, 0, first.stderr)
            self.assertEqual(second.returncode, 0, second.stderr)
            events = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
            self.assertEqual(len(events), 2)
            one, two = events
            for event in events:
                self.assertEqual(event["status"], "PASSED")
                self.assertGreaterEqual(event["total_measurement_duration_ms"], event["command_duration_ms"])
                self.assertEqual(event["instrumentation_overhead_ms"], event["total_measurement_duration_ms"] - event["command_duration_ms"])
                self.assertGreaterEqual(event["filesystem_scan_duration_ms"], 0)
                self.assertGreaterEqual(event["context_collection_duration_ms"], 0)
                self.assertEqual(event["audit_mode"], "impact")
                self.assertEqual(event["workflow_sha"], env["GITHUB_SHA"])
                self.assertRegex(event["workflow_definition_blob_sha"], r"^[0-9a-f]{40}$")
                self.assertEqual(event["dependency_fingerprint"]["package_lock_tracked"], False)
                self.assertIsNone(event["download_bytes"])
            self.assertFalse(one["context_cache_hit"])
            self.assertTrue(two["context_cache_hit"])
            self.assertEqual(one["observed_paths"]["out"]["filesystem_delta_bytes"], 8)
            self.assertIn("node", one["versions"])

    def test_preserves_exact_nonzero_exit_code(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            env = self.make_git_repo(root)
            output = root / "events.jsonl"
            result = self.invoke(root, env, output, "raise SystemExit(7)")
            self.assertEqual(result.returncode, 7)
            event = json.loads(output.read_text(encoding="utf-8").splitlines()[0])
            self.assertEqual(event["status"], "FAILED")
            self.assertEqual(event["exit_code"], 7)

    def test_observation_error_is_partial_but_does_not_mask_command_success(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            env = self.make_git_repo(root)
            output = root / "events.jsonl"
            link = root / "observed-link"
            target = root / "target"
            target.mkdir()
            link.symlink_to(target, target_is_directory=True)
            result = self.invoke(root, env, output, "pass", f"symlink={link}")
            self.assertEqual(result.returncode, 0, result.stderr)
            event = json.loads(output.read_text(encoding="utf-8").splitlines()[0])
            self.assertEqual(event["status"], "PASSED")
            self.assertEqual(event["observation_status"], "PARTIAL")
            self.assertIn("symlink", event["observation_errors"])

    def test_workflow_identity_mismatch_blocks_before_running_command(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            env = self.make_git_repo(root)
            env["SYSTEM_WORKFLOW_FILE"] = ".github/workflows/audit-workflow-lint.yml"
            output = root / "events.jsonl"
            marker = root / "ran.txt"
            result = self.invoke(root, env, output, f"from pathlib import Path; Path({str(marker)!r}).write_text('yes')")
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(marker.exists())
            self.assertFalse(output.exists())
            self.assertIn("does not match GITHUB_WORKFLOW_REF", result.stderr)

    def test_missing_explicit_workflow_file_blocks(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            env = self.make_git_repo(root)
            del env["SYSTEM_WORKFLOW_FILE"]
            output = root / "events.jsonl"
            result = self.invoke(root, env, output, "pass")
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(output.exists())
            self.assertIn("SYSTEM_WORKFLOW_FILE is required", result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)