#!/usr/bin/env python3
import unittest

from wait_for_kge_snapshot import resolve_snapshot_dependency, select_exact_artifact, select_kge_job


class WaitForKgeSnapshotTests(unittest.TestCase):
    def test_waits_for_exact_successful_producer_and_artifact(self):
        run_id = 12345
        expected_name = f"engineering-system-knowledge-graph-{run_id}-2"
        job_responses = [
            {"jobs": [{"id": 77, "name": "kge-core", "status": "in_progress", "conclusion": None}]},
            {"jobs": [{"id": 77, "name": "kge-core", "status": "completed", "conclusion": "success"}]},
        ]
        artifact_response = {
            "artifacts": [{
                "id": 88,
                "name": expected_name,
                "digest": "sha256:" + "a" * 64,
                "size_in_bytes": 1024,
                "expired": False,
                "workflow_run": {"id": run_id},
            }]
        }
        calls = []
        clock = [0.0]

        def fake_get(url, token):
            calls.append(url)
            if url.endswith("/jobs?per_page=100"):
                return job_responses.pop(0)
            return artifact_response

        def fake_sleep(seconds):
            clock[0] += seconds

        result = resolve_snapshot_dependency(
            api_base="https://api.github.com",
            repository="example/engineering-system",
            run_id=run_id,
            run_attempt=2,
            token="test-token",
            timeout_seconds=30,
            poll_interval=2,
            get_json=fake_get,
            sleep=fake_sleep,
            monotonic=lambda: clock[0],
        )
        self.assertTrue(result["reuse"])
        self.assertEqual(result["producer_job_id"], 77)
        self.assertEqual(result["producer_attempt"], 2)
        self.assertEqual(result["artifact_id"], 88)
        self.assertEqual(result["artifact_name"], expected_name)
        self.assertEqual(result["artifact_digest"], "sha256:" + "a" * 64)
        self.assertEqual(len(calls), 3)

    def test_failed_kge_job_returns_fallback_without_looking_for_an_artifact(self):
        result = resolve_snapshot_dependency(
            api_base="https://api.github.com",
            repository="example/engineering-system",
            run_id=12345,
            run_attempt=1,
            token="test-token",
            get_json=lambda url, token: {"jobs": [{
                "id": 77, "name": "kge-core", "status": "completed", "conclusion": "failure"
            }]},
            sleep=lambda _: self.fail("a completed failed producer should not poll"),
        )
        self.assertFalse(result["reuse"])
        self.assertIn("failure", result["reason"])
        self.assertEqual(result["producer_job_id"], 77)

    def test_rejects_ambiguous_jobs_and_wrong_run_artifacts(self):
        with self.assertRaisesRegex(ValueError, "multiple kge-core"):
            select_kge_job({"jobs": [
                {"id": 1, "name": "kge-core", "status": "completed"},
                {"id": 2, "name": "kge-core", "status": "completed"},
            ]})
        with self.assertRaisesRegex(ValueError, "different workflow run"):
            select_exact_artifact(
                {"artifacts": [{
                    "id": 88,
                    "name": "engineering-system-knowledge-graph-12345-1",
                    "digest": "sha256:" + "a" * 64,
                    "workflow_run": {"id": 999},
                }]},
                expected_name="engineering-system-knowledge-graph-12345-1",
                run_id=12345,
            )

    def test_rejects_invalid_artifact_digest(self):
        with self.assertRaisesRegex(ValueError, "digest"):
            select_exact_artifact(
                {"artifacts": [{
                    "id": 88,
                    "name": "engineering-system-knowledge-graph-12345-1",
                    "digest": "invalid",
                    "workflow_run": {"id": 12345},
                }]},
                expected_name="engineering-system-knowledge-graph-12345-1",
                run_id=12345,
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)
