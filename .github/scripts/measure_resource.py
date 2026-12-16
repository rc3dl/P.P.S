#!/usr/bin/env python3
"""Measure a CI command and its instrumentation overhead, preserving exact exit status."""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import importlib.metadata
import json
import os
import platform
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

SCHEMA_VERSION = 2


def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def probe(argv: list[str], timeout: int = 10) -> str | None:
    try:
        result = subprocess.run(argv, capture_output=True, text=True, timeout=timeout, check=False)
        output = (result.stdout or result.stderr).strip()
        if result.returncode == 0 and output:
            return output.splitlines()[0][:500]
    except (OSError, subprocess.SubprocessError, IndexError):
        return None
    return None


def sha256_file(path: Path) -> str | None:
    try:
        if not path.is_file() or path.is_symlink():
            return None
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
        return digest.hexdigest()
    except OSError:
        return None


def scan_path(raw_path: str) -> dict[str, Any]:
    """Observe one directory level only; never recursively traverse large caches or node_modules."""
    path = Path(os.path.expandvars(raw_path)).expanduser()
    item: dict[str, Any] = {
        "path": str(path),
        "exists": False,
        "bytes": 0,
        "files": 0,
        "directories": 0,
        "scan_mode": "single_directory_level",
        "scan_error": None,
    }
    try:
        try:
            path_stat = path.lstat()
        except FileNotFoundError:
            return item
        item["exists"] = True
        if path.is_symlink():
            item["scan_error"] = "symlink_not_followed"
            return item
        if path.is_file():
            item["bytes"] = path_stat.st_size
            item["files"] = 1
            item["scan_mode"] = "single_file"
            return item
        if not path.is_dir():
            item["scan_error"] = "not_regular_file_or_directory"
            return item
        # A single scandir avoids the potentially expensive recursive walk over
        # node_modules, browser caches, installed Skills and generated evidence.
        with os.scandir(path) as entries:
            for entry in entries:
                try:
                    if entry.is_symlink():
                        continue
                    if entry.is_file(follow_symlinks=False):
                        item["bytes"] += entry.stat(follow_symlinks=False).st_size
                        item["files"] += 1
                    elif entry.is_dir(follow_symlinks=False):
                        item["directories"] += 1
                except OSError as error:
                    item["scan_error"] = item["scan_error"] or f"{type(error).__name__}: {str(error)[:200]}"
    except OSError as error:
        item["scan_error"] = f"{type(error).__name__}: {str(error)[:200]}"
    return item


def parse_pairs(values: list[str], option: str) -> dict[str, str]:
    parsed: dict[str, str] = {}
    for value in values:
        if "=" not in value:
            raise ValueError(f"{option} requires NAME=VALUE: {value}")
        key, content = value.split("=", 1)
        key = key.strip()
        if not key or key in parsed:
            raise ValueError(f"{option} contains an empty or duplicate key: {key!r}")
        parsed[key] = content.strip()
    return parsed


def workflow_identity(root: Path, env: dict[str, str]) -> dict[str, Any]:
    workflow_file = env.get("SYSTEM_WORKFLOW_FILE", "").strip().replace("\\", "/")
    workflow_ref = env.get("GITHUB_WORKFLOW_REF", "").strip()
    repository = env.get("GITHUB_REPOSITORY", "").strip()
    source_sha = env.get("GITHUB_SHA", "").strip()
    if not workflow_file:
        raise ValueError("SYSTEM_WORKFLOW_FILE is required; workflow identity must not be inferred from the display name")
    if not repository or not source_sha or not workflow_ref:
        raise ValueError("GITHUB_REPOSITORY, GITHUB_SHA and GITHUB_WORKFLOW_REF are required")
    if not re.fullmatch(r"[0-9a-f]{40}", source_sha):
        raise ValueError("GITHUB_SHA must be an exact 40-character commit SHA")
    if not workflow_file.startswith(".github/workflows/") or ".." in Path(workflow_file).parts:
        raise ValueError("SYSTEM_WORKFLOW_FILE must be a safe path under .github/workflows/")
    prefix = repository + "/"
    before_ref = workflow_ref.split("@", 1)[0]
    if not before_ref.startswith(prefix) or before_ref[len(prefix):] != workflow_file:
        raise ValueError("SYSTEM_WORKFLOW_FILE does not match GITHUB_WORKFLOW_REF")
    target = root / workflow_file
    if not target.is_file() or target.is_symlink():
        raise ValueError("SYSTEM_WORKFLOW_FILE is missing, not regular, or a symlink")
    head = probe(["git", "rev-parse", "HEAD"], timeout=10)
    if head != source_sha:
        raise ValueError("checked-out Git HEAD does not match GITHUB_SHA")
    blob = probe(["git", "rev-parse", "HEAD:" + workflow_file], timeout=10)
    if not blob or not re.fullmatch(r"[0-9a-f]{40}", blob):
        raise ValueError("cannot resolve exact workflow blob SHA")
    # The workflow SHA is the exact source commit from which GitHub ran this workflow.
    # The blob SHA identifies the workflow file contents independently of application code.
    return {
        "workflow_file": workflow_file,
        "workflow_ref": workflow_ref,
        "workflow_sha": source_sha,
        "workflow_blob_sha": blob,
    }


