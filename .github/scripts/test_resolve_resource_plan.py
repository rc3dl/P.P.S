from __future__ import annotations

import copy
import hashlib
import json
import sys
import unittest
from pathlib import Path

from resolve_resource_plan import PlanError, resolve_plan

CATALOG_PATH = Path(__file__).resolve().parents[1] / "ci" / "resource-catalog.json"
CATALOG_BYTES = CATALOG_PATH.read_bytes()
CATALOG = json.loads(CATALOG_BYTES.decode("utf-8"))
CATALOG_SHA = hashlib.sha256(CATALOG_BYTES).hexdigest()
IDENTITY = {
    "repository": "rc3dl/P.P.S",
    "source_sha": "a" * 40,
    "workflow_file": ".github/workflows/skills-audit.yml",
    "workflow_ref": "rc3dl/P.P.S/.github/workflows/skills-audit.yml@refs/heads/feature",
    "workflow_sha": "a" * 40,
    "workflow_blob_sha": "b" * 40,
    "run_id": "9001",
    "run_number": "901",
    "run_attempt": "1",
    "event": "push",
    "ref": "refs/heads/feature",
}


def plan(selected, paths=None, mode="impact", *, event="push", is_main=False, **extra):
    identity = dict(IDENTITY)
    identity["event"] = event
    identity["ref"] = "refs/heads/main" if is_main else "refs/heads/feature"
    request = {
        "repository": "rc3dl/P.P.S",
        "identity": identity,
        "mode": mode,
        "selected_units": selected,
        "changed_paths": paths or [],
        "is_main": is_main,
        "catalog_sha256": CATALOG_SHA,
    }
    request.update(extra)
    return resolve_plan(copy.deepcopy(CATALOG), request)


