#!/usr/bin/env python3
"""Verify the exact uploaded Pages ZIP and every file against its embedded manifest."""
import argparse
import hashlib
import json
import os
import re
import stat
import sys
import zipfile
from pathlib import Path, PurePosixPath

from artifact_manifest import MANIFEST, verify as verify_manifest


def sha256(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def safe_members(archive):
    seen = set()
    members = []
    for info in archive.infolist():
        name = info.filename
        rel = PurePosixPath(name)
        if ("\\" in name or "\x00" in name or re.match(r"^[A-Za-z]:", name) or rel.is_absolute() or not rel.parts or any(part in ("", ".", "..") for part in rel.parts)):
            raise SystemExit("BLOCKED: unsafe ZIP entry path: " + name)
        normalized = rel.as_posix().rstrip("/")
        if normalized in seen:
            raise SystemExit("BLOCKED: duplicate ZIP entry: " + name)
        seen.add(normalized)
        mode = (info.external_attr >> 16) & 0xFFFF
        if stat.S_ISLNK(mode):
            raise SystemExit("BLOCKED: symbolic links are not allowed in candidate ZIP: " + name)
        if info.flag_bits & 0x1:
            raise SystemExit("BLOCKED: encrypted ZIP entries are not allowed")
        members.append(info)
    return members


def verify_archive(archive_path, expected_digest, sha, run_id, run_attempt, manifest_sha, destination):
    archive_path = Path(archive_path)
    actual_digest = "sha256:" + sha256(archive_path)
    if actual_digest != expected_digest:
        raise SystemExit("BLOCKED: downloaded candidate ZIP digest differs from the owner-approved digest")
    destination = Path(os.path.abspath(destination))
    # Inspect every existing component with lstat before creating or writing into it.
    for component in reversed((destination, *destination.parents)):
        try:
            component_stat = component.lstat()
        except FileNotFoundError:
            continue
        if stat.S_ISLNK(component_stat.st_mode):
            raise SystemExit("BLOCKED: extraction destination path contains a symbolic link: " + str(component))
        if component != destination and not stat.S_ISDIR(component_stat.st_mode):
            raise SystemExit("BLOCKED: extraction destination parent is not a directory: " + str(component))
    if destination.exists() or destination.is_symlink():
        destination_stat = destination.lstat()
        if stat.S_ISLNK(destination_stat.st_mode) or not stat.S_ISDIR(destination_stat.st_mode):
            raise SystemExit("BLOCKED: extraction destination must be a real directory, not a symlink or file")
        if any(destination.iterdir()):
            raise SystemExit("BLOCKED: extraction destination must be absent or empty")
    else:
        destination.mkdir(parents=True)
    if destination.resolve(strict=True) != destination:
        raise SystemExit("BLOCKED: extraction destination resolves through a symbolic link")
    with zipfile.ZipFile(archive_path) as archive:
        members = safe_members(archive)
        for info in members:
            target = destination.joinpath(*PurePosixPath(info.filename).parts)
            if info.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with archive.open(info) as source, target.open("xb") as output:
                    while True:
                        chunk = source.read(1024 * 1024)
                        if not chunk:
                            break
                        output.write(chunk)
    verify_manifest(destination, sha, run_id, run_attempt, manifest_sha)
    print("PASS: candidate ZIP digest, SHA, audit run, manifest and all extracted files match")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", required=True)
    parser.add_argument("--artifact-digest", required=True)
    parser.add_argument("--sha", required=True)
    parser.add_argument("--run-id", required=True, type=int)
    parser.add_argument("--run-attempt", required=True, type=int)
    parser.add_argument("--manifest-sha256", required=True)
    parser.add_argument("--destination", required=True)
    args = parser.parse_args()
    verify_archive(args.archive, args.artifact_digest, args.sha, args.run_id, args.run_attempt, args.manifest_sha256, args.destination)


if __name__ == "__main__":
    main()
