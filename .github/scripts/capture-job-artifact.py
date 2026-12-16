#!/usr/bin/env python3
"""Capture the immutable GitHub job ID and/or artifact ID/digest for this exact attempt."""
import argparse
import json
import os
import sys
import time
import urllib.request

API_VERSION="2022-11-28"


def api_get(url,token):
    request=urllib.request.Request(url,headers={
        "Accept":"application/vnd.github+json",
        "Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":API_VERSION,
        "User-Agent":"engineering-system-artifact-capture",
    })
    with urllib.request.urlopen(request,timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def api_list(url,token,key):
    all_items=[]
    for page in range(1,1001):
        body=api_get(url+("&" if "?" in url else "?")+f"per_page=100&page={page}",token)
        items=body.get(key) if isinstance(body,dict) else None
        if not isinstance(items,list):
            raise RuntimeError("GitHub API returned an invalid "+key+" page")
        all_items.extend(items)
        if len(items)<100:return all_items
    raise RuntimeError("GitHub API pagination limit reached; refusing incomplete "+key+" list")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--artifact-name")
    parser.add_argument("--job-only",action="store_true")
    parser.add_argument("--output",default=os.environ.get("GITHUB_OUTPUT"))
    parser.add_argument("--attempts",type=int,default=10)
    parser.add_argument("--delay",type=float,default=2)
    args=parser.parse_args()
    if not args.job_only and not args.artifact_name:
        raise SystemExit("BLOCKED: choose --job-only or provide --artifact-name")
    repo=os.environ["GITHUB_REPOSITORY"]
    run_id=int(os.environ["GITHUB_RUN_ID"])
    run_number=int(os.environ["GITHUB_RUN_NUMBER"])
    attempt=int(os.environ["GITHUB_RUN_ATTEMPT"])
    job_name=os.environ.get("SYSTEM_JOB_NAME") or os.environ["GITHUB_JOB"]
    token=os.environ["GITHUB_TOKEN"]
    api=(os.environ.get("GITHUB_API_URL") or "https://api.github.com").rstrip("/")
    jobs=api_list(f"{api}/repos/{repo}/actions/runs/{run_id}/attempts/{attempt}/jobs",token,"jobs")
    matches=[job for job in jobs if job.get("name")==job_name]
    if len(matches)!=1:
        raise SystemExit("BLOCKED: expected exactly one current job named "+job_name+"; found "+str(len(matches)))
    job=matches[0]
    values={
        "producer_job_id":str(job["id"]),
        "producer_job_name":job_name,
        "producer_attempt":str(attempt),
        "producer_run_id":str(run_id),
        "producer_sha":os.environ["GITHUB_SHA"],
    }
    if args.artifact_name:
        artifact=None
        url=f"{api}/repos/{repo}/actions/runs/{run_id}/artifacts"
        for retry in range(args.attempts):
            artifacts=api_list(url,token,"artifacts")
            matches=[item for item in artifacts if item.get("name")==args.artifact_name]
            active=[item for item in matches if not item.get("expired",False)]
            if len(active)>1:
                raise SystemExit("BLOCKED: duplicate active artifact name: "+args.artifact_name)
            if len(active)==1:
                artifact=active[0];break
            if matches and not active:
                raise SystemExit("BLOCKED: uploaded artifact is expired: "+args.artifact_name)
            if retry+1<args.attempts:time.sleep(args.delay)
        if artifact is None:
            raise SystemExit("BLOCKED: uploaded artifact not found after bounded lookup: "+args.artifact_name)
        digest=artifact.get("digest")
        if not isinstance(digest,str) or len(digest)!=71 or not digest.startswith("sha256:"):
            raise SystemExit("BLOCKED: GitHub artifact digest is not a SHA-256 value")
        values.update({
            "artifact_name":artifact["name"],
            "artifact_id":str(artifact["id"]),
            "artifact_digest":digest,
            "artifact_size_bytes":str(artifact.get("size_in_bytes",0)),
        })
    if args.output:
        with open(args.output,"a",encoding="utf-8") as stream:
            for key,value in values.items():stream.write(key+"="+value+"\n")
    print(json.dumps(values,sort_keys=True))
    return 0


if __name__=="__main__":
    sys.exit(main())
