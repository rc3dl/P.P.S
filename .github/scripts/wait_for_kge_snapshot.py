#!/usr/bin/env python3
"""Resolve the exact KGE Core artifact after its producer completes, without blocking Graph Explorer preparation."""
from __future__ import annotations

import argparse
import json
import os
import re
import time
import urllib.request
from typing import Any, Callable

MAX_COMPRESSED_BYTES = 600 * 1024 * 1024


def api_get_json(url: str, token: str) -> dict[str, Any]:
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": "Bearer " + token,
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "engineering-system-kge-snapshot-handoff",
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        payload = json.loads(response.read().decode("utf-8"))
    if not isinstance(payload, dict):
        raise ValueError("GitHub API returned a non-object payload")
    return payload


def select_kge_job(payload: dict[str, Any]) -> dict[str, Any] | None:
    jobs = payload.get("jobs")
    if not isinstance(jobs, list):
        raise ValueError("GitHub workflow jobs response is missing its jobs list")
    matches = [item for item in jobs if isinstance(item, dict) and item.get("name") == "kge-core"]
    if len(matches) > 1:
        raise ValueError("GitHub returned multiple kge-core jobs for the same workflow attempt")
    return matches[0] if matches else None


def select_exact_artifact(
    payload: dict[str, Any], *, expected_name: str, run_id: int
) -> dict[str, Any] | None:
    artifacts = payload.get("artifacts")
    if not isinstance(artifacts, list):
        raise ValueError("GitHub artifacts response is missing its artifacts list")
    matches = [
        item for item in artifacts
        if isinstance(item, dict) and item.get("name") == expected_name
    ]
    if len(matches) > 1:
        raise ValueError("Multiple artifacts share the expected KGE snapshot name")
    if not matches:
        return None
    artifact = matches[0]
    if artifact.get("expired") is True:
        raise ValueError("The KGE Core snapshot artifact is expired")
    workflow_run = artifact.get("workflow_run")
    if not isinstance(workflow_run, dict) or workflow_run.get("id") != run_id:
        raise ValueError("The KGE Core snapshot belongs to a different workflow run")
    artifact_id = artifact.get("id")
    if not isinstance(artifact_id, int) or artifact_id <= 0:
        raise ValueError("The KGE Core snapshot artifact ID is invalid")
    digest = artifact.get("digest")
    if not isinstance(digest, str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
        raise ValueError("The KGE Core snapshot artifact digest is missing or invalid")
    compressed_size = artifact.get("size_in_bytes")
    if isinstance(compressed_size, int) and compressed_size > MAX_COMPRESSED_BYTES:
        raise ValueError("The KGE Core snapshot exceeds the compressed artifact size limit")
    return artifact


def resolve_snapshot_dependency(
    *,
    api_base: str,
    repository: str,
    run_id: int,
    run_attempt: int,
    token: str,
    timeout_seconds: int = 1500,
    poll_interval: int = 5,
    get_json: Callable[[str, str], dict[str, Any]] = api_get_json,
    sleep: Callable[[float], None] = time.sleep,
    monotonic: Callable[[], float] = time.monotonic,
) -> dict[str, Any]:
    if timeout_seconds <= 0 or poll_interval <= 0:
        raise ValueError("timeout_seconds and poll_interval must be positive")
    api_base = api_base.rstrip("/")
    jobs_url = f"{api_base}/repos/{repository}/actions/runs/{run_id}/jobs?per_page=100"
    artifacts_url = f"{api_base}/repos/{repository}/actions/runs/{run_id}/artifacts?per_page=100"
    expected_name = f"engineering-system-knowledge-graph-{run_id}-{run_attempt}"
    deadline = monotonic() + timeout_seconds

    producer: dict[str, Any] | None = None
    while monotonic() < deadline:
        producer = select_kge_job(get_json(jobs_url, token))
        if producer and producer.get("status") == "completed":
            if producer.get("conclusion") != "success":
                return {
                    "reuse": False,
                    "reason": "kge-core concluded " + str(producer.get("conclusion") or "without success"),
                    "producer_job_id": producer.get("id"),
                }
            break
        sleep(min(poll_interval, max(0, deadline - monotonic())))
    else:
        raise TimeoutError("Timed out waiting for the kge-core producer job")

    producer_job_id = producer.get("id")
    if not isinstance(producer_job_id, int) or producer_job_id <= 0:
        raise ValueError("The completed kge-core producer job ID is invalid")

    while monotonic() < deadline:
        artifact = select_exact_artifact(
            get_json(artifacts_url, token),
            expected_name=expected_name,
            run_id=run_id,
        )
        if artifact:
            return {
                "reuse": True,
                "producer_job_id": producer_job_id,
                "producer_attempt": run_attempt,
                "artifact_id": artifact["id"],
                "artifact_name": artifact["name"],
                "artifact_digest": artifact["digest"],
            }
        sleep(min(poll_interval, max(0, deadline - monotonic())))
    raise TimeoutError("kge-core succeeded but its exact snapshot artifact did not become available")


def write_github_outputs(result: dict[str, Any], output_path: str) -> None:
    rows = ["reuse=" + ("true" if result.get("reuse") else "false")]
    for key in ("producer_job_id", "producer_attempt", "artifact_id", "artifact_name", "artifact_digest"):
        if result.get(key) not in (None, ""):
            rows.append(f"{key}={result[key]}")
    reason = str(result.get("reason") or "").replace("\r", " ").replace("\n", " ")
    if reason:
        rows.append("reason=" + reason)
    with open(output_path, "a", encoding="utf-8") as stream:
        stream.write("\n".join(rows) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--timeout-seconds", type=int, default=1500)
    parser.add_argument("--poll-interval", type=int, default=5)
    args = parser.parse_args()

    repository = os.environ["GITHUB_REPOSITORY"]
    run_id = int(os.environ["GITHUB_RUN_ID"])
    run_attempt = int(os.environ["GITHUB_RUN_ATTEMPT"])
    token = os.environ["GITHUB_TOKEN"]
    api_base = os.environ.get("GITHUB_API_URL", "https://api.github.com")
    result = resolve_snapshot_dependency(
        api_base=api_base,
        repository=repository,
        run_id=run_id,
        run_attempt=run_attempt,
        token=token,
        timeout_seconds=args.timeout_seconds,
        poll_interval=args.poll_interval,
    )
    write_github_outputs(result, os.environ["GITHUB_OUTPUT"])
    if result["reuse"]:
        print(
            "KGE_SNAPSHOT_READY "
            + result["artifact_name"]
            + " digest="
            + result["artifact_digest"]
            + " producer_job_id="
            + str(result["producer_job_id"])
        )
    else:
        print("KGE_SNAPSHOT_FALLBACK " + result.get("reason", "producer did not succeed"))


if __name__ == "__main__":
    main()
