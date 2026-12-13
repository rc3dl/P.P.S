#!/usr/bin/env python3
"""Select the smallest safe P.P.S audit scope from changed repository paths.

The selector is deliberately conservative: unknown paths and pipeline-critical
changes expand to every required unit. Dependency closure is explicit and tested.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Iterable

UNITS = (
    "security-contracts",
    "skills-integrity",
    "app-quality",
    "skills-probes",
    "kge-core",
    "graph-explorer",
)
DIAGNOSTIC_SUITES = set(UNITS)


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
    if "graph-explorer" in selected and "kge-core" in selected:
        selected.update({"kge-core"})
    return selected


def scope_for_paths(paths: Iterable[str]) -> set[str]:
    changed = [_normalise(path) for path in paths if _normalise(path)]
    if not changed:
        return _all()

    selected: set[str] = set()
    for path in changed:
        # Changes to orchestration, artifact provenance or the evidence schema
        # can invalidate every unit's trust chain. Validate the whole pipeline.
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
                "docs/SKILLS-AUDIT-PIPELINE.md",
                "docs/quality/CAPABILITY-TRACEABILITY.md",
            }
        ):
            return _all()

        if path.startswith(".github/skills/"):
            selected.update({"skills-integrity", "skills-probes"})
        elif path.startswith(".github/scripts/"):
            if any(token in path for token in (
                "skill-probes", "webapp-testing", "taste-layout-adapter",
            )):
                selected.add("skills-probes")
            elif any(token in path for token in (
                "install-skills", "verify-skills", "skill-integrity",
                "skill-installer-safety",
            )):
                selected.update({"skills-integrity", "skills-probes", "security-contracts"})
            else:
                selected.add("security-contracts")
        elif path.startswith("src/") or path.startswith("public/") or path == "index.html":
            selected.update({"app-quality", "skills-probes"})
            if path in {"src/lib/permissions.js", "src/lib/supabase.js"}:
                selected.add("security-contracts")
        elif path.startswith("tests/e2e/") or path.startswith("tests/unit/"):
            selected.add("app-quality")
        elif path.startswith("supabase/"):
            selected.update({"security-contracts", "app-quality"})
        elif path.startswith("tools/knowledge-graph/viewer/"):
            selected.add("graph-explorer")
        elif path.startswith("tools/knowledge-graph/"):
            selected.update({"kge-core", "graph-explorer"})
        elif path.startswith("docs/knowledge-graph/") or path.startswith("docs/") or path.startswith("plans/") or path == "README.md":
            selected.update({"kge-core", "graph-explorer"})
        elif path in {"package.json", "package-lock.json", "npm-shrinkwrap.json", "vite.config.js", "playwright.config.js"}:
            return _all()
        elif path in {".env.example", ".gitignore"}:
            selected.update({"security-contracts", "app-quality"})
        else:
            # Never guess that a changed file is irrelevant to quality.
            return _all()

    return _with_dependencies(selected) if selected else _all()


def scope_for_dispatch(suite: str) -> set[str]:
    requested = str(suite or "full").strip()
    if requested == "full":
        return _all()
    if requested not in DIAGNOSTIC_SUITES:
        raise ValueError("Unsupported audit suite: " + requested)
    return _with_dependencies({requested})


def outputs_for_scope(units: set[str], suite: str) -> dict[str, str]:
    return {
        "suite": suite,
        **{
            "run_" + unit.replace("-", "_"): "true" if unit in units else "false"
            for unit in UNITS
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--paths-file")
    parser.add_argument("--suite")
    parser.add_argument("--github-output")
    args = parser.parse_args()

    if args.suite is not None:
        suite = args.suite
        units = scope_for_dispatch(suite)
    else:
        if not args.paths_file:
            parser.error("provide --suite or --paths-file")
        units = scope_for_paths(Path(args.paths_file).read_text(encoding="utf-8").splitlines())
        suite = "impact"

    outputs = outputs_for_scope(units, suite)
                stream.write(f"{key}={value}\n")
        with open(args.github_output, "a", encoding="utf-8") as stream:
            for key, value in outputs.items():
                stream.write(f"{key}={value}\\n")
    print(json.dumps({"suite": suite, "selected_units": sorted(units), "outputs": outputs}, indent=2))


if __name__ == "__main__":
    main()
