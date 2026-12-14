#!/usr/bin/env python3
import argparse
import base64
import hashlib
import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime
from pathlib import Path
from github_artifact_download import download_artifact_bytes as _download_artifact_bytes
from modular_audit import (
    aggregate_evidence_artifact_name, candidate_artifact_name, find_artifact_by_id,
    review_packet_artifact_name, validate_modular_index,
)

OWNER = "rc3dl"
REPO = "rc3dl/P.P.S"
ISSUE = 1
WORKFLOW = ".github/workflows/skills-audit.yml"
WORKFLOW_NAME = "P.P.S Skills and Quality Audit"
APPROVAL_MARKER = "<!-- GPT6_APPROVAL_V1 -->"
REVOKE_MARKER = "<!-- GPT6_REVOKE_V1 -->"
SKILL_MANIFEST_PATH = Path(__file__).resolve().parents[1] / "skills" / "manifest.json"
SKILL_MANIFEST = json.loads(SKILL_MANIFEST_PATH.read_text(encoding="utf-8"))
SKILL_SPECS = {item["id"]: item for item in SKILL_MANIFEST["skills"]}
SKILLS = list(SKILL_SPECS)
AREAS = [
    "visual-direction",
    "animation",
    "ui-ux-accessibility-responsive",
    "frontend-react",
    "chromium-playwright-validation",
    "mobile-native-behavior",
    "layout-stability",
]
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
RUN_URL_RE = re.compile(r"https://github\.com/rc3dl/P\.P\.S/actions/runs/[0-9]+")


def _fixture_source_sha256(repository, ref, path):
    """Deterministic content identity used only by the local contract self-test."""
    payload = "PPS-APPROVAL-GATE-FIXTURE\\0" + repository + "\\0" + ref + "\\0" + path
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def parse_time(value):
    return datetime.fromisoformat(value.replace("Z","+00:00"))


def _valid_relative_path(value):
    return (
        isinstance(value, str) and bool(value) and not value.startswith("/")
        and "\\" not in value and chr(0) not in value
        and not re.match(r"^[A-Za-z]:", value)
        and all(part not in ("", ".", "..") for part in value.split("/"))
    )


def _validate_timestamp(value, label):
    if not isinstance(value, str):
        return [label + " reviewed_at is missing"]
    try:
        parse_time(value)
    except (TypeError, ValueError):
        return [label + " reviewed_at is malformed"]
    return []


def _validate_file_records(records, label, required_paths=None, source_repository=None, source_ref=None, source_root="", source_reader=None):
    errors = []
    if not isinstance(records, list) or not records:
        return [label + " must list the files actually inspected"]
    seen = set()
    for item in records:
        if not isinstance(item, dict):
            errors.append(label + " contains a malformed file record")
            continue
        path = item.get("path")
        digest = item.get("sha256")
        if not _valid_relative_path(path):
            errors.append(label + " contains an unsafe or missing file path")
            continue
        if path in seen:
            errors.append(label + " contains a duplicate file path: " + path)
        seen.add(path)
        if not isinstance(digest, str) or not SHA256_RE.fullmatch(digest):
            errors.append(label + " contains a missing or invalid SHA-256 for " + path)
        elif source_repository is not None:
            if not callable(source_reader):
                errors.append(label + " cannot independently verify source bytes for " + path)
            else:
                source_path = "/".join(part for part in (source_root, path) if part)
                try:
                    expected_digest = source_reader(source_repository, source_ref, source_path)
                except Exception as error:
                    errors.append(label + " could not retrieve exact source bytes for " + path + ": " + str(error))
                else:
                    if digest != expected_digest:
                        errors.append(label + " SHA-256 does not match the exact source bytes for " + path)
    if required_paths is not None and seen != set(required_paths):
        missing = sorted(set(required_paths) - seen)
        extra = sorted(seen - set(required_paths))
        if missing:
            errors.append(label + " does not cover required pinned files: " + ", ".join(missing))
        if extra:
            errors.append(label + " contains files outside the pinned Skill source: " + ", ".join(extra))
    return errors