class ResourcePlanTests(unittest.TestCase):
    def test_documentation_only_selects_no_domain_resources_and_reports_current_overfetch(self):
        result = plan([], ["docs/README-notes.md"])
        self.assertEqual(result["logical_units"]["selected"], [])
        self.assertEqual(result["physical_execution"]["current_jobs_not_in_logical_plan"], [])
        self.assertNotIn("current-kge-snapshot", result["resources"]["required"])
        self.assertEqual(result["validation"]["state"], "PASSED")

    def test_unit_test_only_requires_node_but_not_build_or_browser(self):
        result = plan(["app-quality"], ["tests/unit/voting-utils.test.js"])
        units = set(result["logical_units"]["selected"])
        resources = set(result["resources"]["required"])
        self.assertEqual(units, {"app-unit-tests"})
        self.assertIn("node-root-dependencies", resources)
        self.assertNotIn("application-build", resources)
        self.assertNotIn("chromium-node", resources)
        self.assertEqual(result["physical_execution"]["planned_jobs"], ["app-build", "audit-scope", "finalize-review"])
        self.assertEqual(result["physical_execution"]["known_resource_overfetch"]["app-build"]["resources"], ["application-build"])

    def test_visual_application_change_includes_skills_prerequisites(self):
        result = plan(["app-quality", "skills-probes"], ["src/App.jsx", "src/styles.css"])
        units = set(result["logical_units"]["selected"])
        resources = set(result["resources"]["required"])
        required = set(result["logical_units"]["required_closure"])
        self.assertTrue({"app-unit-tests", "app-build", "app-quality", "skills-integrity", "skills-probes"}.issubset(required))
        self.assertIn("chromium-node", resources)
        self.assertIn("tested-application-dist", resources)
        self.assertIn("verified-skills-bundle", resources)

    def test_browser_required_unit_selects_chromium(self):
        result = plan(["graph-explorer"], ["tools/knowledge-graph/viewer/src/main.jsx"])
        self.assertIn("chromium-node", result["resources"]["required"])
        self.assertIn("playwright-system-dependencies", result["resources"]["required"])

    def test_kge_core_only_owns_current_and_previous_snapshots(self):
        result = plan(["kge-core"])
        assignments = result["resources"]["producer_assignments"]
        self.assertEqual(assignments["current-kge-snapshot"]["producer_unit"], "kge-core")
        self.assertIn("previous-kge-snapshot", result["resources"]["required"])
        self.assertNotIn("graph-explorer", result["logical_units"]["required_closure"])

    def test_graph_explorer_only_is_the_current_snapshot_producer(self):
        result = plan(["graph-explorer"])
        assignments = result["resources"]["producer_assignments"]
        self.assertEqual(assignments["current-kge-snapshot"]["producer_unit"], "graph-explorer")
        self.assertNotIn("previous-kge-snapshot", result["resources"]["required"])

    def test_both_kge_consumers_share_one_canonical_snapshot_producer(self):
        result = plan(["kge-core", "graph-explorer"])
        assignment = result["resources"]["producer_assignments"]["current-kge-snapshot"]
        self.assertEqual(assignment["producer_unit"], "kge-core")
        self.assertEqual(assignment["consumers"], ["graph-explorer", "kge-core"])
        self.assertEqual(len([x for x in result["resources"]["producer_assignments"] if x == "current-kge-snapshot"]), 1)
        gates = result["resources"]["producer_gates"]
        self.assertEqual(gates[0]["resource_id"], "current-kge-snapshot")
        self.assertEqual(gates[0]["gates"][0]["consumer_unit"], "graph-explorer")
        self.assertTrue(gates[0]["gates"][0]["must_not_wait_for_entire_producer_job_when_step_level_handoff_is_possible"])

    def test_app_quality_and_skills_probes_share_app_build_dist_as_parallel_consumers(self):
        result = plan(["app-quality", "skills-probes"])
        required = set(result["logical_units"]["required_closure"])
        self.assertTrue({"app-quality", "app-build", "app-unit-tests", "skills-integrity", "skills-probes"}.issubset(required))
        self.assertNotIn("candidate-validation", required)
        app_dist = result["resources"]["producer_assignments"]["tested-application-dist"]
        self.assertEqual(app_dist["producer_unit"], "app-build")
        self.assertEqual(app_dist["producer_job"], "app-build")
        self.assertEqual(app_dist["consumers"], ["app-quality", "skills-probes"])

    def test_sql_only_change_selects_database_contracts_not_security_static(self):
        result = plan(["security-contracts", "app-quality"], ["supabase/migrations/example.sql"])
        units = set(result["logical_units"]["selected"])
        resources = set(result["resources"]["required"])
        self.assertIn("database-contracts", units)
        self.assertNotIn("security-static", units)
        self.assertIn("postgres16-service", resources)
        self.assertIn("postgresql-client", resources)

    def test_static_security_change_does_not_request_postgres(self):
        result = plan(["security-contracts"], [".github/scripts/test_verified_job_artifact.py"])
        units = set(result["logical_units"]["selected"])
        resources = set(result["resources"]["required"])
        self.assertIn("security-static", units)
        self.assertNotIn("database-contracts", units)
        self.assertNotIn("postgres16-service", resources)
        self.assertNotIn("postgresql-client", resources)
        self.assertNotIn("security-static", result["physical_execution"]["known_resource_overfetch"])
        self.assertNotIn("postgres16-service", resources)
        self.assertNotIn("postgresql-client", resources)

    def test_skills_change_resolves_bundle_and_application_prerequisites(self):
        result = plan(["skills-integrity", "skills-probes"], [".github/skills/webapp-testing/SKILL.md"])
        units = set(result["logical_units"]["required_closure"])
        resources = set(result["resources"]["required"])
        expected_units = {"skills-integrity", "skills-probes", "app-build", "app-unit-tests"}
        self.assertTrue(expected_units.issubset(units))
        self.assertNotIn("app-quality", units, "the split pipeline consumes app-build output directly; E2E is a parallel consumer")
        app_dist = result["resources"]["producer_assignments"]["tested-application-dist"]
        self.assertEqual(app_dist["producer_unit"], "app-build")
        self.assertEqual(app_dist["producer_job"], "app-build")
        self.assertTrue({"verified-skills-bundle", "tested-application-dist", "python-playwright"}.issubset(resources))

    def test_workflow_change_selects_full_domains_and_workflow_lint(self):
        result = plan(
            ["security-contracts", "skills-integrity", "app-quality", "skills-probes", "kge-core", "graph-explorer"],
            [".github/workflows/skills-audit.yml"],
        )
        self.assertIn("workflow-lint", result["logical_units"]["selected"])
        self.assertIn("actionlint-tool", result["resources"]["required"])
        self.assertEqual(result["physical_execution"]["external_workflows"], [".github/workflows/audit-workflow-lint.yml"])
        self.assertNotIn("actionlint", result["physical_execution"]["planned_jobs"])
        self.assertNotIn("candidate-validation", result["logical_units"]["required_closure"])

    def test_readme_and_general_documentation_do_not_schedule_graph_work(self):
        result = plan(["kge-core", "graph-explorer"], ["README.md"])
        self.assertEqual(result["logical_units"]["selected"], [])
        self.assertNotIn("current-kge-snapshot", result["resources"]["required"])

    def test_unknown_file_from_conservative_selector_keeps_full_impact_scope(self):
        result = plan(["security-contracts", "skills-integrity", "app-quality", "skills-probes", "kge-core", "graph-explorer"], ["unknown/file.bin"])
        self.assertTrue({"security-static", "database-contracts", "skills-integrity", "app-unit-tests", "app-quality", "skills-probes", "kge-core", "graph-explorer"}.issubset(set(result["logical_units"]["selected"])))

    def test_indirect_dependencies_are_closed_automatically(self):
        result = plan(["skills-probes"])
        units = set(result["logical_units"]["required_closure"])
        expected = {"skills-probes", "skills-integrity", "app-build", "app-unit-tests"}
        self.assertTrue(expected.issubset(units))
        self.assertNotIn("app-quality", units, "app-quality must remain a parallel consumer, not a prerequisite of skills-probes")

    def test_candidate_validation_is_added_only_for_full_main(self):
        main_plan = plan([], mode="full", is_main=True)
        feature_plan = plan([], mode="full", is_main=False)
        self.assertIn("candidate-validation", main_plan["logical_units"]["required_closure"])
        self.assertNotIn("candidate-validation", feature_plan["logical_units"]["required_closure"])

    def test_declared_playwright_and_chromium_versions_are_internally_compatible(self):
        result = plan(["skills-probes"])
        self.assertEqual(result["compatibility"]["declared_resource_contracts"], "PASSED")

    def test_observed_incompatible_node_version_blocks_plan(self):
        observed = {"node_major": 20, "python_minor": "3.12", "runner_os": "Linux", "runner_arch": "X64", "repository": "rc3dl/P.P.S"}
        with self.assertRaisesRegex(PlanError, "incompatible"):
            plan(["app-unit-tests"], observed_environment=observed)

    def test_observed_environment_missing_required_field_blocks_when_strict(self):
        with self.assertRaisesRegex(PlanError, "incomplete"):
            plan(["app-unit-tests"], observed_environment={"node_major": 22}, strict_environment=True)

    def test_resource_dependency_unknown_fails_catalog_validation(self):
        broken = copy.deepcopy(CATALOG)
        broken["resources"]["node-root-dependencies"]["dependencies"].append("missing-node-runtime")
        with self.assertRaisesRegex(PlanError, "Unknown resource dependency"):
            resolve_plan(broken, {
                "repository": "rc3dl/P.P.S", "identity": IDENTITY, "mode": "impact",
                "selected_units": ["app-unit-tests"], "changed_paths": [], "is_main": False,
            })

    def test_unit_dependency_cycle_fails_catalog_validation(self):
        broken = copy.deepcopy(CATALOG)
        broken["units"]["app-unit-tests"]["dependencies"] = ["app-quality"]
        with self.assertRaisesRegex(PlanError, "cycle"):
            resolve_plan(broken, {
                "repository": "rc3dl/P.P.S", "identity": IDENTITY, "mode": "impact",
                "selected_units": ["app-unit-tests"], "changed_paths": [], "is_main": False,
            })

    def test_resource_dependency_cycle_fails_catalog_validation(self):
        broken = copy.deepcopy(CATALOG)
        broken["resources"]["node-root-dependencies"]["dependencies"].append("node-root-dependencies")
        with self.assertRaisesRegex(PlanError, "cycle"):
            resolve_plan(broken, {
                "repository": "rc3dl/P.P.S", "identity": IDENTITY, "mode": "impact",
                "selected_units": ["app-unit-tests"], "changed_paths": [], "is_main": False,
            })

    def test_artifact_with_wrong_sha_is_rejected(self):
        claim = {
            "resource_id": "tested-application-dist", "source_sha": "c" * 40,
            "run_id": "9001", "run_attempt": "1", "producer_job": "app-build",
            "producer_job_id": 123, "artifact_id": 456, "artifact_name": "pps-app-dist",
            "digest": "sha256:" + "d" * 64,
        }
        with self.assertRaisesRegex(PlanError, "source_sha"):
            plan(["skills-probes"], artifact_claims=[claim])

    def test_artifact_from_another_attempt_is_rejected(self):
        claim = {
            "resource_id": "verified-skills-bundle", "source_sha": IDENTITY["source_sha"],
            "run_id": "9001", "run_attempt": "2", "producer_job": "skills-integrity",
            "producer_job_id": 123, "artifact_id": 456, "artifact_name": "pps-skills",
            "digest": "sha256:" + "d" * 64,
        }
        with self.assertRaisesRegex(PlanError, "run_attempt"):
            plan(["skills-probes"], artifact_claims=[claim])

    def test_missing_required_artifact_claim_blocks_when_requested(self):
        with self.assertRaisesRegex(PlanError, r"claim\(s\) missing"):
            plan(["skills-probes"], require_artifact_claims=True)

    def test_artifact_claim_requires_digest_and_producer_job_identity(self):
        claim = {
            "resource_id": "tested-application-dist", "source_sha": IDENTITY["source_sha"],
            "run_id": "9001", "run_attempt": "1", "producer_job": "app-build",
            "producer_job_id": 123, "artifact_id": 456, "artifact_name": "pps-app-dist",
            "digest": "bad-digest",
        }
        with self.assertRaisesRegex(PlanError, "SHA-256"):
            plan(["skills-probes"], artifact_claims=[claim])

    def test_producer_failure_cannot_be_overridden_by_consumer_pass(self):
        outcomes = {"app-build": "FAILED", "skills-probes": "PASSED"}
        with self.assertRaisesRegex(PlanError, "before resources/dependencies pass"):
            plan(["skills-probes"], unit_outcomes=outcomes)

    def test_resource_failure_cannot_be_overridden_by_producer_pass(self):
        with self.assertRaisesRegex(PlanError, "Cannot mark logical unit PASSED"):
            plan(["app-quality"], unit_outcomes={"app-build": "PASSED", "app-quality": "PASSED", "app-unit-tests": "PASSED"}, resource_outcomes={"application-build": "FAILED"})

    def test_missing_prepared_resources_are_not_implicitly_passed(self):
        with self.assertRaisesRegex(PlanError, "not verified as prepared"):
            plan(["app-quality"], require_prepared_resources=True)

    def test_unit_and_resource_states_remain_separate_and_not_run_by_default(self):
        result = plan(["app-unit-tests"])
        self.assertEqual(result["logical_units"]["records"]["app-unit-tests"]["selection_state"], "REQUIRED")
        self.assertEqual(result["logical_units"]["records"]["app-unit-tests"]["result_state"], "NOT_RUN")
        self.assertEqual(result["logical_units"]["records"]["graph-explorer"]["selection_state"], "NOT_REQUIRED")
        self.assertEqual(result["resources"]["records"]["node-root-dependencies"]["selection_state"], "REQUIRED")
        self.assertEqual(result["resources"]["records"]["node-root-dependencies"]["preparation_state"], "NOT_RUN")
        self.assertEqual(result["resources"]["records"]["chromium-node"]["preparation_state"], "NOT_REQUIRED")


    def test_valid_exact_artifact_claim_is_accepted(self):
        claim = {
            "resource_id": "tested-application-dist", "source_sha": IDENTITY["source_sha"],
            "run_id": "9001", "run_attempt": "1", "producer_job": "app-build",
            "producer_job_id": 123, "artifact_id": 456, "artifact_name": "pps-app-dist-901-attempt-1",
            "digest": "sha256:" + "d" * 64,
        }
        result = plan(["skills-probes"], artifact_claims=[claim])
        self.assertEqual(result["validation"]["state"], "PASSED")

    def test_duplicate_artifact_claim_is_rejected(self):
        claim = {
            "resource_id": "tested-application-dist", "source_sha": IDENTITY["source_sha"],
            "run_id": "9001", "run_attempt": "1", "producer_job": "app-build",
            "producer_job_id": 123, "artifact_id": 456, "artifact_name": "pps-app-dist-901-attempt-1",
            "digest": "sha256:" + "d" * 64,
        }
        with self.assertRaisesRegex(PlanError, "Duplicate artifact claim"):
            plan(["skills-probes"], artifact_claims=[claim, claim])

    def test_cli_requires_and_validates_explicit_workflow_identity(self):
        import os
        import subprocess
        import tempfile
        from pathlib import Path
        script = Path(__file__).with_name("resolve_resource_plan.py")
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / ".github/workflows").mkdir(parents=True)
            (root / ".github/workflows/skills-audit.yml").write_text("name: fixture\n", encoding="utf-8")
            manifest = root / ".github/ci/resource-catalog.json"
            manifest.parent.mkdir(parents=True, exist_ok=True)
            manifest.write_bytes(CATALOG_BYTES)
            selection_file = root / "selection.json"
            selection_file.write_text(json.dumps({"suite": "impact", "selected_units": ["kge-core"], "changed_paths": []}), encoding="utf-8")
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            subprocess.run(["git", "config", "user.email", "ci@example.test"], cwd=root, check=True)
            subprocess.run(["git", "config", "user.name", "CI"], cwd=root, check=True)
            subprocess.run(["git", "add", "."], cwd=root, check=True)
            subprocess.run(["git", "commit", "-qm", "fixture"], cwd=root, check=True)
            source_sha = subprocess.run(["git", "rev-parse", "HEAD"], cwd=root, capture_output=True, text=True, check=True).stdout.strip()
            env = dict(os.environ)
            env.update({
                "GITHUB_REPOSITORY": "rc3dl/P.P.S", "GITHUB_SHA": source_sha,
                "GITHUB_RUN_ID": "9001", "GITHUB_RUN_NUMBER": "901", "GITHUB_RUN_ATTEMPT": "1",
                "GITHUB_WORKFLOW_REF": "rc3dl/P.P.S/.github/workflows/skills-audit.yml@refs/heads/feature",
                "GITHUB_EVENT_NAME": "push", "GITHUB_REF": "refs/heads/feature",
                "PPS_WORKFLOW_FILE": ".github/workflows/skills-audit.yml",
            })
            output = root / "out/resource-plan.json"
            completed = subprocess.run([
                sys.executable, str(script), "--manifest", ".github/ci/resource-catalog.json",
                "--selection-file", str(selection_file), "--output", str(output),
            ], cwd=root, env=env, capture_output=True, text=True, check=False)
            self.assertEqual(completed.returncode, 0, completed.stderr)
            generated = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(generated["identity"]["source_sha"], source_sha)
            self.assertEqual(generated["identity"]["workflow_blob_sha"], subprocess.run(["git", "rev-parse", "HEAD:.github/workflows/skills-audit.yml"], cwd=root, capture_output=True, text=True, check=True).stdout.strip())
            self.assertEqual(generated["resources"]["producer_assignments"]["current-kge-snapshot"]["producer_unit"], "kge-core")
            env["PPS_WORKFLOW_FILE"] = ".github/workflows/audit-workflow-lint.yml"
            blocked = subprocess.run([
                sys.executable, str(script), "--manifest", ".github/ci/resource-catalog.json",
                "--selection-file", str(selection_file), "--output", str(root / "blocked.json"),
            ], cwd=root, env=env, capture_output=True, text=True, check=False)
            self.assertNotEqual(blocked.returncode, 0)
            self.assertIn("does not match GITHUB_WORKFLOW_REF", blocked.stderr)

    def test_plan_is_deterministic(self):
        first = plan(["kge-core", "graph-explorer"], ["tools/knowledge-graph/core/engine.mjs"])
        second = plan(["kge-core", "graph-explorer"], ["tools/knowledge-graph/core/engine.mjs"])
        self.assertEqual(json.dumps(first, sort_keys=True), json.dumps(second, sort_keys=True))


if __name__ == "__main__":
    unittest.main(verbosity=2)