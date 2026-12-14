#!/usr/bin/env python3
"""Resolve logical audit units and physical resources into a deterministic, fail-closed plan."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, Iterable

ALLOWED_OUTCOMES = {"PASSED", "FAILED", "NOT_RUN"}
SELECTION_STATES = {"REQUIRED", "NOT_REQUIRED"}


class PlanError(ValueError):
    """Raised when a plan is incomplete, incompatible or unsafe to execute."""


def _git(root: Path, *arguments: str) -> str:
    completed = subprocess.run(
        ["git", *arguments], cwd=root, check=False, capture_output=True, text=True, timeout=15
    )
    if completed.returncode:
        raise PlanError("Git identity lookup failed: " + (completed.stderr.strip() or " ".join(arguments)))
    return completed.stdout.strip()


def resolve_workflow_identity(root: Path, env: dict[str, str]) -> dict[str, str]:
    workflow_file = str(env.get("PPS_WORKFLOW_FILE") or "").strip().replace("\\", "/")
    workflow_ref = str(env.get("GITHUB_WORKFLOW_REF") or "").strip()
    repository = str(env.get("GITHUB_REPOSITORY") or "").strip()
    source_sha = str(env.get("GITHUB_SHA") or "").strip()
    if not workflow_file:
        raise PlanError("PPS_WORKFLOW_FILE is required; workflow identity must not be inferred from the display name")
    if not repository or not workflow_ref or not source_sha:
        raise PlanError("GITHUB_REPOSITORY, GITHUB_WORKFLOW_REF and GITHUB_SHA are required")
    if not re.fullmatch(r"[0-9a-f]{40}", source_sha):
        raise PlanError("GITHUB_SHA must be an exact 40-character commit SHA")
    if not workflow_file.startswith(".github/workflows/") or ".." in Path(workflow_file).parts:
        raise PlanError("PPS_WORKFLOW_FILE must be a safe path below .github/workflows/")
    prefix = repository + "/"
    workflow_ref_path = workflow_ref.split("@", 1)[0]
    if not workflow_ref_path.startswith(prefix) or workflow_ref_path[len(prefix):] != workflow_file:
        raise PlanError("PPS_WORKFLOW_FILE does not match GITHUB_WORKFLOW_REF")
    workflow_path = root / workflow_file
    if not workflow_path.is_file() or workflow_path.is_symlink():
        raise PlanError("PPS_WORKFLOW_FILE is missing, not regular, or a symlink")
    if _git(root, "rev-parse", "HEAD") != source_sha:
        raise PlanError("checked-out Git HEAD does not match GITHUB_SHA")
    blob_sha = _git(root, "rev-parse", "HEAD:" + workflow_file)
    if not re.fullmatch(r"[0-9a-f]{40}", blob_sha):
        raise PlanError("workflow blob SHA is invalid")
    return {
        "repository": repository,
        "source_sha": source_sha,
        "workflow_file": workflow_file,
        "workflow_ref": workflow_ref,
        "workflow_sha": source_sha,
        "workflow_blob_sha": blob_sha,
        "run_id": str(env.get("GITHUB_RUN_ID") or ""),
        "run_number": str(env.get("GITHUB_RUN_NUMBER") or ""),
        "run_attempt": str(env.get("GITHUB_RUN_ATTEMPT") or ""),
        "event": str(env.get("GITHUB_EVENT_NAME") or ""),
        "ref": str(env.get("GITHUB_REF") or ""),
    }


def _topological_order(nodes: Iterable[str], graph: dict[str, list[str]], label: str) -> list[str]:
    node_set = set(nodes)
    visiting: set[str] = set()
    visited: set[str] = set()
    result: list[str] = []

    def visit(node: str) -> None:
        if node in visited:
            return
        if node in visiting:
            raise PlanError(f"{label} dependency cycle detected at {node}")
        if node not in node_set:
            raise PlanError(f"Unknown {label}: {node}")
        visiting.add(node)
        for dependency in sorted(graph.get(node, [])):
            if dependency not in node_set:
                raise PlanError(f"Unknown {label} dependency {dependency!r}, required by {node!r}")
            visit(dependency)
        visiting.remove(node)
        visited.add(node)
        result.append(node)

    for node in sorted(node_set):
        visit(node)
    return result


def _validate_catalog(catalog: dict[str, Any]) -> None:
    if catalog.get("schema_version") != 1:
        raise PlanError("Unsupported resource catalog schema_version")
    units = catalog.get("units")
    resources = catalog.get("resources")
    if not isinstance(units, dict) or not isinstance(resources, dict):
        raise PlanError("Catalog must define object maps for units and resources")
    if not units or not resources:
        raise PlanError("Catalog unit/resource maps cannot be empty")
    unit_graph: dict[str, list[str]] = {}
    for unit_id, unit in units.items():
        if not isinstance(unit, dict):
            raise PlanError("Invalid unit definition: " + unit_id)
        dependencies = unit.get("dependencies", [])
        resource_ids = unit.get("resources", [])
        if not isinstance(dependencies, list) or not isinstance(resource_ids, list):
            raise PlanError("Unit dependencies/resources must be arrays: " + unit_id)
        unit_graph[unit_id] = dependencies
        for resource_id in resource_ids:
            if resource_id not in resources:
                raise PlanError(f"Unknown resource {resource_id!r}, required by unit {unit_id!r}")
    _topological_order(units.keys(), unit_graph, "unit dependency")
    resource_graph: dict[str, list[str]] = {}
    for resource_id, resource in resources.items():
        if not isinstance(resource, dict):
            raise PlanError("Invalid resource definition: " + resource_id)
        dependencies = resource.get("dependencies", [])
        if not isinstance(dependencies, list):
            raise PlanError("Resource dependencies must be an array: " + resource_id)
        resource_graph[resource_id] = dependencies
        for candidate in resource.get("producer_candidates", []):
            if candidate not in units:
                raise PlanError(f"Unknown producer candidate {candidate!r} for resource {resource_id!r}")
        producer = resource.get("producer")
        if producer and producer not in units:
            raise PlanError(f"Unknown producer {producer!r} for resource {resource_id!r}")
    _topological_order(resources.keys(), resource_graph, "resource dependency")
    for alias, targets in catalog.get("selector_aliases", {}).items():
        if not isinstance(targets, list) or not targets:
            raise PlanError("Selector aliases must map to a non-empty list: " + alias)
        unknown = sorted(set(targets) - set(units))
        if unknown:
            raise PlanError("Selector alias has unknown units: " + alias + " -> " + ", ".join(unknown))
    unknown_full = sorted(set(catalog.get("full_suite_units", [])) - set(units))
    if unknown_full:
        raise PlanError("Full suite references unknown units: " + ", ".join(unknown_full))


def _normalise_paths(paths: Iterable[str]) -> list[str]:
    normalized = set()
    for raw in paths:
        path = str(raw or "").strip().replace("\\", "/")
        while path.startswith("./"):
            path = path[2:]
        if path:
            normalized.add(path)
    return sorted(normalized)


def _workflow_files_changed(paths: list[str]) -> bool:
    return any(path.startswith(".github/workflows/") or path.startswith(".github/actions/") for path in paths)


def _expand_physical_units(catalog: dict[str, Any], physical_units: list[str]) -> set[str]:
    units = catalog["units"]
    aliases = catalog.get("selector_aliases", {})
    selected: set[str] = set()
    unknown: list[str] = []
    for raw in physical_units:
        name = str(raw).strip()
        if name in aliases:
            selected.update(aliases[name])
        elif name in units:
            selected.add(name)
        else:
            unknown.append(name)
    if unknown:
        raise PlanError("Unknown selected unit(s): " + ", ".join(sorted(unknown)))
    return selected


def _logical_selection(
    catalog: dict[str, Any], physical_units: list[str], mode: str, paths: list[str], is_main: bool
) -> set[str]:
    if mode not in {"impact", "full"}:
        raise PlanError("mode must be impact or full")
    selected = _expand_physical_units(catalog, physical_units)
    if mode == "full":
        selected.update(catalog.get("full_suite_units", []))
    elif paths:
        docs_only = all(
            (path.startswith("docs/") and not path.startswith("docs/knowledge-graph/"))
            or path.startswith("plans/")
            or path == "README.md"
            for path in paths
        )
        unit_tests_only = all(path.startswith("tests/unit/") for path in paths)
        sql_only = all(path.startswith("supabase/") for path in paths)
        security_scripts_only = all(path.startswith(".github/scripts/") for path in paths)
        if docs_only:
            selected.discard("kge-core")
            selected.discard("graph-explorer")
        if unit_tests_only:
            selected.discard("app-quality")
            selected.add("app-unit-tests")
        if sql_only:
            selected.discard("security-static")
            selected.add("database-contracts")
        elif security_scripts_only:
            selected.discard("database-contracts")
            selected.add("security-static")
        if _workflow_files_changed(paths):
            selected.add("workflow-lint")
    if mode == "full" and is_main:
        selected.add("candidate-validation")
    return selected


def _dependency_closure(units: dict[str, Any], selected: set[str]) -> set[str]:
    closure: set[str] = set()
    visiting: set[str] = set()

    def visit(unit_id: str) -> None:
        if unit_id not in units:
            raise PlanError("Unknown logical unit dependency: " + unit_id)
        if unit_id in visiting:
            raise PlanError("Logical unit dependency cycle detected at " + unit_id)
        if unit_id in closure:
            return
        visiting.add(unit_id)
        for dependency in sorted(units[unit_id].get("dependencies", [])):
            visit(dependency)
        visiting.remove(unit_id)
        closure.add(unit_id)

    for unit_id in sorted(selected):
        visit(unit_id)
    return closure


def _resource_closure(resources: dict[str, Any], required: set[str]) -> set[str]:
    closure: set[str] = set()
    visiting: set[str] = set()

    def visit(resource_id: str) -> None:
        if resource_id not in resources:
            raise PlanError("Unknown resource dependency: " + resource_id)
        if resource_id in visiting:
            raise PlanError("Resource dependency cycle detected at " + resource_id)
        if resource_id in closure:
            return
        visiting.add(resource_id)
        for dependency in sorted(resources[resource_id].get("dependencies", [])):
            visit(dependency)
        visiting.remove(resource_id)
        closure.add(resource_id)

    for resource_id in sorted(required):
        visit(resource_id)
    return closure


def _producer_assignments(resources: dict[str, Any], required_units: set[str]) -> dict[str, dict[str, Any]]:
    assignments: dict[str, dict[str, Any]] = {}
    for resource_id, definition in sorted(resources.items()):
        candidates = definition.get("producer_candidates", [])
        if candidates:
            selected_candidates = sorted(set(candidates) & required_units)
            if not selected_candidates:
                continue
            producer = "kge-core" if "kge-core" in selected_candidates else selected_candidates[0]
            consumers = sorted(set(definition.get("consumers", [])) & required_units)
            assignments[resource_id] = {
                "resource_id": resource_id,
                "producer_unit": producer,
                "producer_job": resources[resource_id].get("producer_job_by_unit", {}).get(
                    producer, producer
                ),
                "consumers": consumers,
                "single_generation_required": True,
                "policy": definition.get("producer_policy"),
            }
            continue
        producer = definition.get("producer")
        if producer and producer in required_units:
            consumers = sorted(set(definition.get("consumers", [])) & required_units)
            producer_job = definition.get("producer_job") or producer
            assignments[resource_id] = {
                "resource_id": resource_id,
                "producer_unit": producer,
                "producer_job": producer_job,
                "consumers": consumers,
                "single_generation_required": True,
            }
    return assignments


def _validate_internal_compatibility(resources: dict[str, Any], required_resources: set[str]) -> list[dict[str, str]]:
    issues: list[dict[str, str]] = []
    if {"node-playwright", "python-playwright", "chromium-node"}.issubset(required_resources):
        node_pw = resources["node-playwright"].get("version", {}).get("exact")
        python_pw = resources["python-playwright"].get("version", {}).get("exact")
        browser = resources["chromium-node"].get("version", {})
        expected_python_revision = resources["python-playwright"].get("compatibility", {}).get("chromium_revision")
        expected_python_browser = resources["python-playwright"].get("compatibility", {}).get("chromium_version")
        if node_pw != python_pw:
            issues.append({"code": "playwright_driver_version_mismatch", "node": str(node_pw), "python": str(python_pw)})
        if str(browser.get("playwright_revision")) != str(expected_python_revision):
            issues.append({"code": "playwright_chromium_revision_mismatch", "expected": str(expected_python_revision), "actual": str(browser.get("playwright_revision"))})
        if str(browser.get("chromium")) != str(expected_python_browser):
            issues.append({"code": "playwright_chromium_version_mismatch", "expected": str(expected_python_browser), "actual": str(browser.get("chromium"))})
    return issues


def _major(value: Any) -> str | None:
    match = re.search(r"(\d+)", str(value or ""))
    return match.group(1) if match else None


def _validate_observed_environment(
    resources: dict[str, Any], required_resources: set[str], observed: dict[str, Any] | None, strict: bool
) -> list[dict[str, str]]:
    if observed is None:
        return []
    issues: list[dict[str, str]] = []
    for resource_id in sorted(required_resources):
        for field, expected in resources[resource_id].get("compatibility", {}).items():
            actual = observed.get(field)
            if actual is None:
                if strict:
                    issues.append({"code": "compatibility_field_missing", "resource": resource_id, "field": field})
                continue
            if isinstance(expected, list):
                compatible = actual in expected
            elif field == "node_major":
                compatible = _major(actual) == str(expected)
            elif field == "python_minor":
                compatible = ".".join(str(actual).split(".")[:2]) == str(expected)
            elif field == "repository":
                compatible = str(actual) == str(expected)
            else:
                compatible = str(actual) == str(expected)
            if not compatible:
                issues.append({
                    "code": "incompatible_version",
                    "resource": resource_id,
                    "field": field,
                    "expected": json.dumps(expected, sort_keys=True) if isinstance(expected, list) else str(expected),
                    "observed": str(actual),
                })
    return issues


def _validate_artifact_claims(
    claims: list[dict[str, Any]], required_resources: set[str], assignments: dict[str, dict[str, Any]], identity: dict[str, Any]
) -> None:
    seen: set[str] = set()
    for claim in claims:
        resource_id = str(claim.get("resource_id") or "")
        if resource_id not in required_resources:
            raise PlanError("Artifact claim is for a resource not required by this plan: " + resource_id)
        if resource_id in seen:
            raise PlanError("Duplicate artifact claim for resource: " + resource_id)
        seen.add(resource_id)
        assignment = assignments.get(resource_id)
        if not assignment:
            raise PlanError("Artifact resource has no selected producer: " + resource_id)
        expected = {
            "source_sha": identity["source_sha"],
            "run_id": str(identity["run_id"]),
            "run_attempt": str(identity["run_attempt"]),
            "producer_job": assignment["producer_job"],
        }
        for field, value in expected.items():
            if str(claim.get(field, "")) != str(value):
                raise PlanError(f"Artifact {resource_id} has invalid {field}: expected {value}, got {claim.get(field)}")
        digest = str(claim.get("digest") or "")
        if not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
            raise PlanError("Artifact " + resource_id + " has a missing or invalid SHA-256 digest")
        for field in ("artifact_id", "producer_job_id"):
            try:
                parsed = int(claim.get(field))
            except (TypeError, ValueError):
                raise PlanError(f"Artifact {resource_id} has invalid {field}") from None
            if parsed <= 0:
                raise PlanError(f"Artifact {resource_id} has invalid {field}")
        if not str(claim.get("artifact_name") or "").strip():
            raise PlanError("Artifact " + resource_id + " has no artifact_name")


def resolve_plan(catalog: dict[str, Any], request: dict[str, Any]) -> dict[str, Any]:
    _validate_catalog(catalog)
    if request.get("repository") != catalog.get("repository"):
        raise PlanError("Resource catalog repository does not match requested repository")
    mode = request.get("mode")
    paths = _normalise_paths(request.get("changed_paths", []))
    physical_selection = sorted(set(request.get("selected_units", [])))
    is_main = bool(request.get("is_main"))
    selected = _logical_selection(catalog, physical_selection, mode, paths, is_main)
    selected_domain_units = set(selected)
    units = catalog["units"]
    resources = catalog["resources"]
    for unit_id, definition in units.items():
        if definition.get("always_required"):
            selected.add(unit_id)
    required_units = _dependency_closure(units, selected)

    required_direct_resources: dict[str, list[str]] = {}
    required_resource_ids: set[str] = set()
    for unit_id in sorted(required_units):
        direct = sorted(set(units[unit_id].get("resources", [])))
        required_direct_resources[unit_id] = direct
        required_resource_ids.update(direct)
    required_resources = _resource_closure(resources, required_resource_ids)

    unit_graph = {unit_id: list(units[unit_id].get("dependencies", [])) for unit_id in required_units}
    resource_graph = {resource_id: list(resources[resource_id].get("dependencies", [])) for resource_id in required_resources}
    unit_order = _topological_order(required_units, unit_graph, "unit dependency")
    resource_order = _topological_order(required_resources, resource_graph, "resource dependency")

    identity = dict(request.get("identity") or {})
    for key in ("repository", "source_sha", "workflow_file", "workflow_ref", "workflow_sha", "workflow_blob_sha", "run_id", "run_number", "run_attempt", "event", "ref"):
        if identity.get(key) in (None, ""):
            raise PlanError("Missing plan identity field: " + key)
    if identity["repository"] != catalog["repository"]:
        raise PlanError("Plan identity repository does not match resource catalog")
    for key in ("source_sha", "workflow_sha", "workflow_blob_sha"):
        if not re.fullmatch(r"[0-9a-f]{40}", str(identity[key])):
            raise PlanError("Invalid " + key + " in plan identity")
    if mode == "full" and identity["ref"] != "refs/heads/main" and "candidate-validation" in required_units:
        raise PlanError("candidate-validation is restricted to full audits on main")
    if "candidate-validation" in required_units and mode != "full":
        raise PlanError("candidate-validation cannot be selected in impact mode")

    assignments = _producer_assignments(resources, required_units)
    producer_errors = _validate_internal_compatibility(resources, required_resources)
    if producer_errors:
        raise PlanError("Incompatible declared resource versions: " + json.dumps(producer_errors, sort_keys=True))

    observed = request.get("observed_environment")
    observed_issues = _validate_observed_environment(
        resources, required_resources, observed, bool(request.get("strict_environment"))
    )
    if observed_issues:
        raise PlanError("Observed environment is incompatible or incomplete: " + json.dumps(observed_issues, sort_keys=True))

    artifact_claims = request.get("artifact_claims") or []
    _validate_artifact_claims(artifact_claims, required_resources, assignments, identity)
    if request.get("require_artifact_claims"):
        required_artifact_ids = {
            resource_id for resource_id in required_resources
            if resources[resource_id].get("provenance_required") is True
        }
        claimed = {str(claim.get("resource_id")) for claim in artifact_claims}
        missing = sorted(required_artifact_ids - claimed)
        if missing:
            raise PlanError("Required integrity-bound artifact claim(s) missing: " + ", ".join(missing))

    unit_outcomes = request.get("unit_outcomes") or {}
    resource_outcomes = request.get("resource_outcomes") or {}
    unknown_units = sorted(set(unit_outcomes) - required_units)
    unknown_resources = sorted(set(resource_outcomes) - required_resources)
    if unknown_units:
        raise PlanError("Outcome supplied for unselected unit(s): " + ", ".join(unknown_units))
    if unknown_resources:
        raise PlanError("Outcome supplied for unselected resource(s): " + ", ".join(unknown_resources))
    for name, state in unit_outcomes.items():
        if state not in ALLOWED_OUTCOMES:
            raise PlanError("Invalid logical unit result state for " + name + ": " + str(state))
    for name, state in resource_outcomes.items():
        if state not in ALLOWED_OUTCOMES:
            raise PlanError("Invalid resource preparation result state for " + name + ": " + str(state))

    for resource_id, assignment in assignments.items():
        producer_result = unit_outcomes.get(assignment["producer_unit"], "NOT_RUN")
        resource_result = resource_outcomes.get(resource_id, "NOT_RUN")
        if producer_result == "FAILED" and resource_result == "PASSED":
            raise PlanError("Resource cannot pass when its selected producer failed: " + resource_id)
        if request.get("require_prepared_resources") and resource_result != "PASSED":
            raise PlanError("Required resource is not verified as prepared: " + resource_id)
    if request.get("require_prepared_resources"):
        missing = sorted(name for name in required_resources if resource_outcomes.get(name) != "PASSED")
        if missing:
            raise PlanError("Required resource(s) are not verified as prepared: " + ", ".join(missing))

    unit_records: dict[str, Any] = {}
    for unit_id in sorted(units):
        required = unit_id in required_units
        outcome = unit_outcomes.get(unit_id, "NOT_RUN") if required else "NOT_REQUIRED"
        if required and outcome not in ALLOWED_OUTCOMES:
            raise PlanError("Invalid result state for unit " + unit_id)
        if required and outcome == "PASSED":
            missing_resources = [r for r in required_direct_resources.get(unit_id, []) if resource_outcomes.get(r) != "PASSED"]
            failed_dependencies = [d for d in units[unit_id].get("dependencies", []) if unit_outcomes.get(d) != "PASSED"]
            if missing_resources or failed_dependencies:
                raise PlanError("Cannot mark logical unit PASSED before resources/dependencies pass: " + unit_id)
        if not required and unit_id in unit_outcomes:
            raise PlanError("A NOT_REQUIRED unit cannot have a result: " + unit_id)
        unit_records[unit_id] = {
            "selection_state": "REQUIRED" if required else "NOT_REQUIRED",
            "result_state": outcome,
            "dependencies": sorted(units[unit_id].get("dependencies", [])),
            "resources": sorted(units[unit_id].get("resources", [])),
            "physical_job": units[unit_id].get("physical_job"),
            "logical_result_independent": bool(units[unit_id].get("logical_result", False)),
            "current_physical_overfetch": sorted(units[unit_id].get("current_physical_overfetch", [])),
        }

    resource_records: dict[str, Any] = {}
    for resource_id in sorted(resources):
        required = resource_id in required_resources
        preparation = resource_outcomes.get(resource_id, "NOT_RUN") if required else "NOT_REQUIRED"
        if not required and resource_id in resource_outcomes:
            raise PlanError("A NOT_REQUIRED resource cannot have a preparation result: " + resource_id)
        if required and preparation not in ALLOWED_OUTCOMES:
            raise PlanError("Invalid preparation state for resource " + resource_id)
        required_by = sorted(unit_id for unit_id, direct in required_direct_resources.items() if resource_id in direct)
        resource_records[resource_id] = {
            "selection_state": "REQUIRED" if required else "NOT_REQUIRED",
            "preparation_state": preparation,
            "definition": resources[resource_id],
            "producer_assignment": assignments.get(resource_id),
            "required_by": required_by,
        }

    planned_jobs = sorted({str(units[unit_id].get("physical_job")) for unit_id in required_units if units[unit_id].get("physical_job")})
    current_jobs = set()
    for physical_unit in physical_selection:
        if physical_unit == "security-contracts":
            current_jobs.add("security-contracts")
        elif physical_unit == "app-quality":
            current_jobs.add("app-quality")
        elif physical_unit in units and units[physical_unit].get("physical_job"):
            current_jobs.add(str(units[physical_unit]["physical_job"]))
    external_workflows = sorted({
        units[unit_id]["external_workflow"]
        for unit_id in required_units
        if units[unit_id].get("external_workflow")
    })
    current_jobs = sorted(current_jobs)
    current_job_overfetch = sorted(set(current_jobs) - set(planned_jobs))

    overfetch_by_job: dict[str, dict[str, Any]] = {}
    for unit_id in sorted(required_units):
        job = units[unit_id].get("physical_job")
        extras = units[unit_id].get("current_physical_overfetch", [])
        if job and extras:
            group = overfetch_by_job.setdefault(job, {"logical_units": [], "resources": set()})
            group["logical_units"].append(unit_id)
            group["resources"].update(extras)
    known_resource_overfetch = {
        job: {
            "logical_units": sorted(value["logical_units"]),
            "resources": sorted(value["resources"]),
            "status": "KNOWN_GAP_UNTIL_PHYSICAL_SPLIT",
        }
        for job, value in sorted(overfetch_by_job.items())
    }

    producer_gates = []
    for resource_id, assignment in sorted(assignments.items()):
        if not assignment.get("consumers"):
            continue
        gates = [
            {
                "consumer_unit": consumer,
                "consumer_job": units[consumer].get("physical_job"),
                "producer_unit": assignment["producer_unit"],
                "producer_job": assignment["producer_job"],
                "gate_on": "verified-resource-artifact",
                "must_not_wait_for_entire_producer_job_when_step_level_handoff_is_possible": resource_id == "current-kge-snapshot",
            }
            for consumer in assignment["consumers"]
            if consumer != assignment["producer_unit"]
        ]
        if gates:
            producer_gates.append({"resource_id": resource_id, "gates": gates})

    instances = {}
    for resource_id in sorted(required_resources):
        sharing = resources[resource_id].get("sharing", "resource-defined")
        if sharing.startswith("one GitHub-hosted runner") or sharing.startswith("One GitHub-hosted runner"):
            consumers_jobs = sorted({str(units[u].get("physical_job")) for u, direct in required_direct_resources.items() if resource_id in direct and units[u].get("physical_job")})
            instances[resource_id] = {"scope": sharing, "current_physical_job_count": len(consumers_jobs), "physical_jobs": consumers_jobs}
        else:
            instances[resource_id] = {"scope": sharing}

    return {
        "schema_version": 1,
        "catalog_id": catalog["catalog_id"],
        "catalog_sha256": request.get("catalog_sha256"),
        "identity": identity,
        "mode": mode,
        "diagnostic_only": mode != "full" or identity["ref"] != "refs/heads/main",
        "changed_paths": paths,
        "selector_input_units": physical_selection,
        "logical_units": {
            "selected": sorted(selected_domain_units),
            "required_closure": sorted(required_units),
            "topological_order": unit_order,
            "records": unit_records,
        },
        "resources": {
            "required": sorted(required_resources),
            "required_order": resource_order,
            "records": resource_records,
            "instances": instances,
            "producer_assignments": assignments,
            "producer_gates": producer_gates,
        },
        "physical_execution": {
            "planned_jobs": planned_jobs,
            "current_selector_jobs": current_jobs,
            "current_jobs_not_in_logical_plan": current_job_overfetch,
            "external_workflows": external_workflows,
            "known_resource_overfetch": known_resource_overfetch,
            "job_structure_changed": False,
        },
        "grouping_candidates": catalog.get("grouping_candidates", []),
        "compatibility": {
            "declared_resource_contracts": "PASSED" if not producer_errors else "FAILED",
            "observed_runtime": "NOT_RUN" if observed is None else "PASSED",
            "observed_environment_supplied": observed is not None,
        },
        "validation": {
            "state": "PASSED",
            "blockers": [],
            "meaning": "The plan and declared resource contracts are valid. This does not mean resources have been prepared or units have passed.",
        },
        "result_note": "Selected units start at NOT_RUN. Resources start at NOT_RUN when required. No plan state constitutes an audit approval.",
    }


def _read_json(path: str | None) -> Any:
    if not path:
        return None
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--selection-file", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--observed-environment")
    parser.add_argument("--artifact-claims")
    parser.add_argument("--unit-outcomes")
    parser.add_argument("--resource-outcomes")
    parser.add_argument("--require-prepared-resources", action="store_true")
    parser.add_argument("--require-artifact-claims", action="store_true")
    parser.add_argument("--strict-environment", action="store_true")
    args = parser.parse_args()
    root = Path.cwd()
    manifest_path = (root / args.manifest).resolve()
    try:
        catalog_bytes = manifest_path.read_bytes()
        catalog = json.loads(catalog_bytes.decode("utf-8"))
        selection = _read_json(args.selection_file)
        if not isinstance(selection, dict):
            raise PlanError("Selection file must contain a JSON object")
        suite = str(selection.get("suite") or "impact")
        mode = "full" if suite == "full" else "impact"
        env = dict(os.environ)
        identity = resolve_workflow_identity(root, env)
        if not identity["run_id"] or not identity["run_number"] or not identity["run_attempt"] or not identity["ref"] or not identity["event"]:
            raise PlanError("GitHub run_id, run_number, run_attempt, ref and event are required")
        request = {
            "repository": identity["repository"],
            "identity": identity,
            "mode": mode,
            "selected_units": selection.get("selected_units", []),
            "changed_paths": selection.get("changed_paths", []),
            "is_main": identity["ref"] == "refs/heads/main",
            "observed_environment": _read_json(args.observed_environment),
            "artifact_claims": _read_json(args.artifact_claims) or [],
            "unit_outcomes": _read_json(args.unit_outcomes) or {},
            "resource_outcomes": _read_json(args.resource_outcomes) or {},
            "require_prepared_resources": args.require_prepared_resources,
            "require_artifact_claims": args.require_artifact_claims,
            "strict_environment": args.strict_environment,
            "catalog_sha256": hashlib.sha256(catalog_bytes).hexdigest(),
        }
        plan = resolve_plan(catalog, request)
        output = Path(args.output)
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(plan, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(json.dumps({
            "validation": plan["validation"]["state"],
            "output": str(output),
            "mode": mode,
            "logical_units": plan["logical_units"]["selected"],
            "required_resources": plan["resources"]["required_order"],
            "planned_jobs": plan["physical_execution"]["planned_jobs"],
            "current_jobs_not_in_logical_plan": plan["physical_execution"]["current_jobs_not_in_logical_plan"],
        }, indent=2))
        return 0
    except (PlanError, OSError, json.JSONDecodeError, TypeError) as error:
        print("RESOURCE_PLAN_BLOCKED: " + str(error), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())