def _validate_findings(findings, label):
    errors = []
    if not isinstance(findings, list):
        return [label + " findings must be an array (use [] when none were found)"]
    for index, finding in enumerate(findings):
        prefix = label + " finding " + str(index + 1)
        if not isinstance(finding, dict):
            errors.append(prefix + " is malformed")
            continue
        for field in ("id", "path", "evidence", "recommendation", "resolution"):
            if not isinstance(finding.get(field), str) or len(finding[field].strip()) < 8:
                errors.append(prefix + " requires a substantive " + field)
        if not _valid_relative_path(finding.get("path")):
            errors.append(prefix + " path is unsafe")
        if finding.get("severity") not in ("info", "low", "medium", "high", "critical"):
            errors.append(prefix + " severity is invalid")
        status = finding.get("status")
        if status not in ("resolved", "accepted"):
            errors.append(prefix + " is unresolved; only resolved or explicitly accepted findings may be submitted")
        if finding.get("severity") in ("high", "critical") and status != "resolved":
            errors.append(prefix + " high/critical severity must be resolved before approval")
    return errors


def sample_payload(sha, report):
    reviewed_at = "2026-12-13T00:00:00Z"
    skill_reviews = {}
    for name, spec in SKILL_SPECS.items():
        skill_reviews[name] = {
            "status": "approved",
            "repository": spec["repo"],
            "ref": spec["ref"],
            "source_path": spec["source_path"],
            "reviewed_at": reviewed_at,
            "files_read": [{"path": item, "sha256": _fixture_source_sha256(spec["repo"], spec["ref"], spec["source_path"] + "/" + item)} for item in spec["required_paths"]],
            "summary": "Test fixture only: structured review summary with exact pinned source coverage.",
            "findings": [],
        }
    area_reviews = {
        name: {
            "status": "approved",
            "reviewed_at": reviewed_at,
            "summary": "Test fixture only: inspected evidence and passing verification are recorded for this audit area.",
            "inspected_files": [{"path": "src/App.jsx", "sha256": _fixture_source_sha256(REPO, sha, "src/App.jsx")}],
            "verification": [{"name": "contract fixture", "result": "passed", "run_url": report}],
            "findings": [],
        }
        for name in AREAS
    }
    return {
        "schema": 2,
        "status": "approved",
        "commit_sha": sha,
        "reviewer": "ChatGPT GPT-6",
        "blockers": 0,
        "review_record": {
            "schema": 1,
            "reviewer": "ChatGPT GPT-6",
            "commit_sha": sha,
            "audit_run": report,
            "reviewed_at": reviewed_at,
            "skills": skill_reviews,
            "areas": area_reviews,
        },
        "candidate_artifact_digest": "sha256:" + "c" * 64,
        "manifest_sha256": "d" * 64,
        "report": report,
    }


