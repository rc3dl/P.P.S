#!/usr/bin/env python3
"""Static contracts for resource-aware physical jobs and step-level KGE snapshot reuse."""
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = (ROOT / ".github/workflows/skills-audit.yml").read_text(encoding="utf-8")


def section(name: str, next_name: str) -> str:
    start = WORKFLOW.index(f"  {name}:\n")
    end = WORKFLOW.index(f"  {next_name}:\n", start)
    return WORKFLOW[start:end]


class WorkflowResourceSplitTests(unittest.TestCase):
    def test_static_security_job_does_not_start_postgres(self):
        block = section("security-static", "database-contracts")
        self.assertIn("outputs.run_security_static", block)
        self.assertNotIn("services:", block)
        self.assertNotIn("postgresql-client", block)
        self.assertNotIn("apt-get install", block)
        self.assertIn("test_verified_job_artifact.py", block)

    def test_database_contracts_is_the_only_postgres_consumer(self):
        block = section("database-contracts", "skills-integrity")
        self.assertIn("outputs.run_database_contracts", block)
        self.assertIn("services:", block)
        self.assertIn("postgres:", block)
        self.assertIn("postgresql-client", block)
        self.assertIn("20261214000300_vote_dashboard_postgres_integration.sql", block)
        static = section("security-static", "database-contracts")
        self.assertNotIn("20261214000300_vote_dashboard_postgres_integration.sql", static)

    def test_kge_snapshot_handoff_is_step_level_not_a_job_dependency(self):
        block = section("graph-explorer", "candidate-validation")
        self.assertIn("needs: [audit-scope]", block)
        self.assertNotIn("needs: [audit-scope, kge-core]", block)
        self.assertIn("wait_for_kge_snapshot.py", block)
        self.assertIn("download_verified_job_artifact.py", block)
        self.assertIn("--job-name kge-core", block)
        self.assertIn("--role knowledge-graph-snapshot", block)
        self.assertIn("steps.shared_snapshot.outputs.reuse == 'true'", block)
        self.assertIn("steps.shared_snapshot.outputs.reuse != 'true'", block)

    def test_graph_explorer_local_snapshot_only_builds_when_kge_is_not_reused(self):
        block = section("graph-explorer", "candidate-validation")
        generate = block.index("Generate Graph Explorer fallback snapshot")
        condition = block.index("steps.shared_snapshot.outputs.reuse != 'true'", generate)
        self.assertLess(generate, condition)
        self.assertEqual(block.count("tools/knowledge-graph/cli.mjs build"), 1)

    def test_skills_probes_start_one_preview_server_for_visual_and_cls_checks(self):
        block = section("skills-probes", "kge-core")
        self.assertEqual(block.count("npm run preview -- --host 127.0.0.1 --port 4173 --strictPort"), 1)
        self.assertIn("node .github/scripts/skill-probes.mjs", block)
        self.assertIn("node .github/scripts/pps-layout-shift-audit.mjs", block)

    def test_full_candidate_and_finalizer_require_both_security_lanes(self):
        candidate = section("candidate-validation", "finalize-review")
        finalizer = WORKFLOW[WORKFLOW.index("  finalize-review:\n"):]
        for block in (candidate, finalizer):
            self.assertIn("security-static", block)
            self.assertIn("database-contracts", block)


if __name__ == "__main__":
    unittest.main(verbosity=2)
