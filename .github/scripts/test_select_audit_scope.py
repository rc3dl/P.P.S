import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from select_audit_scope import UNITS, scope_for_dispatch, scope_for_paths, outputs_for_scope, suite_for_paths


class SelectAuditScopeTests(unittest.TestCase):
    def test_public_ui_change_runs_app_quality_and_visual_probes_with_prerequisites(self):
        selected = scope_for_paths(["src/App.jsx", "src/styles.css"])
        self.assertEqual(selected, {"app-quality", "skills-integrity", "skills-probes"})

    def test_admin_and_student_database_contract_changes_run_security_and_app(self):
        selected = scope_for_paths(["supabase/migrations/20261214_example.sql"])
        self.assertEqual(selected, {"database-contracts", "app-quality"})

    def test_knowledge_graph_core_change_runs_kge_and_graph_explorer(self):
        selected = scope_for_paths(["tools/knowledge-graph/core/query.mjs"])
        self.assertEqual(selected, {"kge-core", "graph-explorer"})

    def test_root_playwright_config_runs_only_app_quality(self):
        self.assertEqual(scope_for_paths(["playwright.config.js"]), {"app-quality"})

    def test_root_vite_config_runs_app_and_visual_probe_prerequisites_only(self):
        self.assertEqual(
            scope_for_paths(["vite.config.js"]),
            {"app-quality", "skills-integrity", "skills-probes"},
        )


    def test_graph_viewer_change_runs_only_graph_explorer(self):
        self.assertEqual(scope_for_paths(["tools/knowledge-graph/viewer/src/main.jsx"]), {"graph-explorer"})

    def test_approval_gate_changes_always_run_security_contracts(self):
        for path in (
            ".github/scripts/approval_gate.py",
            ".github/scripts/test_approval_gate.py",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), {"security-static"})


    def test_task_skill_router_and_tests_run_in_skills_integrity(self):
        for path in (
            ".github/scripts/plan-task-skills.mjs",
            ".github/scripts/test-plan-task-skills.mjs",
            ".github/scripts/skill-text-normalization.mjs",
            ".github/skills/task-routing.json",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), {"skills-integrity"})

    def test_agent_runbook_and_report_template_are_documentation_only(self):
        self.assertEqual(
            scope_for_paths([
                ".github/skills/GPT6-AGENT-RUNBOOK.md",
                ".github/skills/SKILL-APPLICATION-REPORT.template.md",
            ]),
            set(),
        )


    def test_audit_selector_implementation_and_its_tests_force_full_suite(self):
        for path in (
            ".github/scripts/select_audit_scope.py",
            ".github/scripts/test_select_audit_scope.py",
            ".github/workflows/skills-audit.yml",
            ".github/ci/resource-catalog.json",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), set(UNITS))

    def test_task_router_implementation_is_scoped_to_skills_integrity_only(self):
        self.assertEqual(
            scope_for_paths([
                ".github/scripts/plan-task-skills.mjs",
                ".github/scripts/test-plan-task-skills.mjs",
                ".github/scripts/skill-text-normalization.mjs",
                ".github/skills/task-routing.json",
            ]),
            {"skills-integrity"},
        )

    def test_probe_changes_include_application_and_skill_prerequisites(self):
        self.assertEqual(
            scope_for_paths([".github/scripts/skill-probes.mjs"]),
            {"skills-integrity", "app-quality", "skills-probes"},
        )

    def test_native_visual_review_and_canvas_probes_run_in_skills_quality(self):
        for path in (
            ".github/scripts/pps-layout-contract.mjs",
            ".github/scripts/pps-canvas-benchmark.mjs",
            ".github/scripts/visual-findings-review.mjs",
            ".github/scripts/test-visual-findings.mjs",
        ):
            with self.subTest(path=path):
                self.assertEqual(
                    scope_for_paths([path]),
                    {"skills-integrity", "app-quality", "skills-probes"},
                )

    def test_visual_baseline_memory_engine_and_tests_run_in_skills_integrity(self):
        for path in (
            ".github/scripts/visual-baseline-memory.mjs",
            ".github/scripts/test-visual-baseline-memory.mjs",
            ".github/scripts/build-visual-baseline-index.mjs",
            ".github/scripts/test-build-visual-baseline-index.mjs",
            ".github/scripts/persist-visual-baseline-index.mjs",
            ".github/scripts/test-persist-visual-baseline-index.mjs",
            ".github/scripts/static-skill-probe-contract.mjs",
            ".github/scripts/test-static-skill-probe-contract.mjs",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), {"skills-integrity"})

    def test_static_skill_probes_run_with_skills_integrity_without_dist_or_browser(self):
        self.assertEqual(
            scope_for_paths([".github/scripts/skill-static-probes.mjs"]),
            {"skills-integrity"},
        )

    def test_chromium_runtime_identity_parser_runs_with_all_consumers(self):
        for path in (
            ".github/scripts/chromium-runtime-identity.mjs",
            ".github/scripts/test-chromium-runtime-identity.mjs",
        ):
            with self.subTest(path=path):
                self.assertEqual(
                    scope_for_paths([path]),
                    {"security-static", "skills-integrity", "app-quality", "skills-probes"},
                )

    def test_playwright_browser_verifier_selects_all_browser_consumers_and_prerequisite(self):
        self.assertEqual(
            scope_for_paths([".github/scripts/verify-playwright-browser.mjs"]),
            {"app-quality", "graph-explorer", "skills-integrity", "skills-probes"},
        )

    def test_gpt6_skills_context_bridge_runs_all_required_producers(self):
        for path in (
            ".github/scripts/prepare-gpt6-skills-context.py",
            ".github/scripts/test_prepare_gpt6_skills_context.py",
        ):
            with self.subTest(path=path):
                self.assertEqual(
                    scope_for_paths([path]),
                    {"security-static", "skills-integrity", "app-quality", "skills-probes"},
                )

    def test_pipeline_or_provenance_change_expands_to_all_units(self):
        for path in (
            ".github/workflows/skills-audit.yml",
            ".github/scripts/collect-modular-evidence.py",
            ".github/scripts/write-job-provenance.mjs",
            ".github/scripts/resolve_resource_plan.py",
            ".github/scripts/measure_resource.py",
            ".github/scripts/test_measure_resource.py",
            ".github/scripts/test_resolve_resource_plan.py",
            ".github/scripts/test_select_audit_scope.py",
            ".github/ci/resource-catalog.json",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), set(UNITS))

    def test_generic_documentation_change_runs_no_domain_unit(self):
        self.assertEqual(scope_for_paths(["docs/README-notes.md", "plans/proposal.md"]), set())
        self.assertEqual(scope_for_paths(["README.md"]), set())

    def test_knowledge_graph_documentation_still_runs_graph_units(self):
        self.assertEqual(scope_for_paths(["docs/knowledge-graph/schema.md"]), {"kge-core", "graph-explorer"})

    def test_github_hidden_directory_paths_keep_their_leading_dot(self):
        self.assertEqual(scope_for_paths([".github/workflows/skills-audit.yml"]), set(UNITS))

    def test_unknown_or_empty_change_set_fails_safe_to_full(self):
        self.assertEqual(scope_for_paths([]), set(UNITS))
        self.assertEqual(scope_for_paths(["unknown.binary"]), set(UNITS))

    def test_manual_diagnostic_suite_keeps_prerequisites(self):
        self.assertEqual(scope_for_dispatch("skills-probes"), {"skills-integrity", "app-quality", "skills-probes"})
        self.assertEqual(scope_for_dispatch("security-static"), {"security-static"})
        self.assertEqual(scope_for_dispatch("database-contracts"), {"database-contracts"})
        self.assertEqual(scope_for_dispatch("security-contracts"), {"security-static", "database-contracts"})
        self.assertEqual(scope_for_dispatch("full"), set(UNITS))

    def test_full_dispatch_emits_every_domain_as_an_explicit_gate(self):
        selected = scope_for_dispatch("full")
        self.assertEqual(selected, set(UNITS))
        outputs = outputs_for_scope(selected, "full")
        self.assertEqual(outputs["suite"], "full")
        for unit in UNITS:
            key = "run_" + unit.replace("-", "_")
            with self.subTest(unit=unit):
                self.assertEqual(outputs[key], "true")

    def test_manual_unknown_suite_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "Unsupported audit suite"):
            scope_for_dispatch("random")

    def test_outputs_are_explicit_and_machine_readable(self):
        outputs = outputs_for_scope({"app-quality"}, "impact")
        self.assertEqual(outputs["suite"], "impact")
        self.assertEqual(outputs["run_app_quality"], "true")
        self.assertEqual(outputs["run_skills_probes"], "false")
        self.assertEqual(outputs["run_security_static"], "false")
        self.assertEqual(outputs["run_database_contracts"], "false")


    def test_layout_shift_audit_selects_skills_integrity_and_all_probe_prerequisites(self):
        expected = {"skills-integrity", "app-quality", "skills-probes"}
        for path in (
            ".github/scripts/pps-layout-shift-audit.mjs",
            ".github/scripts/pps-layout-shift-metrics.mjs",
            ".github/scripts/test-pps-layout-shift-audit.mjs",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), expected)

    def test_visual_registry_changes_select_only_visual_units(self):
        self.assertEqual(
            scope_for_paths([".github/quality/visual-surface-registry.json"]),
            {"skills-integrity", "app-quality", "skills-probes"},
        )
        self.assertEqual(suite_for_paths([".github/quality/visual-surface-registry.json"]), "impact")
        self.assertEqual(
            scope_for_paths([".github/scripts/test-visual-surface-registry.mjs"]),
            {"skills-integrity"},
        )
        self.assertEqual(suite_for_paths([".github/scripts/test-visual-surface-registry.mjs"]), "impact")

    def test_pipeline_changes_are_labelled_full(self):
        for path in (
            ".github/workflows/skills-audit.yml",
            ".github/scripts/test_select_audit_scope.py",
            ".github/scripts/collect-visual-coverage-evidence.mjs",
        ):
            with self.subTest(path=path):
                self.assertEqual(suite_for_paths([path]), "full")

    def test_flow_d_executor_and_contract_tests_force_full_suite(self):
        for path in (
            ".github/scripts/skill-flow-d.mjs",
            ".github/scripts/test-skill-flow-d.mjs",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), set(UNITS))
                self.assertEqual(suite_for_paths([path]), "full")
                self.assertEqual(scope_for_paths([path, "src/styles.css"]), set(UNITS))

    def test_gpt6_review_packet_flow_d_contract_changes_force_full_suite(self):
        path = ".github/scripts/test-generate-modular-review-packet.mjs"
        self.assertEqual(scope_for_paths([path]), set(UNITS))
        self.assertEqual(suite_for_paths([path]), "full")

    def test_ordinary_app_changes_remain_impact_suite(self):
        self.assertEqual(suite_for_paths(["src/App.jsx"]), "impact")
        self.assertEqual(suite_for_paths(["docs/README-notes.md"]), "impact")

    def test_cli_writes_exact_selection_manifest(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            changed = root / "changed.txt"
            changed.write_text("docs/only.md\n", encoding="utf-8")
            output = root / "selection.json"
            result = subprocess.run(
                [sys.executable, str(Path(__file__).with_name("select_audit_scope.py")), "--paths-file", str(changed), "--json-output", str(output)],
                check=False, capture_output=True, text=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            selection = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(selection["suite"], "impact")
            self.assertEqual(selection["selected_units"], [])
            self.assertEqual(selection["changed_paths"], ["docs/only.md"])
            self.assertTrue(all(value == "false" for key, value in selection["outputs"].items() if key.startswith("run_")))


if __name__ == "__main__":
    unittest.main(verbosity=2)