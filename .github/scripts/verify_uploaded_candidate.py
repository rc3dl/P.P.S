#!/usr/bin/env python3
"""Fetch this run's exact Pages artifact from GitHub and verify its ZIP digest and files."""
import json
import os
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

from verify_candidate_archive import verify_archive


def github_json(url, token):
    request=urllib.request.Request(url,headers={
        "Accept":"application/vnd.github+json",
        "Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":"2022-11-28",
        "User-Agent":"pps-candidate-verifier",
    })
    with urllib.request.urlopen(request,timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, new_url):
        return None


def download(url, token, target):
    request=urllib.request.Request(url,headers={
        "Accept":"application/vnd.github+json",
        "Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":"2022-11-28",
        "User-Agent":"pps-candidate-verifier",
    })
    opener=urllib.request.build_opener(NoRedirect)
    try:
        response=opener.open(request,timeout=90)
    except urllib.error.HTTPError as error:
        if error.code not in (301,302,303,307,308):
            raise
        signed_url=error.headers.get("Location")
        error.close()
        if not signed_url:
            raise SystemExit("BLOCKED: GitHub artifact redirect did not include a signed download URL")
        # The API token is deliberately NOT forwarded to GitHub's signed blob-storage URL.
        signed_request=urllib.request.Request(signed_url,headers={"User-Agent":"pps-candidate-verifier"})
        response=urllib.request.urlopen(signed_request,timeout=90)
    with response, Path(target).open("wb") as output:
        while True:
            chunk=response.read(1024*1024)
            if not chunk:
                break
            output.write(chunk)


def main():
    repo=os.environ["GITHUB_REPOSITORY"]
    run_id=os.environ["GITHUB_RUN_ID"]
    run_number=os.environ["GITHUB_RUN_NUMBER"]
    sha=os.environ["GITHUB_SHA"]
    token=os.environ["GITHUB_TOKEN"]
    evidence=Path("artifacts/skills-audit/pages-artifact-manifest.txt").read_text(encoding="utf-8")
    values={}
    for line in evidence.splitlines():
        if "=" in line:
            key,value=line.split("=",1)
            values[key]=value
    manifest_sha=values.get("MANIFEST_SHA256")
    if not manifest_sha or len(manifest_sha)!=64:
        raise SystemExit("BLOCKED: internal candidate manifest SHA-256 is missing")
    expected_name="pps-pages-candidate-"+run_number
    url=f"https://api.github.com/repos/{repo}/actions/runs/{run_id}/artifacts?per_page=100"
    items=github_json(url,token).get("artifacts",[])
    artifact=next((a for a in items if a.get("name")==expected_name and not a.get("expired")),None)
    if not artifact:
        raise SystemExit("BLOCKED: exact Pages candidate artifact is missing or expired")
    digest=artifact.get("digest","")
    if not digest.startswith("sha256:") or len(digest)!=71:
        raise SystemExit("BLOCKED: GitHub did not provide a valid SHA-256 candidate digest")
    with tempfile.TemporaryDirectory(prefix="pps-candidate-verify-") as temp:
        archive=Path(temp)/"candidate.zip"
        extracted=Path(temp)/"extracted"
        download(artifact["archive_download_url"],token,archive)
        verify_archive(archive,digest,sha,int(run_id),manifest_sha,extracted)
    values["candidate_artifact_digest"]=digest
    values["candidate_artifact_id"]=str(artifact["id"])
    values["candidate_archive_verified"]="true"
    values["candidate_verified_sha"]=sha
    values["candidate_verified_run_id"]=run_id
    Path("artifacts/skills-audit/pages-artifact-manifest.txt").write_text(
        "\n".join(key+"="+value for key,value in values.items())+"\n",encoding="utf-8")
    report={
        "schema":1,"status":"verified","repository":repo,"commit_sha":sha,
        "audit_run_id":int(run_id),"artifact_id":artifact["id"],"artifact_name":expected_name,
        "artifact_digest":digest,"manifest_sha256":manifest_sha,
        "verification":"ZIP digest, embedded manifest identity and every extracted file verified",
    }
    Path("artifacts/skills-audit/candidate-verification.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    print("PASS: GitHub candidate artifact independently downloaded and verified: "+digest)


if __name__=="__main__":
    main()
