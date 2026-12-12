#!/usr/bin/env python3
"""Verify a Pages ZIP, its exact identity, producer and every file hash."""
import argparse
import hashlib
import os
import re
import stat
import zipfile
from pathlib import Path, PurePosixPath

from artifact_manifest import MANIFEST, verify as verify_manifest

MAX_ENTRIES=30000
MAX_EXPANDED_BYTES=2*1024*1024*1024


def sha256(path):
    value=hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b""):
            value.update(chunk)
    return value.hexdigest()


def safe_members(archive):
    seen=set()
    members=[]
    total=0
    for info in archive.infolist():
        name=info.filename
        rel=PurePosixPath(name)
        if ("\\" in name or "\x00" in name or re.match(r"^[A-Za-z]:",name) or rel.is_absolute() or
            not rel.parts or any(part in ("",".","..") for part in rel.parts)):
            raise SystemExit("BLOCKED: unsafe ZIP entry path: "+name)
        normalized=rel.as_posix().rstrip("/")
        if normalized in seen:
            raise SystemExit("BLOCKED: duplicate ZIP entry: "+name)
        seen.add(normalized)
        mode=(info.external_attr>>16)&0xFFFF
        if stat.S_ISLNK(mode):
            raise SystemExit("BLOCKED: symbolic links are not allowed in candidate ZIP: "+name)
        if info.flag_bits&0x1:
            raise SystemExit("BLOCKED: encrypted ZIP entries are not allowed")
        if info.file_size<0:
            raise SystemExit("BLOCKED: ZIP entry has a negative expanded size")
        total+=info.file_size
        if len(members)>=MAX_ENTRIES or total>MAX_EXPANDED_BYTES:
            raise SystemExit("BLOCKED: ZIP expanded inventory exceeds safety limits")
        members.append(info)
    return members


def _assert_destination(destination):
    destination=Path(os.path.abspath(destination))
    for component in reversed((destination,*destination.parents)):
        try: info=component.lstat()
        except FileNotFoundError: continue
        if stat.S_ISLNK(info.st_mode):
            raise SystemExit("BLOCKED: extraction destination path contains a symbolic link: "+str(component))
        if component!=destination and not stat.S_ISDIR(info.st_mode):
            raise SystemExit("BLOCKED: extraction destination parent is not a directory: "+str(component))
    if destination.exists() or destination.is_symlink():
        info=destination.lstat()
        if stat.S_ISLNK(info.st_mode) or not stat.S_ISDIR(info.st_mode):
            raise SystemExit("BLOCKED: extraction destination must be a real directory, not a symlink or file")
        if any(destination.iterdir()):
            raise SystemExit("BLOCKED: extraction destination must be absent or empty")
    else:
        destination.mkdir(parents=True)
    if destination.resolve(strict=True)!=destination:
        raise SystemExit("BLOCKED: extraction destination resolves through a symbolic link")
    return destination


def verify_archive(archive_path,expected_digest,sha,run_id,run_attempt,manifest_sha,destination,
                   *,producer_job_id=None,producer_job_name=None,suite=None,source_app_build=None,require_schema2=False):
    archive_path=Path(archive_path)
    actual_digest="sha256:"+sha256(archive_path)
    if actual_digest!=expected_digest:
        raise SystemExit("BLOCKED: downloaded candidate ZIP digest differs from the GitHub artifact digest")
    destination=_assert_destination(destination)
    total_written=0
    with zipfile.ZipFile(archive_path) as archive:
        members=safe_members(archive)
        for info in members:
            target=destination.joinpath(*PurePosixPath(info.filename).parts)
            if info.is_dir():
                target.mkdir(parents=True,exist_ok=True)
                continue
            target.parent.mkdir(parents=True,exist_ok=True)
            with archive.open(info) as source,target.open("xb") as output:
                written=0
                while True:
                    chunk=source.read(1024*1024)
                    if not chunk: break
                    written+=len(chunk)
                    total_written+=len(chunk)
                    if written>info.file_size or total_written>MAX_EXPANDED_BYTES:
                        raise SystemExit("BLOCKED: ZIP member expanded beyond its declared size")
                    output.write(chunk)
                if written!=info.file_size:
                    raise SystemExit("BLOCKED: ZIP member size differs from its declared size")
    verify_manifest(
        destination,sha,run_id,run_attempt,manifest_sha,
        producer_job_id=producer_job_id,producer_job_name=producer_job_name,
        suite=suite,source_app_build=source_app_build,require_schema2=require_schema2
    )
    print("PASS: candidate ZIP, SHA, run/attempt, producer job, source app build, manifest and file hashes match")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--archive",required=True)
    parser.add_argument("--artifact-digest",required=True)
    parser.add_argument("--sha",required=True)
    parser.add_argument("--run-id",required=True,type=int)
    parser.add_argument("--run-attempt",required=True,type=int)
    parser.add_argument("--manifest-sha256",required=True)
    parser.add_argument("--destination",required=True)
    parser.add_argument("--producer-job-id",type=int)
    parser.add_argument("--producer-job-name")
    parser.add_argument("--suite")
    parser.add_argument("--source-app-build")
    parser.add_argument("--require-schema2",action="store_true")
    args=parser.parse_args()
    verify_archive(
        args.archive,args.artifact_digest,args.sha,args.run_id,args.run_attempt,
        args.manifest_sha256,args.destination,producer_job_id=args.producer_job_id,
        producer_job_name=args.producer_job_name,suite=args.suite,
        source_app_build=json.loads(args.source_app_build) if args.source_app_build else None,
        require_schema2=args.require_schema2
    )


if __name__ == "__main__":
    import json
    main()
