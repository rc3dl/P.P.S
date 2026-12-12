#!/usr/bin/env python3
"""Exercise the approval gate using the real uploaded candidate without writing to Issue #1."""
import copy
import hashlib
import io
import json
import os
import tempfile
import zipfile
from datetime import datetime, timedelta
from pathlib import Path

import approval_gate as gate
from github_artifact_download import download_artifact_bytes
from verify_candidate_archive import verify_archive

REPO=os.environ["GITHUB_REPOSITORY"]
SHA=os.environ["GITHUB_SHA"]
RUN_ID=int(os.environ["GITHUB_RUN_ID"])
RUN_NUMBER=int(os.environ["GITHUB_RUN_NUMBER"])
RUN_ATTEMPT=int(os.environ["GITHUB_RUN_ATTEMPT"])
TOKEN=os.environ["GITHUB_TOKEN"]
OUT=Path("artifacts/skills-audit")
MANIFEST_PATH=OUT/"pages-artifact-manifest.txt"
REPORT_PATH=OUT/"candidate-verification.json"


def zip_evidence(manifest_text, report):
    stream=io.BytesIO()
    with zipfile.ZipFile(stream,"w",compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("P.P.S/artifacts/skills-audit/pages-artifact-manifest.txt",manifest_text)
        archive.writestr("P.P.S/artifacts/skills-audit/candidate-verification.json",json.dumps(report,sort_keys=True))
    return stream.getvalue()


def evidence_metadata(run_number, archive_bytes):
    return {
        "id":-1,
        "name":"pps-skills-evidence-"+str(run_number),
        "expired":False,
        "digest":"sha256:"+hashlib.sha256(archive_bytes).hexdigest(),
        "archive_download_url":"synthetic://never-requested"
    }


def require_rejected(name, errors, cases):
    if not errors:
        raise SystemExit("BLOCKED: adversarial simulation was unexpectedly accepted: "+name)
    cases[name]={"status":"rejected","reasons":errors}


def main():
    if not MANIFEST_PATH.is_file() or not REPORT_PATH.is_file():
        raise SystemExit("BLOCKED: real candidate verification evidence is missing")
    manifest_text=MANIFEST_PATH.read_text(encoding="utf-8")
    report=json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    if (report.get("status")!="verified" or report.get("repository")!=REPO or
        report.get("commit_sha")!=SHA or report.get("audit_run_id")!=RUN_ID or
        report.get("audit_run_attempt")!=RUN_ATTEMPT):
        raise SystemExit("BLOCKED: candidate verification report does not match this workflow attempt")

    api_root="https://api.github.com/repos/"+REPO
    run=gate.api_get(api_root+"/actions/runs/"+str(RUN_ID),TOKEN)
    artifacts=gate.api_get(api_root+"/actions/runs/"+str(RUN_ID)+"/artifacts?per_page=100",TOKEN).get("artifacts",[])
    candidate=next((item for item in artifacts if str(item.get("id"))==str(report.get("artifact_id")) and not item.get("expired")),None)
    if candidate is None or candidate.get("digest")!=report.get("artifact_digest"):
        raise SystemExit("BLOCKED: exact candidate artifact ID/digest is not present in GitHub metadata")
    candidate_bytes=download_artifact_bytes(candidate["archive_download_url"],TOKEN)
    with tempfile.TemporaryDirectory(prefix="pps-real-gate-simulation-") as temp:
        archive_path=Path(temp)/"candidate.zip"
        destination=Path(temp)/"extracted"
        archive_path.write_bytes(candidate_bytes)
        verify_archive(archive_path,report["artifact_digest"],SHA,RUN_ID,RUN_ATTEMPT,report["manifest_sha256"],destination)

    evidence_bytes=zip_evidence(manifest_text,report)
    evidence=evidence_metadata(RUN_NUMBER,evidence_bytes)
    gate_artifacts=artifacts+[evidence]
    simulated_run=dict(run,status="completed",conclusion="success")
    comment_time=(datetime.fromisoformat(simulated_run["updated_at"].replace("Z","+00:00"))+timedelta(seconds=2)).isoformat()
    payload=gate.sample_payload(SHA,"https://github.com/"+REPO+"/actions/runs/"+str(RUN_ID))
    payload["candidate_artifact_digest"]=report["artifact_digest"]
    payload["manifest_sha256"]=report["manifest_sha256"]

    payload_errors=gate.validate_payload(payload,gate.OWNER,SHA)
    remote_errors=gate.validate_remote_evidence(payload,simulated_run,gate_artifacts,SHA,comment_time)
    packet_errors=gate.validate_evidence_packet(payload,simulated_run,gate_artifacts,evidence_bytes)
    if payload_errors or remote_errors or packet_errors:
        raise SystemExit("BLOCKED: positive real-candidate gate simulation failed: "+json.dumps({"payload":payload_errors,"remote":remote_errors,"packet":packet_errors}))

    cases={}
    wrong_sha=copy.deepcopy(payload); wrong_sha["commit_sha"]="b"*40
    require_rejected("different_sha",gate.validate_payload(wrong_sha,gate.OWNER,SHA),cases)

    wrong_digest=copy.deepcopy(payload); wrong_digest["candidate_artifact_digest"]="sha256:"+"e"*64
    require_rejected("different_candidate_digest",gate.validate_remote_evidence(wrong_digest,simulated_run,gate_artifacts,SHA,comment_time),cases)

    wrong_manifest=copy.deepcopy(payload); wrong_manifest["manifest_sha256"]="f"*64
    require_rejected("different_manifest_digest",gate.validate_evidence_packet(wrong_manifest,simulated_run,gate_artifacts,evidence_bytes),cases)

    wrong_run=dict(simulated_run,id=RUN_ID+1)
    require_rejected("different_run_id",gate.validate_remote_evidence(payload,wrong_run,gate_artifacts,SHA,comment_time),cases)

    wrong_attempt=dict(simulated_run,run_attempt=RUN_ATTEMPT+1)
    require_rejected("different_run_attempt",gate.validate_evidence_packet(payload,wrong_attempt,gate_artifacts,evidence_bytes),cases)

    no_candidate=[item for item in gate_artifacts if str(item.get("id"))!=str(report["artifact_id"])]
    require_rejected("missing_candidate_artifact",gate.validate_remote_evidence(payload,simulated_run,no_candidate,SHA,comment_time),cases)

    failed_run=dict(simulated_run,conclusion="failure")
    require_rejected("failed_audit",gate.validate_remote_evidence(payload,failed_run,gate_artifacts,SHA,comment_time),cases)

    require_rejected("approval_before_audit",gate.validate_remote_evidence(payload,simulated_run,gate_artifacts,SHA,"2000-01-01T00:00:00Z"),cases)

    incomplete=copy.deepcopy(payload); incomplete["skill_reviews"]["animate"]="pending"
    require_rejected("incomplete_skills",gate.validate_payload(incomplete,gate.OWNER,SHA),cases)

    blocked=copy.deepcopy(payload); blocked["blockers"]=1
    require_rejected("pending_blocker",gate.validate_payload(blocked,gate.OWNER,SHA),cases)

    tampered_manifest=manifest_text.replace("candidate_artifact_id="+str(report["artifact_id"]),"candidate_artifact_id=0")
    tampered_zip=zip_evidence(tampered_manifest,report)
    tampered_evidence=evidence_metadata(RUN_NUMBER,tampered_zip)
    require_rejected("tampered_candidate_artifact_id",gate.validate_evidence_packet(payload,simulated_run,artifacts+[tampered_evidence],tampered_zip),cases)

    tampered_report=dict(report,commit_sha="c"*40)
    tampered_zip=zip_evidence(manifest_text,tampered_report)
    tampered_evidence=evidence_metadata(RUN_NUMBER,tampered_zip)
    require_rejected("tampered_verification_report",gate.validate_evidence_packet(payload,simulated_run,artifacts+[tampered_evidence],tampered_zip),cases)

    approval_body=gate.APPROVAL_MARKER+"\n"+chr(96)*3+"json\n"+json.dumps(payload)+"\n"+chr(96)*3
    comments=[
        {"user":{"login":gate.OWNER},"body":approval_body,"created_at":comment_time},
        {"user":{"login":gate.OWNER},"body":gate.REVOKE_MARKER,"created_at":"2099-01-01T00:00:00Z"}
    ]
    latest=gate.latest_owner_marker(comments,gate.OWNER)
    if not latest or gate.REVOKE_MARKER not in latest.get("body",""):
        raise SystemExit("BLOCKED: simulated later revocation did not invalidate approval")
    cases["revocation_after_approval"]={"status":"rejected","reasons":["latest owner marker is a revocation"]}

    result={
        "schema":1,
        "status":"passed",
        "simulation_only":True,
        "issue_1_modified":False,
        "issue_1_comments_created":0,
        "deployment_triggered":False,
        "candidate_downloaded_again":True,
        "candidate_zip_independently_verified":True,
        "positive_gate":"accepted exact real candidate and synthetic owner approval",
        "identity":{
            "repository":REPO,"sha":SHA,"run_id":RUN_ID,"run_number":RUN_NUMBER,
            "run_attempt":RUN_ATTEMPT,"artifact_id":report["artifact_id"],
            "artifact_digest":report["artifact_digest"],"manifest_sha256":report["manifest_sha256"]
        },
        "synthetic_evidence_zip":True,
        "negative_cases":cases,
        "negative_case_count":len(cases),
        "limitations":["The evidence ZIP used for the isolated positive simulation is assembled from the real candidate-verification record before the workflow uploads its final evidence artifact.","No GitHub Issue write, approval comment, Environment approval or deployment API was invoked."]
    }
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/"gate-simulation.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print("PASS: real candidate re-downloaded and verified; isolated approval gate accepted the exact candidate")
    print("PASS: "+str(len(cases))+" adversarial approval cases rejected; Issue #1 untouched; no deployment attempted")


if __name__=="__main__":
    main()
