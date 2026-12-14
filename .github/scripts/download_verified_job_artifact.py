#!/usr/bin/env python3
"""Download one exact GitHub Actions artifact and verify immutable producer provenance."""
import argparse
import hashlib
import json
import os
import re
import shutil
import stat
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from github_artifact_download import download_artifact_to
from modular_audit import current_workflow_identity, verify_provenance

MAX_FILES=30000
MAX_EXPANDED=2*1024*1024*1024
MAX_COMPRESSED=600*1024*1024


def api_get(url,token):
    request=urllib.request.Request(url,headers={
        "Accept":"application/vnd.github+json",
        "Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":"2022-11-28",
        "User-Agent":"pps-verified-role-artifact",
    })
    with urllib.request.urlopen(request,timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def sha(file):
    digest=hashlib.sha256()
    with Path(file).open("rb") as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b""):
            digest.update(chunk)
    return digest.hexdigest()


def safe_path(name):
    if not isinstance(name,str) or not name or "\\" in name or "\x00" in name:
        raise ValueError("unsafe artifact ZIP path")
    # PurePosixPath accepts Windows drive prefixes as ordinary path components;
    # reject them explicitly so an archive cannot smuggle an absolute Windows path.
    if re.match(r"^[A-Za-z]:",name):
        raise ValueError("Windows drive-qualified artifact ZIP path rejected")
    relative=PurePosixPath(name)
    if relative.is_absolute() or any(part in ("",".","..") for part in relative.parts):
        raise ValueError("artifact ZIP path traversal")
    return relative


def extract(archive,destination):
    destination=Path(destination)
    destination.mkdir(parents=True,exist_ok=False)
    total=0
    seen=set()
    with zipfile.ZipFile(archive) as bundle:
        members=bundle.infolist()
        if len(members)>MAX_FILES:
            raise ValueError("artifact exceeds file count limit")
        for info in members:
            relative=safe_path(info.filename)
            normalized=relative.as_posix().rstrip("/")
            if normalized in seen:
                raise ValueError("duplicate ZIP member: "+normalized)
            seen.add(normalized)
            mode=(info.external_attr>>16)&0xFFFF
            if stat.S_ISLNK(mode) or info.flag_bits&1:
                raise ValueError("symlink/encrypted ZIP member rejected")
            if info.file_size<0:
                raise ValueError("negative ZIP member size")
            total+=info.file_size
            if total>MAX_EXPANDED:
                raise ValueError("artifact exceeds expanded file-size limit")
            target=destination.joinpath(*relative.parts)
            if info.is_dir():
                target.mkdir(parents=True,exist_ok=True)
                continue
            target.parent.mkdir(parents=True,exist_ok=True)
            count=0
            with bundle.open(info) as source,target.open("xb") as output:
                for chunk in iter(lambda:source.read(1024*1024),b""):
                    count+=len(chunk)
                    if count>info.file_size or count>MAX_EXPANDED:
                        raise ValueError("ZIP member expanded beyond declared size")
                    output.write(chunk)
            if count!=info.file_size:
                raise ValueError("ZIP member size mismatch: "+normalized)


