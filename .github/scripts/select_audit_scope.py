#!/usr/bin/env python3
"""Select P.P.S audit units conservatively and emit a machine-readable selection manifest."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Iterable

UNITS = (
    "security-static",
    "database-contracts",
    "skills-integrity",
    "app-quality",
    "skills-probes",
    "kge-core",
    "graph-explorer",
)
DIAGNOSTIC_SUITES = set(UNITS) | {"security-contracts"}


def _normalise(path: str) -> str:
    normalised = str(path or "").strip().replace("\\", "/")
    while normalised.startswith("./"):
        normalised = normalised[2:]
    return normalised


def _all() -> set[str]:
    return set(UNITS)


def _with_dependencies(units: set[str]) -> set[str]:
    selected = set(units)
    if "skills-probes" in selected:
        selected.update({"skills-integrity", "app-quality"})
    return selected


def scope_for_paths(paths: Iterable[str]) -> set[str]:
    changed = [_normalise(path) for path in paths if _normalise(path)]
    if not changed:
        return _all()

    selected: set[str] = set()
    for path in changed:
        # Pipeline and provenance code can invalidate the trust chain of every unit.
        if (
            path.startswith(".github/workflows/")
            or path.startswith(".github/actions/")
            or path in {
                ".github/scripts/modular_audit.py",
                ".github/scripts/collect-modular-evidence.py",
                ".github/scripts/generate-modular-review-packet.mjs",
                ".github/scripts/generate-review-packet.mjs",
                ".github/scripts/build-audit-unit-index.mjs",
                ".github/scripts/write-job-provenance.mjs",
                ".github/scripts/verify-job-provenance.mjs",
                ".github/scripts/capture-job-artifact.py",
                ".github/scripts/prepare-job-evidence.py",
                ".github/scripts/download_verified_job_artifact.py",
                ".github/scripts/github_artifact_download.py",
                ".github/scripts/select_audit_scope.py",
                ".github/scripts/resolve_resource_plan.py",
                ".github/scripts/measure_resource.py",
                ".github/scripts/test_measure_resource.py",
                ".github/scripts/test_resolve_resource_plan.py",
                ".github/scripts/test_select_audit_scope.py",
                ".github/scripts/test-generate-modular-review-packet.mjs",
                ".github/scripts/skill-flow-d.mjs",
                ".github/scripts/test-skill-flow-d.mjs",
                ".github/ci/resource-catalog.json",
                "docs/SKILLS-AUDIT-PIPELINE.md",
                "docs/quality/CAPABILITY-TRACEABILITY.md",
            }
        ):
            return _all()

        if path == ".github/quality/visual-surface-registry.json":
            # Visual catalog changes require integrity plus application and visual probes, not unrelated domains.
            selected.add("skills-probes")
        elif path == ".github/scripts/test-visual-surface-registry.mjs":
            selected.add("skills-integrity")
        elif path in {".github/skills/task-routing.json"}:
            selected.add("skills-integrity")
        elif path in {".github/skills/GPT6-AGENT-RUNBOOK.md", ".github/skills/SKILL-APPLICATION-REPORT.template.md"}:
            continue
        elif path.startswith(".github/skills/"):
            selected.update({"skills-integrity", "skills-probes"})
        elif path in {
            ".github/scripts/approval_gate.py",
            ".github/scripts/test_approval_gate.py",
        }:
            selected.add("security-static")
        elif path == ".github/scripts/skill-static-probes.mjs":
            selected.add("skills-integrity")
        elif path in {
            ".github/scripts/chromium-runtime-identity.mjs",
            ".github/scripts/test-chromium-runtime-identity.mjs",
        }:
            # The baseline indexer imports this parser and its tests live in skills-integrity.
            selected.update({"security-static", "skills-integrity", "app-quality", "skills-probes"})
        elif "static-skill-probe-contract" in path:
            selected.add("skills-integrity")
        elif "pps-layout-shift-" in path:
            selected.update({"skills-integrity", "skills-probes"})
        elif path == ".github/scripts/verify-playwright-browser.mjs":
            selected.update({"app-quality", "graph-explorer", "skills-probes"})
        elif path.startswith(".github/scripts/"):
            if any(token in path for token in ("plan-task-skills", "skill-text-normalization")):
                selected.add("skills-integrity")
            elif any(token in path for token in (
                "skill-probes", "webapp-testing", "taste-layout-adapter",
                "pps-layout-contract", "pps-canvas-benchmark",
                "pps-layout-shift-audit", "visual-findings-review", "test-visual-findings",
            )):
                selected.add("skills-probes")
            elif any(token in path for token in ("visual-baseline-memory", "visual-baseline-index", "generate-modular-review-packet")):
                selected.add("skills-integrity")
            elif any(token in path for token in (
                "install-skills", "verify-skills", "skill-integrity",
                "skill-installer-safety", "prepare-gpt6-skills-context",
                "test_prepare_gpt6_skills_context",
            )):
                selected.update({"skills-integrity", "skills-probes", "security-static"})
            else:
                selected.add("security-static")
        elif path.startswith("src/") or path.startswith("public/") or path == "index.html":
            selected.update({"app-quality", "skills-probes"})
            if path in {"src/lib/permissions.js", "src/lib/supabase.js"}:
                selected.add("security-static")
        elif path.startswith("tests/e2e/") or path.startswith("tests/unit/"):
            # These suites currently live in the same physical app-quality job.
            selected.add("app-quality")
        elif path.startswith("supabase/"):
            selected.update({"database-contracts", "app-quality"})
        elif path.startswith("tools/knowledge-graph/viewer/"):
            selected.add("graph-explorer")
        elif path.startswith("tools/knowledge-graph/"):
            selected.update({"kge-core", "graph-explorer"})
        elif path.startswith("docs/knowledge-graph/"):
            selected.update({"kge-core", "graph-explorer"})
        elif path.startswith("docs/") or path.startswith("plans/") or path == "README.md":
            # Generic documentation does not change the tested application or graph inputs.
            continue
        elif path == "playwright.config.js":
            # The root Playwright config is consumed by App Quality only.
            selected.add("app-quality")
        elif path == "vite.config.js":
            # The root Vite config builds the application consumed by Skills Probes.
            selected.update({"app-quality", "skills-probes"})
        elif path in {"package.json", "package-lock.json", "npm-shrinkwrap.json"}:
            return _all()
        elif path in {".env.example", ".gitignore"}:
            selected.update({"security-static", "app-quality"})
        else:
            # Unknown inputs fail safe to a full domain audit.
            return _all()

    return _with_dependencies(selected)


def scope_for_dispatch(suite: str) -> set[str]:
    requested = str(suite or "full").strip()
    if requested == "full":
        return _all()
    if requested not in DIAGNOSTIC_SUITES:
        raise ValueError("Unsupported audit suite: " + requested)
    diagnostic_units = {"security-static", "database-contracts"} if requested == "security-contracts" else {requested}
    return _with_dependencies(diagnostic_units)


def outputs_for_scope(units: set[str], suite: str) -> dict[str, str]:
    return {
        "suite": suite,
        **{
            "run_" + unit.replace("-", "_"): "true" if unit in units else "false"
            for unit in UNITS
        },
    }



def suite_for_paths(paths: Iterable[str]) -> str:
    """Reserve full audits for pipeline/provenance changes; visual catalog changes use impact scopes."""
    changed = [_normalise(path) for path in paths if _normalise(path)]
    full_paths = {
        ".github/scripts/collect-visual-coverage-evidence.mjs",
        ".github/scripts/build-visual-baseline-index.mjs",
        ".github/scripts/persist-visual-baseline-index.mjs",
        ".github/scripts/visual-baseline-memory.mjs",
        ".github/scripts/collect-modular-evidence.py",
        ".github/scripts/generate-modular-review-packet.mjs",
        ".github/scripts/test-generate-modular-review-packet.mjs",
        ".github/scripts/write-job-provenance.mjs",
        ".github/scripts/verify-job-provenance.mjs",
        ".github/scripts/select_audit_scope.py",
        ".github/scripts/test_select_audit_scope.py",
        ".github/scripts/resolve_resource_plan.py",
        # Flow D coordinates every visual, interaction and motion Skill; changing its executor or contract tests invalidates full-audit evidence.
        ".github/scripts/skill-flow-d.mjs",
        ".github/scripts/test-skill-flow-d.mjs",
        ".github/ci/resource-catalog.json",
    }
    if not changed or any(path.startswith((".github/workflows/", ".github/actions/")) for path in changed):
        return "full"
    return "full" if any(path in full_paths for path in changed) else "impact"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--paths-file")
    parser.add_argument("--suite")
    parser.add_argument("--github-output")
    parser.add_argument("--json-output")
    args = parser.parse_args()

    changed_paths: list[str] = []
    if args.suite is not None:
        suite = args.suite
        units = scope_for_dispatch(suite)
    else:
        if not args.paths_file:
            parser.error("provide --suite or --paths-file")
        changed_paths = sorted({_normalise(path) for path in Path(args.paths_file).read_text(encoding="utf-8").splitlines() if _normalise(path)})
        units = scope_for_paths(changed_paths)
        suite = suite_for_paths(changed_paths)

    outputs = outputs_for_scope(units, suite)
    if args.github_output:
        with open(args.github_output, "a", encoding="utf-8") as stream:
            for key, value in outputs.items():
                stream.write(f"{key}={value}\n")
    selection = {
        "schema_version": 1,
        "suite": suite,
        "selected_units": sorted(units),
        "changed_paths": changed_paths,
        "outputs": outputs,
    }
    rendered = json.dumps(selection, indent=2, sort_keys=True)
    if args.json_output:
        output_path = Path(args.json_output)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(rendered + "\n", encoding="utf-8")
    print(rendered)


if __name__ == "__main__":
    main()