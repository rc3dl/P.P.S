import unittest
from select_audit_scope import UNITS, scope_for_dispatch, scope_for_paths, outputs_for_scope


class SelectAuditScopeTests(unittest.TestCase):
    def test_public_ui_change_runs_app_quality_and_visual_probes_with_prerequisites(self):
        selected = scope_for_paths(["src/App.jsx", "src/styles.css"])
        self.assertEqual(selected, {"app-quality", "skills-integrity", "skills-probes"})

    def test_admin_and_student_database_contract_changes_run_security_and_app(self):
        selected = scope_for_paths(["supabase/migrations/20261214_example.sql"])
        self.assertEqual(selected, {"security-contracts", "app-quality"})

    def test_knowledge_graph_core_change_does_not_run_application_e2e(self):
        selected = scope_for_paths(["tools/knowledge-graph/core/query.mjs"])
        self.assertEqual(selected, {"kge-core", "graph-explorer"})

    def test_graph_viewer_change_runs_only_graph_explorer(self):
        self.assertEqual(scope_for_paths(["tools/knowledge-graph/viewer/src/main.jsx"]), {"graph-explorer"})

    def test_probe_changes_include_application_and_skill_prerequisites(self):
        self.assertEqual(
            scope_for_paths([".github/scripts/skill-probes.mjs"]),
            {"skills-integrity", "app-quality", "skills-probes"},
        )

    def test_pipeline_or_provenance_change_expands_to_all_units(self):
        for path in (
            ".github/workflows/skills-audit.yml",
            ".github/scripts/collect-modular-evidence.py",
            ".github/scripts/write-job-provenance.mjs",
        ):
            with self.subTest(path=path):
                self.assertEqual(scope_for_paths([path]), set(UNITS))

    def test_github_hidden_directory_paths_keep_their_leading_dot(self):
        self.assertEqual(
            scope_for_paths([".github/workflows/skills-audit.yml"]),
            set(UNITS),
        )

    def test_unknown_or_empty_change_set_fails_safe_to_full(self):
        self.assertEqual(scope_for_paths([]), set(UNITS))
        self.assertEqual(scope_for_paths(["unknown.binary"]), set(UNITS))

    def test_manual_diagnostic_suite_keeps_prerequisites(self):
        self.assertEqual(
            scope_for_dispatch("skills-probes"),
            {"skills-integrity", "app-quality", "skills-probes"},
        )
        self.assertEqual(scope_for_dispatch("full"), set(UNITS))

    def test_manual_unknown_suite_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "Unsupported audit suite"):
            scope_for_dispatch("random")

    def test_outputs_are_explicit_and_machine_readable(self):
        outputs = outputs_for_scope({"app-quality"}, "impact")
        self.assertEqual(outputs["suite"], "impact")
        self.assertEqual(outputs["run_app_quality"], "true")
        self.assertEqual(outputs["run_skills_probes"], "false")


if __name__ == "__main__":
    unittest.main(verbosity=2)
