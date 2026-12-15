#!/usr/bin/env python3
"""Download and verify the exact Pages artifact created by candidate-validation."""
import json
import os
import tempfile
import time
import urllib.request
from pathlib import Path
from urllib.error import HTTPError

from github_artifact_download import download_artifact_to
from modular_audit import candidate_artifact_name
from verify_candidate_archive import verify_archive

MAX_PAGES=1000


def download(url, token, target, attempts=8, delay=2):
    """Download the exact candidate, tolerating brief GitHub artifact-store propagation delays.

    The Actions artifact can become visible in the run's artifact listing just before
    its ZIP archive is available from the download endpoint. Retry only HTTP 404,
    which is the observed transient response for that condition. All other errors
    fail immediately, and the archive is still verified after download.
    """
    if attempts < 1:
        raise ValueError("download attempts must be at least one")
    for attempt in range(attempts):
        try:
            download_artifact_to(url, token, target, timeout=180)
            return
        except HTTPError as error:
            if error.code != 404 or attempt + 1 >= attempts:
                raise
            error.close()
            time.sleep(delay)
    raise SystemExit("BLOCKED: candidate artifact remained unavailable after bounded retries")


def github_json(url, token):
    request=urllib.request.Request(url,headers={
        "Accept":"application/vnd.github+json",
        "Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":"2022-11-28",
        "User-Agent":"pps-candidate-verifier",
    })
    with urllib.request.urlopen(request,timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def api_list(url,token,key="artifacts"):
    output=[]
    for page in range(1,MAX_PAGES+1):
        separator="&" if "?" in url else "?"
        body=github_json(url+separator+"per_page=100&page="+str(page),token)
        batch=body.get(key) if isinstance(body,dict) else None
        if not isinstance(batch,list):
            raise SystemExit("BLOCKED: GitHub artifact API returned an invalid page")
        output.extend(batch)
        if len(batch)<100:return output
    raise SystemExit("BLOCKED: artifact pagination exceeded safety limit; refusing partial metadata")


def find_candidate_artifact(repo,run_id,token,expected_name,attempts=10,delay=2):
    url=f"https://api.github.com/repos/{repo}/actions/runs/{run_id}/artifacts"
    for attempt in range(attempts):
        artifacts=api_list(url,token)
        matches=[item for item in artifacts if item.get("name")==expected_name]
        active=[item for item in matches if not item.get("expired")]
        if len(active)>1:
            raise SystemExit("BLOCKED: more than one active Pages artifact has the exact candidate name")
        if len(active)==1:
            return active[0]
        if matches and not active:
            raise SystemExit("BLOCKED: exact Pages candidate artifact is expired")
        if attempt+1<attempts:time.sleep(delay)
    return None


def main():
    repo=os.environ["GITHUB_REPOSITORY"]
    run_id=int(os.environ["GITHUB_RUN_ID"])
    run_number=int(os.environ["GITHUB_RUN_NUMBER"])
    run_attempt=int(os.environ["GITHUB_RUN_ATTEMPT"])
    sha=os.environ["GITHUB_SHA"]
    token=os.environ["GITHUB_TOKEN"]
    producer_job_id=int(os.environ["PPS_CANDIDATE_JOB_ID"])
    suite=os.environ.get("PPS_SUITE","full")
    source_app_build=json.loads(os.environ["PPS_SOURCE_APP_BUILD"])
    evidence=Path("artifacts/skills-audit/pages-artifact-manifest.txt").read_text(encoding="utf-8")
    values={}
    for line in evidence.splitlines():
        if "=" in line:
            key,value=line.split("=",1)
            if key in values:
                raise SystemExit("BLOCKED: duplicate Pages manifest metadata key: "+key)
            values[key]=value
    manifest_sha=values.get("MANIFEST_SHA256")
    if not manifest_sha or len(manifest_sha)!=64:
        raise SystemExit("BLOCKED: internal candidate manifest SHA-256 is missing")
    expected_name=candidate_artifact_name(run_number,run_attempt)
    artifact=find_candidate_artifact(repo,run_id,token,expected_name)
    if not artifact:
        raise SystemExit("BLOCKED: exact Pages candidate artifact for this producer attempt is missing")
    digest=artifact.get("digest","")
    if not digest.startswith("sha256:") or len(digest)!=71:
        raise SystemExit("BLOCKED: GitHub did not provide a valid SHA-256 candidate digest")
    if not artifact.get("archive_download_url"):
        raise SystemExit("BLOCKED: candidate artifact has no archive download URL")
    with tempfile.TemporaryDirectory(prefix="pps-candidate-verify-") as temp:
        archive=Path(temp)/"candidate.zip"
        extracted=Path(temp)/"extracted"
        download(artifact["archive_download_url"],token,archive)
        verify_archive(
            archive,digest,sha,run_id,run_attempt,manifest_sha,extracted,
            producer_job_id=producer_job_id,producer_job_name="candidate-validation",
            suite=suite,source_app_build=source_app_build,require_schema2=True
        )
    values.update({
        "candidate_artifact_name":expected_name,
        "candidate_artifact_digest":digest,
        "candidate_artifact_id":str(artifact["id"]),
        "candidate_archive_verified":"true",
        "candidate_verified_sha":sha,
        "candidate_verified_run_id":str(run_id),
        "candidate_verified_run_attempt":str(run_attempt),
        "candidate_validation_job_id":str(producer_job_id),
        "candidate_validation_job_name":"candidate-validation",
        "candidate_validation_attempt":str(run_attempt),
        "source_app_job_id":str(source_app_build["job_id"]),
        "source_app_job_name":str(source_app_build["job_name"]),
        "source_app_attempt":str(source_app_build["run_attempt"]),
        "source_app_artifact_id":str(source_app_build["artifact_id"]),
        "source_app_artifact_name":str(source_app_build["artifact_name"]),
        "source_app_artifact_digest":str(source_app_build["artifact_digest"]),
    })
    Path("artifacts/skills-audit/pages-artifact-manifest.txt").write_text(
        "\n".join(key+"="+value for key,value in values.items())+"\n",encoding="utf-8"
    )
    report={
        "schema":2,"status":"verified","repository":repo,"commit_sha":sha,
        "audit_run_id":run_id,"audit_run_number":run_number,
        "audit_run_attempt":run_attempt,
        "candidate_validation_job_id":producer_job_id,
        "candidate_validation_job_name":"candidate-validation",
        "candidate_validation_attempt":run_attempt,
        "artifact_id":artifact["id"],"artifact_name":expected_name,
        "artifact_digest":digest,"manifest_sha256":manifest_sha,
        "source_app_build":source_app_build,
        "verification":"candidate ZIP digest, schema-2 producer manifest, app-quality source artifact identity and all file hashes independently verified"
    }
    Path("artifacts/skills-audit/candidate-verification.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print("PASS: exact Pages candidate independently downloaded and verified: "+digest)
    print("SOURCE_APP_BUILD job="+str(source_app_build["job_id"])+" attempt="+str(source_app_build["run_attempt"]))


if __name__=="__main__":
    main()
