#!/usr/bin/env python3
"""Create and verify a deterministic manifest for one provenance-bound Pages build."""
import argparse
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath

MANIFEST = "pps-artifact-manifest.json"
SHA_RE = re.compile(r"^[0-9a-f]{40}$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")


def require_real_directory(root):
    absolute = Path(root).absolute()
    try:
        resolved = absolute.resolve(strict=True)
    except FileNotFoundError:
        raise SystemExit("BLOCKED: artifact root directory does not exist")
    if resolved != absolute:
        raise SystemExit("BLOCKED: artifact root resolves through a symbolic link")
    current = absolute
    while True:
        try:
            info = current.lstat()
        except FileNotFoundError:
            raise SystemExit("BLOCKED: artifact root path has a missing component")
        if current.is_symlink():
            raise SystemExit("BLOCKED: artifact root path contains a symbolic link: " + str(current))
        if not current.is_dir():
            raise SystemExit("BLOCKED: artifact root path contains a non-directory component: " + str(current))
        if current.parent == current:
            break
        current = current.parent
    return absolute


def digest(path):
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()


def _validate_source_app_build(source):
    if not isinstance(source, dict):
        raise SystemExit("BLOCKED: source app-quality artifact provenance is missing")
    expected = ("repository", "commit_sha", "run_id", "job_id", "job_name", "run_attempt",
                "artifact_id", "artifact_name", "artifact_digest")
    for key in expected:
        if source.get(key) in (None, ""):
            raise SystemExit("BLOCKED: source app build provenance is missing " + key)
    if source.get("job_name") != "app-quality":
        raise SystemExit("BLOCKED: Pages candidate must originate from the app-quality job")
    if not isinstance(source.get("commit_sha"), str) or not SHA_RE.fullmatch(source["commit_sha"]):
        raise SystemExit("BLOCKED: source app build SHA is malformed")
    if not isinstance(source.get("artifact_digest"), str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", source["artifact_digest"]):
        raise SystemExit("BLOCKED: source app artifact digest is malformed")
    for key in ("run_id", "job_id", "run_attempt", "artifact_id"):
        if type(source.get(key)) is not int or source[key] < 1:
            raise SystemExit("BLOCKED: source app build field is invalid: " + key)
    if not source.get("repository"):
        raise SystemExit("BLOCKED: source app build repository is blank")
    return source


def create(root, sha, run_id, run_number, run_attempt, *, producer_job_id=0,
           producer_job_name="legacy-fixture", suite="full", source_app_build=None,
           generated_at=None):
    root = require_real_directory(root)
    if not isinstance(sha, str) or not SHA_RE.fullmatch(sha):
        raise SystemExit("BLOCKED: candidate SHA must be a full 40-character commit ID")
    if not (root / "index.html").is_file():
        raise SystemExit("BLOCKED: dist/index.html is missing")
    if type(producer_job_id) is not int or producer_job_id < 0:
        raise SystemExit("BLOCKED: candidate producer job ID is invalid")
    if not isinstance(producer_job_name, str) or not producer_job_name.strip():
        raise SystemExit("BLOCKED: candidate producer job name is missing")
    if suite not in ("full", "security-contracts", "skills-integrity", "app-quality", "skills-probes", "kge-core", "graph-explorer"):
        raise SystemExit("BLOCKED: unsupported candidate suite")
    source_app = _validate_source_app_build(source_app_build) if source_app_build is not None else None
    if source_app is not None and (source_app["commit_sha"] != sha or source_app["run_id"] != int(run_id)):
        raise SystemExit("BLOCKED: app-quality source belongs to a different SHA or run")
    files = {}
    for file in sorted(root.rglob("*")):
        if file.is_symlink():
            raise SystemExit("BLOCKED: symlinks are not allowed in a Pages candidate: " + str(file))
        if file.is_dir():
            continue
        if not file.is_file():
            raise SystemExit("BLOCKED: non-regular file in Pages candidate: " + str(file))
        rel = file.relative_to(root).as_posix()
        if rel != MANIFEST:
            files[rel] = {"sha256": digest(file), "bytes": file.stat().st_size}
    document = {
        "schema": 2,
        "commit_sha": sha,
        "run_id": int(run_id),
        "run_number": int(run_number),
        "run_attempt": int(run_attempt),
        "producer": {
            "job_id": producer_job_id,
            "job_name": producer_job_name,
            "run_attempt": int(run_attempt),
            "suite": suite,
        },
        "source_app_build": source_app,
        "generated_at": generated_at or datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "files": files,
    }
    target = root / MANIFEST
    target.write_text(json.dumps(document, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf-8")
    print("MANIFEST_SHA256=" + digest(target))
    print("MANIFEST_FILES=" + str(len(files)))
    print("CANDIDATE_PRODUCER_JOB_ID=" + str(producer_job_id))
    print("CANDIDATE_PRODUCER_ATTEMPT=" + str(run_attempt))


def verify(root, sha, run_id, run_attempt, expected_manifest_sha, *,
           producer_job_id=None, producer_job_name=None, suite=None,
           source_app_build=None, require_schema2=False):
    root = require_real_directory(root)
    target = root / MANIFEST
    if not target.is_file():
        raise SystemExit("BLOCKED: candidate manifest is missing")
    actual_manifest_sha = digest(target)
    if actual_manifest_sha != expected_manifest_sha:
        raise SystemExit("BLOCKED: candidate manifest SHA-256 does not match the approved digest")
    try:
        document = json.loads(target.read_text(encoding="utf-8"))
    except Exception as error:
        raise SystemExit("BLOCKED: candidate manifest JSON is invalid: " + str(error))
    schema = document.get("schema")
    if require_schema2 and schema != 2:
        raise SystemExit("BLOCKED: modular candidate requires manifest schema 2")
    if schema not in (1, 2) or document.get("commit_sha") != sha:
        raise SystemExit("BLOCKED: candidate manifest SHA/schema does not match the approved candidate")
    try:
        identity_ok = int(document.get("run_id", -1)) == int(run_id) and int(document.get("run_attempt", -1)) == int(run_attempt)
    except (TypeError, ValueError):
        identity_ok = False
    if not identity_ok:
        raise SystemExit("BLOCKED: candidate manifest run ID/attempt mismatch")
    if schema == 2:
        producer = document.get("producer")
        if not isinstance(producer, dict):
            raise SystemExit("BLOCKED: candidate producer provenance is missing")
        if producer.get("run_attempt") != int(run_attempt):
            raise SystemExit("BLOCKED: candidate producer attempt mismatch")
        if producer_job_id is not None and producer.get("job_id") != int(producer_job_id):
            raise SystemExit("BLOCKED: candidate producer job ID mismatch")
        if producer_job_name is not None and producer.get("job_name") != producer_job_name:
            raise SystemExit("BLOCKED: candidate producer job name mismatch")
        if suite is not None and producer.get("suite") != suite:
            raise SystemExit("BLOCKED: candidate suite mismatch")
        source = document.get("source_app_build")
        if require_schema2:
            _validate_source_app_build(source)
        if source_app_build is not None and source != source_app_build:
            raise SystemExit("BLOCKED: candidate source app-quality artifact provenance mismatch")
        if source and (source.get("commit_sha") != sha or source.get("run_id") != int(run_id)):
            raise SystemExit("BLOCKED: candidate source app build belongs to another SHA/run")
        generated = document.get("generated_at")
        if not isinstance(generated, str) or "T" not in generated:
            raise SystemExit("BLOCKED: candidate manifest generated_at is missing")
    expected = document.get("files")
    if not isinstance(expected, dict) or "index.html" not in expected:
        raise SystemExit("BLOCKED: candidate manifest file inventory is invalid")
    for rel, metadata in expected.items():
        relative = PurePosixPath(rel)
        if (not isinstance(rel, str) or "\\" in rel or "\x00" in rel or re.match(r"^[A-Za-z]:", rel) or relative.is_absolute() or not relative.parts or any(part in ("", ".", "..") for part in relative.parts)):
            raise SystemExit("BLOCKED: unsafe path in candidate manifest: " + str(rel))
        if not isinstance(metadata, dict) or not isinstance(metadata.get("sha256"), str) or not HASH_RE.fullmatch(metadata["sha256"]) or type(metadata.get("bytes")) is not int or metadata["bytes"] < 0:
            raise SystemExit("BLOCKED: malformed file metadata in candidate manifest: " + str(rel))
    actual_paths = set()
    for file in root.rglob("*"):
        if file.is_symlink():
            raise SystemExit("BLOCKED: symlinks are not allowed in downloaded candidate: " + str(file))
        if file.is_dir():
            continue
        if not file.is_file():
            raise SystemExit("BLOCKED: non-regular file in downloaded candidate: " + str(file))
        if file != target:
            actual_paths.add(file.relative_to(root).as_posix())
    if actual_paths != set(expected):
        missing = sorted(set(expected) - actual_paths)
        extra = sorted(actual_paths - set(expected))
        raise SystemExit("BLOCKED: downloaded candidate file set differs from manifest; missing=" + repr(missing) + "; extra=" + repr(extra))
    for rel, metadata in expected.items():
        file = root.joinpath(*PurePosixPath(rel).parts)
        if not file.is_file() or digest(file) != metadata.get("sha256") or file.stat().st_size != metadata.get("bytes"):
            raise SystemExit("BLOCKED: downloaded candidate file failed SHA-256 verification: " + rel)
    print("PASS: downloaded Pages candidate matches the approved manifest (" + str(len(expected)) + " files)")


def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    c = sub.add_parser("create")
    c.add_argument("--root", required=True); c.add_argument("--sha", required=True)
    c.add_argument("--run-id", required=True); c.add_argument("--run-number", required=True); c.add_argument("--run-attempt", required=True)
    c.add_argument("--producer-job-id", required=True, type=int)
    c.add_argument("--producer-job-name", default="candidate-validation")
    c.add_argument("--suite", default="full")
    c.add_argument("--source-app-build", required=True)
    v = sub.add_parser("verify")
    v.add_argument("--root", required=True); v.add_argument("--sha", required=True)
    v.add_argument("--run-id", required=True); v.add_argument("--run-attempt", required=True); v.add_argument("--manifest-sha256", required=True)
    v.add_argument("--producer-job-id", required=True, type=int)
    v.add_argument("--producer-job-name", default="candidate-validation")
    v.add_argument("--suite", default="full")
    v.add_argument("--source-app-build", required=True)
    args = parser.parse_args()
    source = json.loads(args.source_app_build)
    if args.command == "create":
        create(args.root, args.sha, args.run_id, args.run_number, args.run_attempt,
               producer_job_id=args.producer_job_id, producer_job_name=args.producer_job_name,
               suite=args.suite, source_app_build=source)
        return
    verify(args.root, args.sha, args.run_id, args.run_attempt, args.manifest_sha256,
           producer_job_id=args.producer_job_id, producer_job_name=args.producer_job_name,
           suite=args.suite, source_app_build=source, require_schema2=True)


if __name__ == "__main__":
    main()
