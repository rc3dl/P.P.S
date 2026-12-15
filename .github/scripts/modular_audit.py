#!/usr/bin/env python3
"""Shared, fail-closed contracts for modular P.P.S audit job and artifact provenance."""
from __future__ import annotations

import hashlib
import os
import re
import subprocess
from datetime import datetime, timezone
from typing import Any

REQUIRED_UNITS = (
    "security-static",
    "database-contracts",
    "skills-integrity",
    "app-quality",
    "skills-probes",
    "kge-core",
    "graph-explorer",
)
# The workflow has two physical producers. Keep the historical suite name as
# a diagnostic selector only; never pretend it is a GitHub Actions job.
DIAGNOSTIC_ALIASES = {
    "security-contracts": frozenset({"security-static", "database-contracts"}),
}
SUPPORTING_JOBS = ("app-build",)
ALL_UNITS = REQUIRED_UNITS + SUPPORTING_JOBS + ("candidate-validation",)
ARTIFACT_PREFIX = "pps-evidence-"
SHA_RE = re.compile(r"^[0-9a-f]{40}$")
HEX256_RE = re.compile(r"^[0-9a-f]{64}$")


def evidence_artifact_name(job_name: str, run_number: int, attempt: int) -> str:
    if job_name not in ALL_UNITS:
        raise ValueError("Unknown modular audit job: " + str(job_name))
    if type(run_number) is not int or run_number < 1 or type(attempt) is not int or attempt < 1:
        raise ValueError("run_number and attempt must be positive integers")
    return f"{ARTIFACT_PREFIX}{job_name}-{run_number}-attempt-{attempt}"


def role_artifact_name(role: str, run_number: int, attempt: int) -> str:
    if role not in ("skills-bundle", "app-dist"):
        raise ValueError("Unsupported modular artifact role: " + str(role))
    if type(run_number) is not int or run_number < 1 or type(attempt) is not int or attempt < 1:
        raise ValueError("run_number and attempt must be positive integers")
    return f"pps-{role}-{run_number}-attempt-{attempt}"


def kge_artifact_name(run_id: int, attempt: int) -> str:
    if type(run_id) is not int or run_id < 1 or type(attempt) is not int or attempt < 1:
        raise ValueError("run_id and attempt must be positive integers")
    return f"pps-knowledge-graph-{run_id}-{attempt}"


def capture_expected_rejection(operation):
    """Record an expected verifier rejection, including SystemExit-based fail-closed errors."""
    try:
        operation()
    except SystemExit as error:
        if error.code is None or error.code == 0:
            raise
        return {"status": "rejected", "reason": str(error.code)}
    except Exception as error:
        return {"status": "rejected", "reason": str(error)}
    raise AssertionError("adversarial operation unexpectedly returned without rejection")


def candidate_artifact_name(run_number: int, attempt: int) -> str:
    if type(run_number) is not int or run_number < 1 or type(attempt) is not int or attempt < 1:
        raise ValueError("run_number and attempt must be positive integers")
    suffix = "" if attempt == 1 else f"-attempt-{attempt}"
    return f"pps-pages-candidate-{run_number}{suffix}"


def aggregate_evidence_artifact_name(run_number: int, attempt: int) -> str:
    if type(run_number) is not int or run_number < 1 or type(attempt) is not int or attempt < 1:
        raise ValueError("run_number and attempt must be positive integers")
    suffix = "" if attempt == 1 else f"-attempt-{attempt}"
    return f"pps-skills-evidence-{run_number}{suffix}"


def review_packet_artifact_name(run_number: int, attempt: int) -> str:
    if type(run_number) is not int or run_number < 1 or type(attempt) is not int or attempt < 1:
        raise ValueError("run_number and attempt must be positive integers")
    suffix = "" if attempt == 1 else f"-attempt-{attempt}"
    return f"pps-gpt6-review-packet-{run_number}{suffix}"


