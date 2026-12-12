#!/usr/bin/env python3
"""Create and verify a deterministic manifest for the exact Pages build."""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path, PurePosixPath

MANIFEST = "pps-artifact-manifest.json"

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
        if current == absolute and not info.st_mode:
            raise SystemExit("BLOCKED: artifact root is invalid")
        if current.is_symlink():
            raise SystemExit("BLOCKED: artifact root path contains a symbolic link: " + str(current))
        if not current.is_dir():
            raise SystemExit("BLOCKED: artifact root path contains a non-directory component: " + str(current))
        if current.parent == current:
            break
        current = current.parent
    return absolute

def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def create(root, sha, run_id, run_number, run_attempt):
    root = require_real_directory(root)
    if not (root / "index.html").is_file():
        raise SystemExit("BLOCKED: dist/index.html is missing")
    files = {}
    for path in sorted(root.rglob("*")):
        if path.is_symlink():
            raise SystemExit("BLOCKED: symlinks are not allowed in a Pages candidate: " + str(path))
        if not path.is_file() or path.relative_to(root).as_posix() == MANIFEST:
            continue
        rel = path.relative_to(root).as_posix()
        files[rel] = {"sha256": digest(path), "bytes": path.stat().st_size}
    document = {
        "schema": 1,
        "commit_sha": sha,
        "run_id": int(run_id),
        "run_number": int(run_number),
        "run_attempt": int(run_attempt),
        "files": files,
    }
    target = root / MANIFEST
    target.write_text(json.dumps(document, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf-8")
    print("MANIFEST_SHA256=" + digest(target))
    print("MANIFEST_FILES=" + str(len(files)))

def verify(root, sha, run_id, run_attempt, expected_manifest_sha):
    root = require_real_directory(root)
    target = root / MANIFEST
    if not target.is_file():
        raise SystemExit("BLOCKED: candidate manifest is missing")
    actual_manifest_sha = digest(target)
    if actual_manifest_sha != expected_manifest_sha:
        raise SystemExit("BLOCKED: candidate manifest SHA-256 does not match the approved digest")
    document = json.loads(target.read_text(encoding="utf-8"))
    if document.get("schema") != 1 or document.get("commit_sha") != sha or int(document.get("run_id", -1)) != int(run_id) or int(document.get("run_attempt", -1)) != int(run_attempt):
        raise SystemExit("BLOCKED: candidate manifest identity does not match the approved SHA and audit run")
    expected = document.get("files")
    if not isinstance(expected, dict) or "index.html" not in expected:
        raise SystemExit("BLOCKED: candidate manifest file inventory is invalid")
    for rel, metadata in expected.items():
        relative = PurePosixPath(rel)
        if (not isinstance(rel, str) or "\\" in rel or "\x00" in rel or re.match(r"^[A-Za-z]:", rel) or relative.is_absolute() or not relative.parts or any(part in ("", ".", "..") for part in relative.parts)):
            raise SystemExit("BLOCKED: unsafe path in candidate manifest: " + str(rel))
        if not isinstance(metadata, dict) or not isinstance(metadata.get("sha256"), str) or len(metadata["sha256"]) != 64 or type(metadata.get("bytes")) is not int:
            raise SystemExit("BLOCKED: malformed file metadata in candidate manifest: " + str(rel))
    actual_paths = set()
    for path in root.rglob("*"):
        if path.is_symlink():
            raise SystemExit("BLOCKED: symlinks are not allowed in downloaded candidate: " + str(path))
        if path.is_file() and path != target:
            actual_paths.add(path.relative_to(root).as_posix())
    if actual_paths != set(expected):
        missing = sorted(set(expected) - actual_paths)
        extra = sorted(actual_paths - set(expected))
        raise SystemExit("BLOCKED: downloaded candidate file set differs from manifest; missing=" + repr(missing) + "; extra=" + repr(extra))
    for rel, metadata in expected.items():
        path = root.joinpath(*PurePosixPath(rel).parts)
        if not path.is_file() or digest(path) != metadata.get("sha256") or path.stat().st_size != metadata.get("bytes"):
            raise SystemExit("BLOCKED: downloaded candidate file failed SHA-256 verification: " + rel)
    print("PASS: downloaded Pages candidate matches the approved manifest (" + str(len(expected)) + " files)")

def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    c = sub.add_parser("create")
    c.add_argument("--root", required=True); c.add_argument("--sha", required=True)
    c.add_argument("--run-id", required=True); c.add_argument("--run-number", required=True); c.add_argument("--run-attempt", required=True)
    v = sub.add_parser("verify")
    v.add_argument("--root", required=True); v.add_argument("--sha", required=True)
    v.add_argument("--run-id", required=True); v.add_argument("--run-attempt", required=True); v.add_argument("--manifest-sha256", required=True)
    args = parser.parse_args()
    if args.command == "create": create(args.root, args.sha, args.run_id, args.run_number, args.run_attempt)
    else: verify(args.root, args.sha, args.run_id, args.run_attempt, args.manifest_sha256)

if __name__ == "__main__":
    main()