def validate_payload(payload, author, expected_sha, source_reader=None):
    errors = []
    if author.lower() != OWNER:
        errors.append("approval author is not the repository owner")
    if not isinstance(payload, dict):
        return errors + ["approval payload is not an object"]
    if payload.get("schema") != 2:
        errors.append("approval payload schema 2 is required; legacy status-only approvals are not accepted")
    if payload.get("status") != "approved":
        errors.append("status is not approved")
    if payload.get("reviewer") != "ChatGPT GPT-6":
        errors.append("reviewer field must be ChatGPT GPT-6")
    if payload.get("commit_sha") != expected_sha:
        errors.append("approval SHA does not match the deployment SHA")
    if type(payload.get("blockers")) is not int or payload.get("blockers") != 0:
        errors.append("blockers must be integer 0")

    report = payload.get("report", "")
    if not isinstance(report, str) or not RUN_URL_RE.fullmatch(report):
        errors.append("report must be a canonical P.P.S GitHub Actions run URL")

    record = payload.get("review_record")
    if not isinstance(record, dict):
        errors.append("traceable review_record is missing")
        record = {}
    if record.get("schema") != 1:
        errors.append("review_record schema 1 is required")
    if record.get("reviewer") != "ChatGPT GPT-6":
        errors.append("review_record reviewer must be ChatGPT GPT-6")
    if record.get("commit_sha") != expected_sha:
        errors.append("review_record SHA does not match the exact audited commit")
    if record.get("audit_run") != report:
        errors.append("review_record audit_run does not bind the declared audit report")
    errors.extend(_validate_timestamp(record.get("reviewed_at"), "review_record"))

    reviews = record.get("skills")
    if not isinstance(reviews, dict) or set(reviews) != set(SKILLS):
        errors.append("review_record must contain every pinned Skill exactly once")
        reviews = reviews if isinstance(reviews, dict) else {}
    for name, spec in SKILL_SPECS.items():
        review = reviews.get(name)
        label = "Skill " + name
        if not isinstance(review, dict):
            errors.append(label + " review record is missing")
            continue
        if review.get("status") != "approved":
            errors.append(label + " is not approved")
        if review.get("repository") != spec["repo"] or review.get("ref") != spec["ref"] or review.get("source_path") != spec["source_path"]:
            errors.append(label + " source identity does not match the pinned manifest")
        errors.extend(_validate_timestamp(review.get("reviewed_at"), label))
        summary = review.get("summary")
        if not isinstance(summary, str) or len(summary.strip()) < 40:
            errors.append(label + " requires a substantive review summary")
        errors.extend(_validate_file_records(
            review.get("files_read"), label + " files_read", spec["required_paths"],
            source_repository=spec["repo"], source_ref=spec["ref"],
            source_root=spec["source_path"], source_reader=source_reader,
        ))
        errors.extend(_validate_findings(review.get("findings"), label))

    area_reviews = record.get("areas")
    if not isinstance(area_reviews, dict) or set(area_reviews) != set(AREAS):
        errors.append("review_record must contain every audit area exactly once")
        area_reviews = area_reviews if isinstance(area_reviews, dict) else {}
    for area in AREAS:
        review = area_reviews.get(area)
        label = "Audit area " + area
        if not isinstance(review, dict):
            errors.append(label + " review record is missing")
            continue
        if review.get("status") != "approved":
            errors.append(label + " is not approved")
        errors.extend(_validate_timestamp(review.get("reviewed_at"), label))
        summary = review.get("summary")
        if not isinstance(summary, str) or len(summary.strip()) < 40:
            errors.append(label + " requires a substantive review summary")
        errors.extend(_validate_file_records(
            review.get("inspected_files"), label + " inspected_files",
            source_repository=REPO, source_ref=expected_sha, source_reader=source_reader,
        ))
        verification = review.get("verification")
        if not isinstance(verification, list) or not verification:
            errors.append(label + " requires at least one linked verification result")
        else:
            for item in verification:
                if not isinstance(item, dict) or not isinstance(item.get("name"), str) or not item["name"].strip():
                    errors.append(label + " has a malformed verification record")
                    continue
                if item.get("result") != "passed":
                    errors.append(label + " contains a verification that did not pass")
                if not isinstance(item.get("run_url"), str) or not RUN_URL_RE.fullmatch(item["run_url"]):
                    errors.append(label + " verification must link to a canonical GitHub Actions run")
        errors.extend(_validate_findings(review.get("findings"), label))

    artifact_digest = payload.get("candidate_artifact_digest")
    if not isinstance(artifact_digest, str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", artifact_digest):
        errors.append("candidate_artifact_digest must be the GitHub SHA-256 digest of the tested Pages artifact")
    manifest_sha = payload.get("manifest_sha256")
    if not isinstance(manifest_sha, str) or not re.fullmatch(r"[0-9a-f]{64}", manifest_sha):
        errors.append("manifest_sha256 must bind the candidate's internal file manifest")
    return errors

def validate_remote_evidence(payload, run, artifacts, expected_sha, comment_created_at):
    errors=[]
    try:
        run_id=int(payload["report"].rstrip("/").split("/")[-1])
    except Exception:
        return ["invalid report run URL"]
    if run.get("id")!=run_id: errors.append("report run ID mismatch")
    if type(run.get("run_attempt")) is not int or run.get("run_attempt") < 1:
        errors.append("audit run attempt is missing or invalid")
    if run.get("head_sha")!=expected_sha: errors.append("audit run SHA mismatch")
    if run.get("head_branch")!="main": errors.append("audit run must be for main")
    if run.get("event") not in ("push","workflow_dispatch"): errors.append("unsupported audit event")
    if run.get("status")!="completed" or run.get("conclusion")!="success":
        errors.append("audit workflow did not complete successfully")
    if run.get("path")!=WORKFLOW or run.get("name")!=WORKFLOW_NAME:
        errors.append("report does not belong to the required audit workflow")
    if type(run.get("run_number")) is not int or run.get("run_number")<1:
        errors.append("workflow run number is missing or invalid")
    else:
        expected_evidence=aggregate_evidence_artifact_name(run["run_number"],run["run_attempt"])
        evidence=[a for a in artifacts if a.get("name")==expected_evidence and not a.get("expired",False)]
        if len(evidence)!=1:
            errors.append("exact modular aggregate evidence artifact for the latest finalizer attempt is missing, expired or ambiguous")
        expected_packet=review_packet_artifact_name(run["run_number"],run["run_attempt"])
        packets=[a for a in artifacts if a.get("name")==expected_packet and not a.get("expired",False)]
        if len(packets)!=1:
            errors.append("exact GPT-6 review packet for the latest finalizer attempt is missing, expired or ambiguous")
        candidate_prefix="pps-pages-candidate-"+str(run["run_number"])
        candidates=[a for a in artifacts if isinstance(a.get("name"),str) and
                    (a.get("name")==candidate_prefix or re.fullmatch(re.escape(candidate_prefix)+r"-attempt-[1-9][0-9]*",a.get("name"))) and
                    not a.get("expired",False) and a.get("digest")==payload.get("candidate_artifact_digest")]
        if len(candidates)!=1:
            errors.append("exact tested Pages candidate artifact/digest is missing, expired or ambiguous")
    if not run.get("updated_at"):
        errors.append("audit run completion timestamp is missing")
    elif parse_time(comment_created_at)<=parse_time(run["updated_at"]):
        errors.append("approval comment predates audit completion")
    return errors

def api_get(url,token):
    req=urllib.request.Request(url,headers={"Accept":"application/vnd.github+json","Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":"2022-11-28","User-Agent":"pps-gpt6-approval-gate"})
    with urllib.request.urlopen(req,timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))