def selected_suite(event: str, requested: str | None) -> str:
    if event == "push":
        suite = "full"
    elif event == "pull_request":
        suite = requested or "impact"
    else:
        suite = requested or "full"
    if suite not in ("full", "impact") + REQUIRED_UNITS + tuple(DIAGNOSTIC_ALIASES):
        raise ValueError("Unsupported audit suite: " + str(suite))
    return suite


def requested_jobs(suite: str, selected_units: list[str] | tuple[str, ...] | set[str] | None = None) -> set[str]:
    if suite == "full":
        return set(REQUIRED_UNITS)
    if suite == "impact":
        selected = set(selected_units or ())
        unknown = selected - set(REQUIRED_UNITS)
        if unknown:
            raise ValueError("Unknown impact audit units: " + ", ".join(sorted(unknown)))
        if "skills-probes" in selected:
            selected.update({"skills-integrity", "app-quality"})
        return selected
    if suite in DIAGNOSTIC_ALIASES:
        return set(DIAGNOSTIC_ALIASES[suite])
    if suite == "skills-probes":
        return {"skills-integrity", "app-quality", "skills-probes"}
    if suite in REQUIRED_UNITS:
        return {suite}
    raise ValueError("Unsupported audit suite: " + str(suite))


def is_diagnostic_suite(suite: str) -> bool:
    return suite != "full"


def _github_timestamp(value: Any, field: str) -> datetime:
    if not isinstance(value, str) or not value:
        raise ValueError("Missing GitHub timestamp: " + field)
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError("Invalid GitHub timestamp for " + field + ": " + value) from error
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def job_record_executed_in_attempt(record: dict[str, Any]) -> bool:
    """Identify actual execution using the attempt's run_started_at boundary.

    GitHub can repeat a non-selected job in a later attempt response. A copied
    row may have a new API job ID but its started_at/completed_at still predate
    that attempt. Such a row is not a new producer execution.
    """
    attempt_started_at = record.get("attempt_started_at")
    if not attempt_started_at:
        # Direct contract tests may supply already-selected records without API metadata.
        return True
    baseline = _github_timestamp(attempt_started_at, "attempt_started_at")
    observed = []
    for field in ("started_at", "completed_at"):
        value = record.get(field)
        if value:
            observed.append(_github_timestamp(value, field))
    if observed:
        return max(observed) >= baseline
    if record.get("status") in {"queued", "in_progress", "waiting", "pending", "requested"}:
        return True
    raise ValueError(
        "Cannot classify job record without started_at/completed_at for "
        + str(record.get("name")) + " in attempt " + str(record.get("run_attempt"))
        + "; refusing to reuse an earlier result"
    )