def base_context(root: Path, env: dict[str, str], job_name: str) -> tuple[dict[str, Any], bool, int]:
    started = time.monotonic()
    cache_identity = {
        "repository": env.get("GITHUB_REPOSITORY"),
        "source_sha": env.get("GITHUB_SHA"),
        "run_id": env.get("GITHUB_RUN_ID"),
        "run_attempt": env.get("GITHUB_RUN_ATTEMPT"),
        "job_name": job_name,
        "workflow_file": env.get("SYSTEM_WORKFLOW_FILE"),
        "workflow_ref": env.get("GITHUB_WORKFLOW_REF"),
    }
    key = hashlib.sha256(json.dumps(cache_identity, sort_keys=True).encode("utf-8")).hexdigest()
    runner_temp = Path(env.get("RUNNER_TEMP") or tempfile.gettempdir())
    runner_temp.mkdir(parents=True, exist_ok=True)
    safe_job = re.sub(r"[^A-Za-z0-9_.-]", "_", job_name)
    cache_file = runner_temp / f"system-resource-context-{safe_job}-{key[:16]}.json"
    if cache_file.is_file() and not cache_file.is_symlink():
        try:
            cached = json.loads(cache_file.read_text(encoding="utf-8"))
            if cached.get("cache_identity") == cache_identity:
                return cached["context"], True, round((time.monotonic() - started) * 1000)
        except (OSError, json.JSONDecodeError, KeyError, TypeError):
            pass

    identity = workflow_identity(root, env)
    package_json = root / "package.json"
    lock_path = root / "package-lock.json"
    package_sha = sha256_file(package_json)
    lock_tracked = probe(["git", "ls-files", "--error-unmatch", "package-lock.json"]) is not None
    context = {
        "identity": identity,
        "versions": {
            "node": probe(["node", "--version"]),
            "npm": probe(["npm", "--version"]),
            "python": probe([sys.executable, "--version"]),
            "go": probe(["go", "version"]),
            "platform": platform.platform(),
        },
        "runner": {
            "os": env.get("RUNNER_OS") or platform.system(),
            "arch": env.get("RUNNER_ARCH") or platform.machine(),
            "image_os": env.get("ImageOS"),
            "image_version": env.get("ImageVersion"),
        },
        "package_json_sha256": package_sha,
        "package_lock_tracked": lock_tracked,
        "package_lock_initially_present": lock_path.is_file(),
    }
    payload = {"cache_identity": cache_identity, "context": context}
    temporary = cache_file.with_suffix(".tmp")
    temporary.write_text(json.dumps(payload, sort_keys=True), encoding="utf-8")
    temporary.replace(cache_file)
    return context, False, round((time.monotonic() - started) * 1000)