def download_artifact_bytes(url,token):
    return _download_artifact_bytes(url,token)


_SOURCE_TREE_CACHE = {}
_SOURCE_DIGEST_CACHE = {}


def api_get_public(url):
    req = urllib.request.Request(url, headers={
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "pps-gpt6-approval-gate",
    })
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.loads(response.read().decode("utf-8"))


def _source_tree(token, repository, ref):
    cache_key = (repository, ref)
    if cache_key in _SOURCE_TREE_CACHE:
        return _SOURCE_TREE_CACHE[cache_key]
    url = "https://api.github.com/repos/" + repository + "/git/trees/" + ref + "?recursive=1"
    tree = api_get(url, token) if repository == REPO else api_get_public(url)
    if tree.get("truncated"):
        raise RuntimeError("GitHub returned a truncated source tree for " + repository + "@" + ref)
    entries = tree.get("tree")
    if not isinstance(entries, list):
        raise RuntimeError("GitHub source tree is malformed for " + repository + "@" + ref)
    indexed = {
        entry.get("path"): entry for entry in entries
        if isinstance(entry, dict) and isinstance(entry.get("path"), str)
    }
    _SOURCE_TREE_CACHE[cache_key] = indexed
    return indexed


def _source_blob_bytes(token, repository, ref, entry):
    if repository == REPO:
        blob = api_get(
            "https://api.github.com/repos/" + repository + "/git/blobs/" + entry["sha"],
            token,
        )
        if blob.get("encoding") != "base64" or not isinstance(blob.get("content"), str):
            raise RuntimeError("GitHub did not return base64 blob bytes for " + repository + "/" + entry["path"])
        return base64.b64decode("".join(blob["content"].split()), validate=True)
    raw_url = (
        "https://raw.githubusercontent.com/" + repository + "/" + ref + "/"
        + urllib.parse.quote(entry["path"], safe="/")
    )
    request = urllib.request.Request(raw_url, headers={"User-Agent": "pps-gpt6-approval-gate"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def fetch_source_path_sha256(token, repository, ref, path):
    """Hash pinned file bytes; directory records hash a sorted inventory of child-file SHA-256 values."""
    if not token and repository == REPO:
        raise RuntimeError("GitHub token is required for independent P.P.S source hashing")
    cache_key = (repository, ref, path)
    if cache_key in _SOURCE_DIGEST_CACHE:
        return _SOURCE_DIGEST_CACHE[cache_key]
    entries = _source_tree(token, repository, ref)
    item = entries.get(path)
    if item and item.get("type") == "blob":
        digest = hashlib.sha256(_source_blob_bytes(token, repository, ref, item)).hexdigest()
        _SOURCE_DIGEST_CACHE[cache_key] = digest
        return digest
    prefix = path.rstrip("/") + "/"
    descendants = [
        entry for name, entry in entries.items()
        if name.startswith(prefix) and entry.get("type") == "blob"
    ]
    if descendants:
        inventory_records = []
        for entry in sorted(descendants, key=lambda candidate: candidate["path"]):
            child_digest = hashlib.sha256(_source_blob_bytes(token, repository, ref, entry)).hexdigest()
            inventory_records.append(entry["path"] + "\\0" + child_digest)
        inventory = "\\n".join(inventory_records)
        digest = hashlib.sha256(inventory.encode("utf-8")).hexdigest()
        _SOURCE_DIGEST_CACHE[cache_key] = digest
        return digest
    raise FileNotFoundError("Pinned source path does not exist: " + repository + "@" + ref + "/" + path)


def validate_evidence_packet(payload,run,artifacts,archive_bytes,attempt_job_records=None,require_modular=False):
    errors=[]
    run_number=run.get("run_number")
    run_attempt=run.get("run_attempt")
    if type(run_number) is not int or type(run_attempt) is not int:
        return ["workflow run number/attempt is missing or invalid"]
    expected_evidence_name=aggregate_evidence_artifact_name(run_number,run_attempt)
    actual_digest="sha256:"+hashlib.sha256(archive_bytes).hexdigest()
    evidence_matches=[a for a in artifacts if a.get("name")==expected_evidence_name and not a.get("expired") and a.get("digest")==actual_digest]
    if len(evidence_matches)!=1:
        errors.append("downloaded aggregate evidence ZIP does not identify exactly one artifact for the latest finalizer attempt")
    try:
        with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
            names=archive.namelist()
            # Only the canonical aggregate paths are approval evidence.
            # Raw per-job copies under units/<job>/ remain available for review,
            # but must not create duplicate/ambiguous gate inputs.
            manifest_paths=[n for n in names if n=="artifacts/skills-audit/pages-artifact-manifest.txt"]
            report_paths=[n for n in names if n=="artifacts/skills-audit/candidate-verification.json"]
            index_paths=[n for n in names if n=="artifacts/skills-audit/audit-evidence-index.json"]
            if len(manifest_paths)!=1 or len(report_paths)!=1:
                return errors+["aggregate evidence ZIP must contain exactly one candidate manifest and verification report"]
            if require_modular and len(index_paths)!=1:
                return errors+["modular aggregate evidence ZIP must contain exactly one audit-evidence-index.json"]
            lines=archive.read(manifest_paths[0]).decode("utf-8").splitlines()
            values={}
            for line in lines:
                if "=" in line:
                    key,value=line.split("=",1)
                    if key in values:
                        errors.append("duplicate key in candidate manifest evidence: "+key)
                    values[key]=value
            for key,value in {
                "MANIFEST_SHA256":payload.get("manifest_sha256"),
                "candidate_artifact_digest":payload.get("candidate_artifact_digest"),
                "candidate_archive_verified":"true",
                "candidate_verified_sha":payload.get("commit_sha"),
                "candidate_verified_run_id":str(run.get("id")),
            }.items():
                if values.get(key)!=value:
                    errors.append("evidence manifest value mismatch: "+key)
            report=json.loads(archive.read(report_paths[0]).decode("utf-8"))
            candidate_id=report.get("artifact_id")
            candidate=find_artifact_by_id(artifacts,candidate_id)
            if candidate is None:
                errors.append("candidate artifact ID is missing or ambiguous in this run")
            else:
                if candidate.get("expired"):
                    errors.append("candidate artifact is expired")
                if candidate.get("name")!=report.get("artifact_name"):
                    errors.append("candidate artifact name differs from its verification report")
                if candidate.get("digest")!=payload.get("candidate_artifact_digest"):
                    errors.append("candidate artifact digest differs from the approved digest")
            if (report.get("status")!="verified" or report.get("repository")!=REPO or
                report.get("commit_sha")!=payload.get("commit_sha") or
                report.get("audit_run_id")!=run.get("id") or candidate is None or
                report.get("artifact_id")!=candidate.get("id") or
                report.get("artifact_digest")!=payload.get("candidate_artifact_digest") or
                report.get("manifest_sha256")!=payload.get("manifest_sha256")):
                errors.append("candidate verification report is not bound to the approved repository, SHA, run and artifact")
            if require_modular:
                if report.get("schema")!=2:
                    errors.append("modular candidate verification report schema 2 is required")
                if report.get("candidate_validation_job_name")!="candidate-validation":
                    errors.append("candidate report producer job name mismatch")
                report_attempt=report.get("candidate_validation_attempt")
                manifest_attempt=values.get("candidate_validation_attempt")
                if (type(report_attempt) is not int or report_attempt < 1 or
                    manifest_attempt != str(report_attempt)):
                    errors.append("candidate report/manifest producer attempt mismatch")
                if report.get("candidate_validation_job_id")!=int(values.get("candidate_validation_job_id","-1")):
                    errors.append("candidate report/manifest producer job ID mismatch")
                if report.get("artifact_name")!=candidate.get("name"):
                    errors.append("candidate report artifact name is not the exact active artifact")
                if report.get("source_app_build") is None:
                    errors.append("candidate report omits app-quality source build provenance")
                if len(index_paths)==1:
                    index=json.loads(archive.read(index_paths[0]).decode("utf-8"))
                    errors.extend(validate_modular_index(
                        index,run=run,artifacts=artifacts,attempt_job_records=attempt_job_records
                    ))
                    candidate_index=index.get("candidate") or {}
                    if candidate_index.get("job_id")!=report.get("candidate_validation_job_id"):
                        errors.append("modular index candidate job ID differs from candidate report")
                    if candidate_index.get("run_attempt")!=report.get("candidate_validation_attempt"):
                        errors.append("modular index candidate attempt differs from candidate report")
                    if candidate_index.get("artifact",{}).get("id")!=report.get("artifact_id"):
                        errors.append("modular index candidate artifact ID differs from candidate report")
                    if candidate_index.get("source_app_build")!=report.get("source_app_build"):
                        errors.append("modular index source app build differs from candidate report")
            else:
                if report.get("schema")!=1:
                    errors.append("legacy evidence verifier accepts only schema 1 when modular enforcement is disabled")
                if report.get("audit_run_attempt")!=run_attempt:
                    errors.append("legacy candidate report run attempt mismatch")
    except Exception as error:
        errors.append("unable to parse or verify the evidence artifact: "+str(error))
    return errors



def api_list(token, url, key, max_pages=1000):
    items=[]
    for page in range(1,max_pages+1):
        separator="&" if "?" in url else "?"
        response=api_get(url+separator+"per_page=100&page="+str(page),token)
        batch=response if isinstance(response,list) else response.get(key) if isinstance(response,dict) else None
        if not isinstance(batch,list):
            raise RuntimeError("GitHub API pagination returned an invalid "+key+" page")
        items.extend(batch)
        if len(batch)<100:
            return items
    raise RuntimeError("GitHub API pagination exceeded "+str(max_pages)+" pages; refusing incomplete "+key+" inventory")

def fetch_comments(token, repo, issue):
    return api_list(token,"https://api.github.com/repos/"+repo+"/issues/"+str(issue)+"/comments","comments")

def extract_payload(body):
    if APPROVAL_MARKER not in body: return None
    fence=chr(96)*3
    match=re.search(re.escape(APPROVAL_MARKER)+r"\s*"+re.escape(fence+"json")+r"\s*([\s\S]*?)\s*"+re.escape(fence),body)
    if not match: raise ValueError("approval marker exists but JSON code fence is missing or malformed")
    return json.loads(match.group(1))

def latest_owner_marker(comments, owner):
    markers=[item for item in comments if item.get("user",{}).get("login","").lower()==owner.lower()
             and (APPROVAL_MARKER in item.get("body","") or REVOKE_MARKER in item.get("body",""))]
    return sorted(markers,key=lambda item:item.get("created_at",""))[-1] if markers else None

def fetch_attempt_job_records(token, repo, run_id, latest_attempt):
    records=[]
    api_root="https://api.github.com/repos/"+repo
    for attempt in range(1,int(latest_attempt)+1):
        batch=api_list(
            token,
            api_root+"/actions/runs/"+str(run_id)+"/attempts/"+str(attempt)+"/jobs",
            "jobs",
        )
        for job in batch:
            item=dict(job)
            item["run_attempt"]=attempt
            records.append(item)
    return records


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--sha",required=True)
    parser.add_argument("--repo",default=REPO)
    parser.add_argument("--issue",type=int,default=ISSUE)
    parser.add_argument("--owner",default=OWNER)
    parser.add_argument("--self-test",action="store_true")
    parser.add_argument("--github-output")
    args=parser.parse_args()
    if args.self_test:
        payload=sample_payload(args.sha,"https://github.com/rc3dl/P.P.S/actions/runs/123456")
        errors=validate_payload(payload,OWNER,args.sha,source_reader=_fixture_source_sha256)
        if errors: print(json.dumps(errors)); return 1
        print("APPROVAL GATE SELF-TEST: PASS (payload contract only; no remote approval granted)")
        return 0
    token=os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        print("BLOCKED: GitHub token with issues:read and actions:read is required",file=sys.stderr); return 1
    comments=fetch_comments(token,args.repo,args.issue)
    latest=latest_owner_marker(comments,args.owner)
    if not latest:
        print("BLOCKED: no owner GPT-6 approval comment found",file=sys.stderr); return 1
    body=latest.get("body","")
    if REVOKE_MARKER in body:
        print("BLOCKED: the latest owner marker revokes approval",file=sys.stderr); return 1
    try: payload=extract_payload(body)
    except Exception as error:
        print("BLOCKED: "+str(error),file=sys.stderr); return 1
    errors=validate_payload(
        payload, latest["user"]["login"], args.sha,
        source_reader=lambda repository, ref, path: fetch_source_path_sha256(token, repository, ref, path),
    )
    if errors:
        for error in errors: print("BLOCKED: "+error,file=sys.stderr)
        return 1
    run_id=int(payload["report"].rstrip("/").split("/")[-1])
    api_root="https://api.github.com/repos/"+args.repo
    audit=api_get(api_root+"/actions/runs/"+str(run_id),token)
    artifacts=api_list(token,api_root+"/actions/runs/"+str(run_id)+"/artifacts","artifacts")
    errors=validate_remote_evidence(payload,audit,artifacts,args.sha,latest["created_at"])
    if errors:
        for error in errors: print("BLOCKED: "+error,file=sys.stderr)
        return 1
    try:
        attempt_job_records=fetch_attempt_job_records(token,args.repo,run_id,audit.get("run_attempt"))
    except Exception as error:
        print("BLOCKED: unable to retrieve every job attempt for modular evidence verification: "+str(error),file=sys.stderr)
        return 1
    expected_evidence_name=aggregate_evidence_artifact_name(int(audit["run_number"]),int(audit["run_attempt"]))
    evidence_candidates=[a for a in artifacts if a.get("name")==expected_evidence_name and not a.get("expired") and a.get("archive_download_url")]
    if len(evidence_candidates)!=1:
        print("BLOCKED: exact aggregate evidence artifact for the latest finalizer attempt is missing or ambiguous",file=sys.stderr)
        return 1
    evidence=evidence_candidates[0]
    try:
        evidence_bytes=download_artifact_bytes(evidence["archive_download_url"],token)
    except Exception as error:
        print("BLOCKED: unable to download aggregate evidence: "+str(error),file=sys.stderr)
        return 1
    evidence_errors=validate_evidence_packet(
        payload,audit,artifacts,evidence_bytes,
        attempt_job_records=attempt_job_records,require_modular=True
    )
    if evidence_errors:
        for error in evidence_errors:
            print("BLOCKED: "+error,file=sys.stderr)
        return 1
    verified_evidence=evidence
    if args.github_output:
        with zipfile.ZipFile(io.BytesIO(evidence_bytes)) as archive:
            candidate_report=json.loads(archive.read("artifacts/skills-audit/candidate-verification.json").decode("utf-8"))
        candidate_artifact=find_artifact_by_id(artifacts,candidate_report.get("artifact_id"))
        expected_packet_name=review_packet_artifact_name(int(audit["run_number"]),int(audit["run_attempt"]))
        review_packets=[item for item in artifacts if item.get("name")==expected_packet_name and not item.get("expired")]
        if candidate_artifact is None or len(review_packets)!=1:
            print("BLOCKED: candidate or exact GPT-6 review packet identity is ambiguous",file=sys.stderr)
            return 1
        review_packet=review_packets[0]
        with open(args.github_output,"a",encoding="utf-8") as output:
            output.write("audit_run_id="+str(run_id)+"\n")
            output.write("audit_run_number="+str(audit.get("run_number"))+"\n")
            output.write("audit_run_attempt="+str(audit.get("run_attempt"))+"\n")
            output.write("manifest_sha256="+payload["manifest_sha256"]+"\n")
            output.write("candidate_artifact_digest="+payload["candidate_artifact_digest"]+"\n")
            output.write("candidate_artifact_id="+str(candidate_artifact["id"])+"\n")
            output.write("candidate_artifact_name="+str(candidate_artifact["name"])+"\n")
            output.write("candidate_validation_job_id="+str(candidate_report["candidate_validation_job_id"])+"\n")
            output.write("candidate_validation_attempt="+str(candidate_report["candidate_validation_attempt"])+"\n")
            output.write("source_app_build_json="+json.dumps(candidate_report["source_app_build"],separators=(",",":"),sort_keys=True)+"\n")
            output.write("review_packet_artifact_id="+str(review_packet["id"])+"\n")
            output.write("review_packet_artifact_name="+str(review_packet["name"])+"\n")
            output.write("review_packet_artifact_digest="+str(review_packet["digest"])+"\n")
            output.write("approval_author="+str(latest["user"]["login"])+"\n")
            output.write("approval_comment_id="+str(latest["id"])+"\n")
            output.write("approval_created_at="+str(latest["created_at"])+"\n")
            output.write("approval_payload_json="+json.dumps(payload,separators=(",",":"),sort_keys=True)+"\n")
    print("APPROVED: GPT-6 owner confirmation and successful audit evidence plus Pages candidate match "+args.sha)
    print("Evidence: "+payload["report"])
    return 0

if __name__=="__main__":
    sys.exit(main())