def verify_inventory(root,provenance):
    entries=provenance.get("files")
    if not isinstance(entries,list):
        raise ValueError("artifact provenance file inventory is missing")
    expected={}
    for item in entries:
        if not isinstance(item,dict):
            raise ValueError("malformed provenance file entry")
        name=safe_path(item.get("path","")).as_posix()
        if name=="artifact-provenance.json" or name in expected:
            raise ValueError("duplicate provenance entry: "+name)
        expected[name]=item
    actual={}
    for file in Path(root).rglob("*"):
        info=file.lstat()
        if stat.S_ISLNK(info.st_mode):
            raise ValueError("symbolic link in role artifact: "+str(file))
        if stat.S_ISDIR(info.st_mode):
            continue
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("non-regular file in role artifact: "+str(file))
        relative=file.relative_to(root).as_posix()
        if relative!="artifact-provenance.json":
            actual[relative]={"bytes":info.st_size,"sha256":sha(file)}
    if set(expected)!=set(actual):
        raise ValueError("role artifact inventory mismatch: missing="+repr(sorted(set(expected)-set(actual)))+
                         " extra="+repr(sorted(set(actual)-set(expected))))
    for name,item in expected.items():
        if item.get("bytes")!=actual[name]["bytes"] or item.get("sha256")!=actual[name]["sha256"]:
            raise ValueError("role artifact content hash mismatch: "+name)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--artifact-id",required=True,type=int)
    parser.add_argument("--artifact-name",required=True)
    parser.add_argument("--artifact-digest",required=True)
    parser.add_argument("--job-id",required=True,type=int)
    parser.add_argument("--job-name",required=True)
    parser.add_argument("--attempt",required=True,type=int)
    parser.add_argument("--suite",required=True)
    parser.add_argument("--role",required=True)
    parser.add_argument("--out",required=True)
    args=parser.parse_args()
    repo=os.environ["GITHUB_REPOSITORY"]
    sha_commit=os.environ["GITHUB_SHA"]
    run_id=int(os.environ["GITHUB_RUN_ID"])
    run_number=int(os.environ["GITHUB_RUN_NUMBER"])
    token=os.environ["GITHUB_TOKEN"]
    api=(os.environ.get("GITHUB_API_URL") or "https://api.github.com").rstrip("/")
    artifact=api_get(api+"/repos/"+repo+"/actions/artifacts/"+str(args.artifact_id),token)
    if artifact.get("id")!=args.artifact_id or artifact.get("name")!=args.artifact_name:
        raise SystemExit("BLOCKED: GitHub artifact ID/name does not match selected dependency output")
    if artifact.get("expired") is True:
        raise SystemExit("BLOCKED: role artifact is expired")
    if artifact.get("workflow_run",{}).get("id")!=run_id:
        raise SystemExit("BLOCKED: role artifact belongs to another workflow run")
    if artifact.get("digest")!=args.artifact_digest:
        raise SystemExit("BLOCKED: role artifact digest differs from dependency job output")
    if type(artifact.get("size_in_bytes")) is int and artifact["size_in_bytes"]>MAX_COMPRESSED:
        raise SystemExit("BLOCKED: role artifact exceeds compressed-size limit")
    with tempfile.TemporaryDirectory(prefix="pps-role-artifact-") as temp:
        archive=Path(temp)/"role.zip"
        extracted=Path(temp)/"content"
        download_artifact_to(artifact["archive_download_url"],token,archive,timeout=180)
        actual_digest="sha256:"+sha(archive)
        if actual_digest!=args.artifact_digest:
            raise SystemExit("BLOCKED: downloaded role ZIP digest mismatch")
        extract(archive,extracted)
        provenance_file=extracted/"artifact-provenance.json"
        if not provenance_file.is_file():
            raise SystemExit("BLOCKED: role artifact-provenance.json is missing")
        provenance=json.loads(provenance_file.read_text(encoding="utf-8"))
        errors=verify_provenance(
            provenance,repository=repo,commit_sha=sha_commit,run_id=run_id,run_number=run_number,
            job_id=args.job_id,job_name=args.job_name,run_attempt=args.attempt,
            suite=args.suite,artifact_role=args.role,artifact_name=args.artifact_name,
            **current_workflow_identity()
        )
        if errors:
            raise SystemExit("BLOCKED: "+("; ".join(errors)))
        verify_inventory(extracted,provenance)
        destination=Path(args.out).absolute()
        if destination.exists() or destination.is_symlink():
            raise SystemExit("BLOCKED: role artifact output directory must not already exist")
        destination.parent.mkdir(parents=True,exist_ok=True)
        shutil.copytree(extracted,destination,symlinks=False)
    print("ROLE_ARTIFACT_VERIFIED "+args.artifact_name+" sha256="+args.artifact_digest)
    print("PRODUCER job="+args.job_name+" id="+str(args.job_id)+" attempt="+str(args.attempt))


if __name__=="__main__":
    main()