def select_latest_job_records(attempt_records: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Pick the newest actually executed job; a newer failure/skip shadows older success."""
    selected: dict[str, dict[str, Any]] = {}
    seen: set[tuple[int, str]] = set()
    for record in attempt_records:
        name = record.get("name")
        attempt = record.get("run_attempt")
        if name not in ALL_UNITS and name != "finalize-review":
            continue
        if type(attempt) is not int or attempt < 1:
            raise ValueError("Job record is missing a valid run_attempt: " + str(name))
        if not job_record_executed_in_attempt(record):
            continue
        key = (attempt, str(name))
        if key in seen:
            raise ValueError("Duplicate executed job record for attempt/job: " + str(key))
        seen.add(key)
        current = selected.get(str(name))
        if current is None or attempt > current["run_attempt"]:
            copy = dict(record)
            copy["execution_state"] = "executed"
            selected[str(name)] = copy
    return selected


def find_artifact_by_id(artifacts: list[dict[str, Any]], artifact_id: Any) -> dict[str, Any] | None:
    matches = [item for item in artifacts if str(item.get("id")) == str(artifact_id)]
    return matches[0] if len(matches) == 1 else None


def verify_artifact_reference(reference: Any, artifacts: list[dict[str, Any]], expected_prefix: str | None = None) -> list[str]:
    errors: list[str] = []
    if not isinstance(reference, dict):
        return ["artifact reference is missing"]
    artifact_id = reference.get("id")
    name = reference.get("name")
    digest = reference.get("digest")
    if artifact_id is None or not isinstance(name, str) or not isinstance(digest, str):
        return ["artifact reference is incomplete"]
    artifact = find_artifact_by_id(artifacts, artifact_id)
    if artifact is None:
        return ["artifact ID is missing or ambiguous in the workflow run"]
    if artifact.get("expired") is True:
        errors.append("artifact is expired")
    if artifact.get("name") != name:
        errors.append("artifact name differs from the referenced name")
    if artifact.get("digest") != digest:
        errors.append("artifact digest differs from GitHub metadata")
    if expected_prefix and not name.startswith(expected_prefix):
        errors.append("artifact name does not match its required role prefix")
    if not isinstance(digest, str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
        errors.append("artifact digest is not a SHA-256 digest")
    return errors


def current_workflow_identity() -> dict[str, str]:
    """Resolve the exact workflow definition from the checked-out workflow run."""
    repository = os.environ.get("GITHUB_REPOSITORY", "").strip()
    commit_sha = os.environ.get("GITHUB_SHA", "").strip()
    workflow_file = os.environ.get("PPS_WORKFLOW_FILE", "").strip().replace("\\", "/")
    workflow_ref = os.environ.get("GITHUB_WORKFLOW_REF", "").strip()
    if not repository or not SHA_RE.fullmatch(commit_sha):
        raise ValueError("Missing or invalid repository/commit identity for workflow provenance")
    if not workflow_file.startswith(".github/workflows/") or any(part in ("", ".", "..") for part in workflow_file.split("/")):
        raise ValueError("PPS_WORKFLOW_FILE is missing or unsafe")
    if not workflow_ref.startswith(repository + "/" + workflow_file + "@"):
        raise ValueError("GITHUB_WORKFLOW_REF does not match repository and PPS_WORKFLOW_FILE")
    checked_out = subprocess.run(
        ["git", "rev-parse", "HEAD"], check=True, capture_output=True, text=True
    ).stdout.strip()
    if checked_out != commit_sha:
        raise ValueError("Checked-out HEAD does not match GITHUB_SHA")
    blob_sha = subprocess.run(
        ["git", "rev-parse", f"{commit_sha}:{workflow_file}"],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    if not SHA_RE.fullmatch(blob_sha):
        raise ValueError("Workflow definition blob SHA is invalid")
    return {
        "workflow_file": workflow_file,
        "workflow_ref": workflow_ref,
        "workflow_sha": commit_sha,
        "workflow_blob_sha": blob_sha,
    }


def verify_provenance(
    provenance: Any,
    *,
    repository: str,
    commit_sha: str,
    run_id: int,
    run_number: int,
    job_id: int,
    job_name: str,
    run_attempt: int,
    suite: str,
    artifact_role: str,
    artifact_name: str,
    workflow_file: str,
    workflow_ref: str,
    workflow_sha: str,
    workflow_blob_sha: str,
) -> list[str]:
    errors: list[str] = []
    if not isinstance(provenance, dict):
        return ["artifact-provenance.json is missing or is not an object"]
    expected = {
        "schema": 2,
        "repository": repository,
        "commit_sha": commit_sha,
        "run_id": run_id,
        "run_number": run_number,
        "run_attempt": run_attempt,
        "job_id": job_id,
        "job_name": job_name,
        "suite": suite,
        "artifact_role": artifact_role,
        "artifact_name": artifact_name,
        "workflow_file": workflow_file,
        "workflow_ref": workflow_ref,
        "workflow_sha": workflow_sha,
        "workflow_blob_sha": workflow_blob_sha,
    }
    for key, value in expected.items():
        if provenance.get(key) != value:
            errors.append("artifact provenance mismatch: " + key)
    if not isinstance(workflow_file, str) or not workflow_file.startswith(".github/workflows/") or any(part in ("", ".", "..") for part in workflow_file.split("/")):
        errors.append("artifact provenance workflow_file is invalid")
    if not isinstance(workflow_ref, str) or not workflow_ref.startswith(repository + "/" + str(workflow_file) + "@"):
        errors.append("artifact provenance workflow_ref does not bind repository and workflow_file")
    if workflow_sha != commit_sha or not SHA_RE.fullmatch(str(workflow_sha)):
        errors.append("artifact provenance workflow_sha does not bind the audited commit")
    if not isinstance(workflow_blob_sha, str) or not SHA_RE.fullmatch(workflow_blob_sha):
        errors.append("artifact provenance workflow_blob_sha is invalid")
    generated_at = provenance.get("generated_at")
    if not isinstance(generated_at, str) or "T" not in generated_at:
        errors.append("artifact provenance generated_at is missing or malformed")
    files = provenance.get("files")
    if not isinstance(files, list):
        errors.append("artifact provenance files inventory is missing")
    else:
        seen = set()
        for entry in files:
            if not isinstance(entry, dict):
                errors.append("artifact provenance contains a malformed file entry")
                continue
            path = entry.get("path")
            digest = entry.get("sha256")
            size = entry.get("bytes")
            if not isinstance(path, str) or not path or path.startswith("/") or "\\" in path or any(p in ("", ".", "..") for p in path.split("/")):
                errors.append("artifact provenance contains an unsafe file path")
                continue
            if path in seen:
                errors.append("artifact provenance contains a duplicate file path: " + path)
            seen.add(path)
            if not isinstance(digest, str) or not HEX256_RE.fullmatch(digest):
                errors.append("artifact provenance contains an invalid SHA-256: " + path)
            if type(size) is not int or size < 0:
                errors.append("artifact provenance contains an invalid file size: " + path)
    return errors

def validate_modular_index(
    index: Any,
    *,
    run: dict[str, Any],
    artifacts: list[dict[str, Any]],
    attempt_job_records: list[dict[str, Any]] | None = None,
) -> list[str]:
    errors: list[str] = []
    if not isinstance(index, dict) or index.get("schema") != 2:
        return ["modular evidence index schema 2 is required"]
    identity = index.get("identity")
    if not isinstance(identity, dict):
        return ["modular evidence index identity is missing"]
    expected_identity = {
        "repository": run.get("repository", {}).get("full_name"),
        "commit_sha": run.get("head_sha"),
        "run_id": run.get("id"),
        "run_number": run.get("run_number"),
        "latest_run_attempt": run.get("run_attempt"),
    }
    for key, value in expected_identity.items():
        if identity.get(key) != value:
            errors.append("modular evidence index identity mismatch: " + key)

    workflow_identity = {
        "workflow_file": identity.get("workflow_file"),
        "workflow_ref": identity.get("workflow_ref"),
        "workflow_sha": identity.get("workflow_sha"),
        "workflow_blob_sha": identity.get("workflow_blob_sha"),
    }
    if workflow_identity["workflow_file"] != run.get("path"):
        errors.append("modular evidence workflow_file does not match the GitHub run")
    workflow_ref = workflow_identity["workflow_ref"]
    if not isinstance(workflow_ref, str) or not workflow_ref.startswith(
        str(identity.get("repository")) + "/" + str(run.get("path")) + "@"
    ):
        errors.append("modular evidence workflow_ref does not bind the GitHub run workflow")
    if workflow_identity["workflow_sha"] != run.get("head_sha"):
        errors.append("modular evidence workflow_sha does not match the GitHub run SHA")
    if not isinstance(workflow_identity["workflow_blob_sha"], str) or not SHA_RE.fullmatch(
        workflow_identity["workflow_blob_sha"] or ""
    ):
        errors.append("modular evidence workflow_blob_sha is invalid")
    suite = identity.get("suite")
    if suite != "full":
        errors.append("diagnostic suite cannot satisfy the approval gate")
    if identity.get("diagnostic_only") is not False:
        errors.append("diagnostic_only must be false for an approval-eligible audit")
    if identity.get("event") not in ("push", "workflow_dispatch"):
        errors.append("audit event is not eligible for candidate approval")
    if identity.get("ref") != "refs/heads/main" or run.get("head_branch") != "main":
        errors.append("audit must target refs/heads/main")
    if run.get("event") == "workflow_dispatch" and identity.get("suite") != "full":
        errors.append("workflow_dispatch must request the full suite")
    if run.get("event") == "pull_request":
        errors.append("pull_request evidence cannot authorize Deploy")

    jobs = index.get("jobs")
    if not isinstance(jobs, dict):
        return errors + ["modular evidence job map is missing"]

    selected_api_jobs = None
    if attempt_job_records is not None:
        try:
            selected_api_jobs = select_latest_job_records(attempt_job_records)
        except Exception as exc:
            errors.append("unable to resolve latest job attempts: " + str(exc))
            selected_api_jobs = {}

    for name in REQUIRED_UNITS + SUPPORTING_JOBS + ("candidate-validation",):
        unit = jobs.get(name)
        if not isinstance(unit, dict):
            errors.append("required modular job is missing: " + name)
            continue
        if unit.get("job_name") != name:
            errors.append("logical job name mismatch: " + name)
        if unit.get("conclusion") != "success" or unit.get("status") != "completed":
            errors.append("required job did not succeed: " + name)
        attempt = unit.get("run_attempt")
        job_id = unit.get("job_id")
        if type(attempt) is not int or attempt < 1 or type(job_id) is not int or job_id < 1:
            errors.append("job ID or producer attempt is invalid: " + name)
        if type(attempt) is int and attempt > (run.get("run_attempt") or 0):
            errors.append("job producer attempt is newer than the workflow run: " + name)
        if selected_api_jobs is not None:
            actual = selected_api_jobs.get(name)
            if actual is None:
                errors.append("GitHub API has no selected attempt for job: " + name)
            else:
                if actual.get("id") != job_id:
                    errors.append("job ID differs from GitHub attempt history: " + name)
                if actual.get("run_attempt") != attempt:
                    errors.append("producer attempt differs from GitHub attempt history: " + name)
                if actual.get("conclusion") != unit.get("conclusion"):
                    errors.append("job conclusion differs from GitHub attempt history: " + name)
        reference = unit.get("evidence_artifact")
        errors.extend([name + ": " + message for message in verify_artifact_reference(
            reference, artifacts, expected_prefix=f"{ARTIFACT_PREFIX}{name}-"
        )])
        if isinstance(reference, dict):
            expected_name = evidence_artifact_name(name, int(identity["run_number"]), int(attempt))
            if reference.get("name") != expected_name:
                errors.append("evidence artifact attempt name mismatch: " + name)
        role_required = {
            "skills-integrity": ("skills-bundle", role_artifact_name("skills-bundle", int(identity["run_number"]), int(attempt)), "skills-installation-bundle"),
            "app-build": ("app-dist", role_artifact_name("app-dist", int(identity["run_number"]), int(attempt)), "tested-application-build"),
            "kge-core": ("knowledge-graph", kge_artifact_name(int(identity["run_id"]), int(attempt)), "knowledge-graph-snapshot"),
        }
        if name in role_required:
            role, expected_role_name, expected_role_type = role_required[name]
            role_reference = unit.get("role_artifact")
            errors.extend([name + " role artifact: " + message for message in verify_artifact_reference(
                role_reference, artifacts, expected_prefix=expected_role_name
            )])
            if isinstance(role_reference, dict) and role_reference.get("name") != expected_role_name:
                errors.append("role artifact name/attempt mismatch: " + name)
            role_validation = unit.get("role_artifact_validation") or {}
            if role_validation.get("status") != "verified":
                errors.append("role artifact was not independently verified: " + name)
            role_provenance = unit.get("role_provenance")
            if not isinstance(role_provenance, dict):
                errors.append("role artifact provenance is missing: " + name)
            else:
                errors.extend([name + " role artifact: " + message for message in verify_provenance(
                    role_provenance,
                    repository=str(identity.get("repository")),
                    commit_sha=str(identity.get("commit_sha")),
                    run_id=int(identity.get("run_id") or 0),
                    run_number=int(identity.get("run_number") or 0),
                    job_id=int(job_id or 0),
                    job_name=name,
                    run_attempt=int(attempt or 0),
                    suite="full",
                    artifact_role=expected_role_type,
                    artifact_name=expected_role_name,
                    **workflow_identity,
                )])
        provenance = unit.get("provenance")
        if isinstance(provenance, dict):
            errors.extend([name + ": " + message for message in verify_provenance(
                provenance,
                repository=str(identity.get("repository")),
                commit_sha=str(identity.get("commit_sha")),
                run_id=int(identity.get("run_id") or 0),
                run_number=int(identity.get("run_number") or 0),
                job_id=int(job_id or 0),
                job_name=name,
                run_attempt=int(attempt or 0),
                suite="full",
                artifact_role="job-evidence",
                artifact_name=str((reference or {}).get("name") or ""),
                **workflow_identity,
            )])
        else:
            errors.append("artifact provenance is missing for job: " + name)

    candidate = index.get("candidate")
    if not isinstance(candidate, dict) or candidate.get("status") != "verified":
        errors.append("candidate verification is missing or not verified")
    else:
        candidate_unit = jobs.get("candidate-validation") or {}
        if candidate.get("job_id") != candidate_unit.get("job_id") or candidate.get("run_attempt") != candidate_unit.get("run_attempt"):
            errors.append("candidate producer job identity differs from selected candidate-validation job")
        candidate_ref = candidate.get("artifact")
        errors.extend(["candidate: " + message for message in verify_artifact_reference(
            candidate_ref, artifacts, expected_prefix="pps-pages-candidate-"
        )])
        if isinstance(candidate_ref, dict):
            valid_names = {
                candidate_artifact_name(int(identity.get("run_number") or 0), int(candidate_unit.get("run_attempt") or 0))
            }
            if candidate_ref.get("name") not in valid_names:
                errors.append("candidate artifact name does not match the candidate-validation producer attempt")
        if candidate.get("repository") != identity.get("repository"):
            errors.append("candidate repository differs from modular audit identity")
        if candidate.get("commit_sha") != identity.get("commit_sha"):
            errors.append("candidate SHA differs from modular audit identity")
        if candidate.get("run_id") != identity.get("run_id"):
            errors.append("candidate run ID differs from modular audit identity")
        if candidate.get("manifest_sha256") != index.get("candidate_manifest_sha256"):
            errors.append("candidate manifest SHA differs from the modular audit index")
        if candidate.get("artifact", {}).get("digest") != index.get("candidate_artifact_digest"):
            errors.append("candidate artifact digest differs from the modular audit index")

        app_unit = jobs.get("app-build")
        app_role = app_unit.get("role_artifact") if isinstance(app_unit, dict) else None
        source_build = candidate.get("source_app_build")
        if not isinstance(source_build, dict):
            errors.append("candidate source app-build provenance is missing")
        elif not isinstance(app_unit, dict) or not isinstance(app_role, dict):
            errors.append("selected app-build role artifact is missing for candidate source build")
        else:
            expected_source_build = {
                "repository": identity.get("repository"),
                "commit_sha": identity.get("commit_sha"),
                "run_id": identity.get("run_id"),
                "job_id": app_unit.get("job_id"),
                "job_name": "app-build",
                "run_attempt": app_unit.get("run_attempt"),
                "artifact_id": app_role.get("id"),
                "artifact_name": app_role.get("name"),
                "artifact_digest": app_role.get("digest"),
            }
            for key, expected_value in expected_source_build.items():
                actual_value = source_build.get(key)
                if type(expected_value) is int:
                    matches = type(actual_value) is int and actual_value == expected_value
                else:
                    matches = actual_value == expected_value
                if not matches:
                    errors.append("candidate source app build producer identity mismatch: " + key)

    if index.get("candidate_eligible") is not True:
        errors.append("modular audit index does not declare candidate eligibility")
    return errors


def candidate_artifact_name(run_number: int, attempt: int) -> str:
    if type(run_number) is not int or run_number < 1 or type(attempt) is not int or attempt < 1:
        raise ValueError("run_number and attempt must be positive integers")
    suffix = "" if attempt == 1 else f"-attempt-{attempt}"
    return f"pps-pages-candidate-{run_number}{suffix}"