def resource_versions(resource: str, context: dict[str, Any], root: Path) -> dict[str, Any]:
    versions = dict(context["versions"])
    if resource in {"playwright-chromium", "node-playwright-chromium"}:
        try:
            package = json.loads((root / "node_modules/@playwright/test/package.json").read_text(encoding="utf-8"))
            versions["node_playwright"] = package.get("version")
        except (OSError, json.JSONDecodeError, AttributeError):
            versions["node_playwright"] = None
        executable = probe([
            "node", "--input-type=module", "-e",
            "import { chromium } from '@playwright/test'; console.log(chromium.executablePath())",
        ])
        versions["chromium_executable"] = executable
        versions["chromium_version"] = probe([executable, "--version"]) if executable else None
    if resource == "python-playwright":
        try:
            versions["python_playwright"] = importlib.metadata.version("playwright")
        except importlib.metadata.PackageNotFoundError:
            versions["python_playwright"] = None
        executable = probe([
            sys.executable, "-c",
            "from playwright.sync_api import sync_playwright; p=sync_playwright().start(); print(p.chromium.executable_path); p.stop()",
        ])
        versions["python_chromium_executable"] = executable
        versions["python_chromium_version"] = probe([executable, "--version"]) if executable else None
    return versions


def dependency_fingerprint(root: Path, context: dict[str, Any]) -> dict[str, Any]:
    lock_path = root / "package-lock.json"
    return {
        "package_json_sha256": context.get("package_json_sha256"),
        "package_lock_present": lock_path.is_file(),
        "package_lock_sha256": sha256_file(lock_path),
        "package_lock_tracked": bool(context.get("package_lock_tracked")),
        "package_lock_ephemeral": lock_path.is_file() and not bool(context.get("package_lock_tracked")),
        "npm_shrinkwrap_sha256": sha256_file(root / "npm-shrinkwrap.json"),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--resource", required=True)
    parser.add_argument("--operation", required=True)
    parser.add_argument("--job-name", default=os.environ.get("SYSTEM_JOB_NAME") or os.environ.get("GITHUB_JOB") or "unknown")
    parser.add_argument("--observe", action="append", default=[], metavar="NAME=PATH")
    parser.add_argument("--metadata", action="append", default=[], metavar="KEY=VALUE")
    parser.add_argument("--output", help="Override JSONL output (tests only).")
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    command = list(args.command)
    if command and command[0] == "--":
        command = command[1:]
    if not command:
        parser.error("a command must follow --")
    try:
        observations = parse_pairs(args.observe, "--observe")
        metadata = parse_pairs(args.metadata, "--metadata")
    except ValueError as error:
        parser.error(str(error))

    root = Path.cwd()
    env = dict(os.environ)
    measurement_started = time.monotonic()
    started_at = utc_now()

    scan_started = time.monotonic()
    before = {name: scan_path(path) for name, path in observations.items()}
    scan_before_ms = round((time.monotonic() - scan_started) * 1000)

    context, context_cache_hit, context_base_ms = base_context(root, env, args.job_name)

    command_started_at = utc_now()
    command_started = time.monotonic()
    try:
        command_exit_code = subprocess.run(command, check=False).returncode
    except OSError as error:
        print("RESOURCE_COMMAND_ERROR: " + str(error), file=sys.stderr)
        command_exit_code = 127
    command_duration_ms = round((time.monotonic() - command_started) * 1000)
    command_finished_at = utc_now()

    context_started = time.monotonic()
    versions = resource_versions(args.resource, context, root)
    fingerprint = dependency_fingerprint(root, context)
    context_resource_ms = round((time.monotonic() - context_started) * 1000)

    scan_started = time.monotonic()
    after = {name: scan_path(path) for name, path in observations.items()}
    scan_after_ms = round((time.monotonic() - scan_started) * 1000)
    filesystem_scan_duration_ms = scan_before_ms + scan_after_ms
    context_collection_duration_ms = context_base_ms + context_resource_ms

    observed_paths: dict[str, Any] = {}
    observation_errors: list[str] = []
    for name, before_item in before.items():
        after_item = after[name]
        error = after_item["scan_error"] or before_item["scan_error"]
        if error:
            observation_errors.append(name)
        observed_paths[name] = {
            "path": after_item["path"],
            "exists_before": before_item["exists"],
            "exists_after": after_item["exists"],
            "bytes_before": before_item["bytes"],
            "bytes_after": after_item["bytes"],
            "filesystem_delta_bytes": after_item["bytes"] - before_item["bytes"],
            "files_before": before_item["files"],
            "files_after": after_item["files"],
            "directories_after": after_item["directories"],
            "scan_error": error,
        }

    total_measurement_duration_ms = round((time.monotonic() - measurement_started) * 1000)
    instrumentation_overhead_ms = max(0, total_measurement_duration_ms - command_duration_ms)
    audit_mode = env.get("SYSTEM_SUITE") or "unknown"
    identity = context["identity"]
    event: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "event_type": "resource_preparation",
        "resource": args.resource,
        "operation": args.operation,
        "logical_consumer": args.job_name,
        "physical_job": env.get("GITHUB_JOB") or args.job_name,
        "repository": env.get("GITHUB_REPOSITORY"),
        "source_sha": env.get("GITHUB_SHA"),
        "workflow_sha": identity["workflow_sha"],
        "workflow_definition_file": identity["workflow_file"],
        "workflow_ref": identity["workflow_ref"],
        "workflow_definition_blob_sha": identity["workflow_blob_sha"],
        "audit_mode": audit_mode,
        "run_id": env.get("GITHUB_RUN_ID"),
        "run_number": env.get("GITHUB_RUN_NUMBER"),
        "run_attempt": env.get("GITHUB_RUN_ATTEMPT"),
        "workflow_display_name": env.get("GITHUB_WORKFLOW"),
        "event": env.get("GITHUB_EVENT_NAME"),
        "runner_os": context["runner"]["os"],
        "runner_arch": context["runner"]["arch"],
        "runner_image_os": context["runner"]["image_os"],
        "runner_image_version": context["runner"]["image_version"],
        "started_at": started_at,
        "command_started_at": command_started_at,
        "command_finished_at": command_finished_at,
        "finished_at": utc_now(),
        "command_duration_ms": command_duration_ms,
        "filesystem_scan_duration_ms": filesystem_scan_duration_ms,
        "filesystem_scan_before_ms": scan_before_ms,
        "filesystem_scan_after_ms": scan_after_ms,
        "context_collection_duration_ms": context_collection_duration_ms,
        "context_cache_hit": context_cache_hit,
        "instrumentation_overhead_ms": instrumentation_overhead_ms,
        "total_measurement_duration_ms": total_measurement_duration_ms,
        "duration_ms": command_duration_ms,
        "exit_code": command_exit_code,
        "status": "PASSED" if command_exit_code == 0 else "FAILED",
        "observation_status": "PARTIAL" if observation_errors else "COMPLETE",
        "observation_errors": observation_errors,
        "command": command,
        "versions": versions,
        "dependency_fingerprint": fingerprint,
        "observed_paths": observed_paths,
        "metadata": metadata,
        "download_bytes": None,
        "download_bytes_note": "Filesystem deltas are not network-transfer counters; use official Actions artifact size metadata for artifact transfers.",
        "duration_boundary_note": "total_measurement_duration_ms includes before/after filesystem scans, context collection and command; JSONL persistence time is excluded to avoid self-measurement recursion.",
    }

    output = Path(args.output) if args.output else Path("artifacts/job-evidence") / args.job_name / "resource-telemetry.jsonl"
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(event, sort_keys=True) + "\n")
        stream.flush()

    summary_path = env.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as summary:
            summary.write(
                f"| {args.resource} | {args.operation} | {args.job_name} | {command_duration_ms} ms | "
                f"{filesystem_scan_duration_ms} ms | {context_collection_duration_ms} ms | "
                f"{instrumentation_overhead_ms} ms | {event['status']} |\n"
            )
    print(
        "RESOURCE_TELEMETRY "
        f"resource={args.resource} operation={args.operation} job={args.job_name} "
        f"command_ms={command_duration_ms} filesystem_scan_ms={filesystem_scan_duration_ms} "
        f"context_ms={context_collection_duration_ms} overhead_ms={instrumentation_overhead_ms} "
        f"total_ms={total_measurement_duration_ms} status={event['status']} record={output}"
    )
    return command_exit_code


if __name__ == "__main__":
    raise SystemExit(main())