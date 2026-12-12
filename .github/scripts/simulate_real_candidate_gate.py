#!/usr/bin/env python3
"""Verify a real Pages candidate alone in candidate-validation, or its complete modular gate in finalize-review."""
import argparse
import copy
import hashlib
import io
import json
import os
import shutil
import tempfile
import zipfile
from datetime import datetime,timezone
from pathlib import Path

import approval_gate as gate
from github_artifact_download import download_artifact_bytes, download_artifact_to
from modular_audit import aggregate_evidence_artifact_name, candidate_artifact_name
from verify_candidate_archive import verify_archive

REPO=os.environ["GITHUB_REPOSITORY"]
SHA=os.environ["GITHUB_SHA"]
RUN_ID=int(os.environ["GITHUB_RUN_ID"])
RUN_NUMBER=int(os.environ["GITHUB_RUN_NUMBER"])
RUN_ATTEMPT=int(os.environ["GITHUB_RUN_ATTEMPT"])
TOKEN=os.environ["GITHUB_TOKEN"]


def api_list(url,key):
    return gate.api_list(TOKEN,url,key)


def candidate_report(root):
    path=Path(root)/"candidate-verification.json"
    if not path.is_file():
        path=Path(root)/"artifacts/skills-audit/candidate-verification.json"
    if not path.is_file():
        raise SystemExit("BLOCKED: candidate verification report is missing")
    return json.loads(path.read_text(encoding="utf-8")),path


def candidate_manifest(root):
    path=Path(root)/"pages-artifact-manifest.txt"
    if not path.is_file():
        path=Path(root)/"artifacts/skills-audit/pages-artifact-manifest.txt"
    if not path.is_file():
        raise SystemExit("BLOCKED: candidate manifest evidence is missing")
    return path.read_text(encoding="utf-8"),path


def zip_modular_evidence(root):
    root=Path(root)
    stream=io.BytesIO()
    with zipfile.ZipFile(stream,"w",compression=zipfile.ZIP_DEFLATED) as archive:
        for name in ("audit-evidence-index.json","pages-artifact-manifest.txt","candidate-verification.json"):
            source=root/name
            if not source.is_file():
                raise SystemExit("BLOCKED: modular gate evidence is missing: "+name)
            archive.write(source,"P.P.S/artifacts/skills-audit/"+name)
    return stream.getvalue()


def verify_real_candidate(report,artifact,*,source_root=None):
    if artifact is None or artifact.get("expired"):
        raise SystemExit("BLOCKED: candidate artifact ID is absent, ambiguous or expired")
    if artifact.get("name")!=report.get("artifact_name") or artifact.get("digest")!=report.get("artifact_digest"):
        raise SystemExit("BLOCKED: candidate GitHub artifact metadata differs from verification report")
    if artifact.get("workflow_run",{}).get("id")!=RUN_ID:
        raise SystemExit("BLOCKED: candidate artifact belongs to another workflow run")
    if report.get("status")!="verified" or report.get("repository")!=REPO or report.get("commit_sha")!=SHA:
        raise SystemExit("BLOCKED: candidate report repository/status/SHA mismatch")
    if report.get("audit_run_id")!=RUN_ID or report.get("audit_run_attempt")!=int(report.get("candidate_validation_attempt",-1)):
        raise SystemExit("BLOCKED: candidate report run/producer attempt mismatch")
    if report.get("candidate_validation_job_name")!="candidate-validation":
        raise SystemExit("BLOCKED: candidate validation producer job name mismatch")
    if type(report.get("candidate_validation_job_id")) is not int or report["candidate_validation_job_id"]<1:
        raise SystemExit("BLOCKED: candidate validation producer job ID is invalid")
    source=report.get("source_app_build")
    if not isinstance(source,dict) or source.get("job_name")!="app-quality":
        raise SystemExit("BLOCKED: source app-quality producer identity is missing")
    if source.get("repository")!=REPO or source.get("commit_sha")!=SHA or source.get("run_id")!=RUN_ID:
        raise SystemExit("BLOCKED: source app-quality artifact belongs to another repository/SHA/run")
    candidate_attempt=report.get("candidate_validation_attempt")
    if type(candidate_attempt) is not int or candidate_attempt<1:
        raise SystemExit("BLOCKED: candidate-validation producer attempt is invalid")
    expected_name=candidate_artifact_name(RUN_NUMBER,candidate_attempt)
    if report.get("artifact_name")!=expected_name:
        raise SystemExit("BLOCKED: candidate artifact name does not match its producer attempt")
    if source_root is None:
        temporary=tempfile.TemporaryDirectory(prefix="pps-gate-candidate-")
        archive=Path(temporary.name)/"candidate.zip"
        extracted=Path(temporary.name)/"extracted"
    else:
        archive=Path(source_root).absolute()
        archive.parent.mkdir(parents=True,exist_ok=True)
        extracted=archive.parent/(archive.stem+"-extracted")
        if extracted.exists():
            shutil.rmtree(extracted)
    download_artifact_to(artifact["archive_download_url"],TOKEN,archive,timeout=180)
    verify_archive(
        archive,report["artifact_digest"],SHA,RUN_ID,int(report["candidate_validation_attempt"]),
        report["manifest_sha256"],extracted,
        producer_job_id=int(report["candidate_validation_job_id"]),
        producer_job_name="candidate-validation",suite="full",
        source_app_build=source,require_schema2=True,
    )
    if source_root is None:
        shutil.rmtree(Path(temporary.name),ignore_errors=True)
    else:
        shutil.rmtree(extracted,ignore_errors=True)
    return source


def candidate_only(args):
    evidence_root=Path(args.evidence_root)
    report,_=candidate_report(evidence_root)
    manifest_text,_=candidate_manifest(evidence_root)
    api_root="https://api.github.com/repos/"+REPO
    artifacts=api_list(api_root+"/actions/runs/"+str(RUN_ID)+"/artifacts","artifacts")
    matches=[item for item in artifacts if str(item.get("id"))==str(report.get("artifact_id"))]
    if len(matches)!=1:
        raise SystemExit("BLOCKED: candidate artifact ID is missing or ambiguous")
    source=verify_real_candidate(report,matches[0],source_root=args.archive_copy)
    cases={}
    def reject(name,operation):
        try: operation()
        except Exception as error:
            cases[name]={"status":"rejected","reason":str(error)}
            return
        raise SystemExit("BLOCKED: adversarial candidate check was unexpectedly accepted: "+name)
    reject("wrong_sha",lambda:verify_archive(
        Path(args.archive_copy),report["artifact_digest"],"b"*40,RUN_ID,
        report["candidate_validation_attempt"],report["manifest_sha256"],Path(args.reject_dir)/"sha",
        producer_job_id=report["candidate_validation_job_id"],producer_job_name="candidate-validation",
        suite="full",source_app_build=source,require_schema2=True))
    reject("wrong_run",lambda:verify_archive(
        Path(args.archive_copy),report["artifact_digest"],SHA,RUN_ID+1,
        report["candidate_validation_attempt"],report["manifest_sha256"],Path(args.reject_dir)/"run",
        producer_job_id=report["candidate_validation_job_id"],producer_job_name="candidate-validation",
        suite="full",source_app_build=source,require_schema2=True))
    reject("wrong_producer_job",lambda:verify_archive(
        Path(args.archive_copy),report["artifact_digest"],SHA,RUN_ID,
        report["candidate_validation_attempt"],report["manifest_sha256"],Path(args.reject_dir)/"job",
        producer_job_id=report["candidate_validation_job_id"]+1,producer_job_name="candidate-validation",
        suite="full",source_app_build=source,require_schema2=True))
    reject("wrong_manifest",lambda:verify_archive(
        Path(args.archive_copy),report["artifact_digest"],SHA,RUN_ID,
        report["candidate_validation_attempt"],"0"*64,Path(args.reject_dir)/"manifest",
        producer_job_id=report["candidate_validation_job_id"],producer_job_name="candidate-validation",
        suite="full",source_app_build=source,require_schema2=True))
    result={
        "schema":2,"status":"passed","mode":"candidate-only","simulation_only":True,
        "candidate_archive_downloaded_again":True,"candidate_archive_verified":True,
        "repository":REPO,"commit_sha":SHA,"run_id":RUN_ID,"run_number":RUN_NUMBER,
        "run_attempt":RUN_ATTEMPT,"candidate_artifact_id":report["artifact_id"],
        "candidate_artifact_digest":report["artifact_digest"],
        "candidate_validation_job_id":report["candidate_validation_job_id"],
        "candidate_validation_attempt":report["candidate_validation_attempt"],
        "source_app_build":source,"negative_cases":cases,"negative_case_count":len(cases),
        "issue_1_modified":False,"deployment_triggered":False,
    }
    Path(args.out).parent.mkdir(parents=True,exist_ok=True)
    Path(args.out).write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print("PASS: candidate-validation re-downloaded the exact ZIP and rejected producer/SHA/run/manifest mismatches")


def modular_full(args):
    evidence_root=Path(args.evidence_root)
    index=json.loads((evidence_root/"audit-evidence-index.json").read_text(encoding="utf-8"))
    report,_=candidate_report(evidence_root)
    manifest_text,_=candidate_manifest(evidence_root)
    api_root="https://api.github.com/repos/"+REPO
    run=gate.api_get(api_root+"/actions/runs/"+str(RUN_ID),TOKEN)
    artifacts=api_list(api_root+"/actions/runs/"+str(RUN_ID)+"/artifacts","artifacts")
    attempt_records=index.get("attempt_job_records")
    errors=gate.validate_modular_index(index,run=run,artifacts=artifacts,attempt_job_records=attempt_records)
    if errors:
        raise SystemExit("BLOCKED: positive modular approval-gate simulation failed: "+json.dumps(errors))
    candidate_meta=gate.find_artifact_by_id(artifacts,report.get("artifact_id"))
    source=verify_real_candidate(report,candidate_meta)
    evidence_bytes=zip_modular_evidence(evidence_root)
    synthetic={
        "id":-1,
        "name":aggregate_evidence_artifact_name(RUN_NUMBER,RUN_ATTEMPT),
        "expired":False,
        "digest":"sha256:"+hashlib.sha256(evidence_bytes).hexdigest(),
        "archive_download_url":"synthetic://not-downloaded",
        "workflow_run":{"id":RUN_ID},
    }
    all_artifacts=artifacts+[synthetic]
    payload=gate.sample_payload(SHA,"https://github.com/"+REPO+"/actions/runs/"+str(RUN_ID))
    payload["candidate_artifact_digest"]=report["artifact_digest"]
    payload["manifest_sha256"]=report["manifest_sha256"]
    packet_errors=gate.validate_evidence_packet(
        payload,run,all_artifacts,evidence_bytes,
        attempt_job_records=attempt_records,require_modular=True
    )
    if packet_errors:
        raise SystemExit("BLOCKED: modular evidence ZIP did not satisfy the gate: "+json.dumps(packet_errors))
    cases={}
    def reject(name,mutate):
        altered=copy.deepcopy(index)
        mutate(altered)
        result=gate.validate_modular_index(altered,run=run,artifacts=artifacts,attempt_job_records=attempt_records)
        if not result:
            raise SystemExit("BLOCKED: modular gate accepted adversarial case: "+name)
        cases[name]={"status":"rejected","reasons":result}
    reject("different_sha",lambda value:value["identity"].update(commit_sha="b"*40))
    reject("different_run_id",lambda value:value["identity"].update(run_id=RUN_ID+1))
    reject("diagnostic_only",lambda value:value["identity"].update(suite="graph-explorer",diagnostic_only=True))
    reject("failed_kge_job",lambda value:value["jobs"]["kge-core"].update(conclusion="failure"))
    reject("skipped_graph_explorer",lambda value:value["jobs"]["graph-explorer"].update(conclusion="skipped",status="skipped"))
    reject("candidate_source_app_attempt_mismatch",lambda value:value["candidate"].update(source_app_build={**source,"run_attempt":source["run_attempt"]+1}))
    def expire_role(value):
        role=value["jobs"]["app-quality"]["role_artifact"]
        next(item for item in artifacts if str(item.get("id"))==str(role["id"]))["expired"]=True
    # Use an isolated copied artifact registry for this adversarial case.
    expired_artifacts=copy.deepcopy(artifacts)
    role=index["jobs"]["app-quality"]["role_artifact"]
    next(item for item in expired_artifacts if str(item.get("id"))==str(role["id"]))["expired"]=True
    expired_errors=gate.validate_modular_index(index,run=run,artifacts=expired_artifacts,attempt_job_records=attempt_records)
    if not expired_errors:raise SystemExit("BLOCKED: modular gate accepted an expired app-quality artifact")
    cases["expired_app_quality_artifact"]={"status":"rejected","reasons":expired_errors}
    bad_candidate=copy.deepcopy(index)
    bad_candidate["candidate"]["artifact"]["digest"]="sha256:"+"0"*64
    candidate_errors=gate.validate_modular_index(bad_candidate,run=run,artifacts=artifacts,attempt_job_records=attempt_records)
    if not candidate_errors:raise SystemExit("BLOCKED: modular gate accepted a tampered candidate digest")
    cases["tampered_candidate_digest"]={"status":"rejected","reasons":candidate_errors}
    result={
        "schema":2,"status":"passed","mode":"modular-full","simulation_only":True,
        "positive_gate":"accepted exact real candidate and complete modular evidence index",
        "candidate_archive_downloaded_again":True,"candidate_archive_verified":True,
        "repository":REPO,"commit_sha":SHA,"run_id":RUN_ID,"run_number":RUN_NUMBER,
        "latest_run_attempt":RUN_ATTEMPT,"candidate_artifact_id":report["artifact_id"],
        "candidate_artifact_digest":report["artifact_digest"],"manifest_sha256":report["manifest_sha256"],
        "candidate_validation_job_id":report["candidate_validation_job_id"],
        "candidate_validation_attempt":report["candidate_validation_attempt"],
        "source_app_build":source,"negative_cases":cases,"negative_case_count":len(cases),
        "issue_1_modified":False,"issue_1_comments_created":0,"deployment_triggered":False,
        "limitations":["A synthetic aggregate-evidence ZIP is used only in memory for the isolated positive gate simulation; no approval comment or Issue write occurs."]
    }
    Path(args.out).parent.mkdir(parents=True,exist_ok=True)
    Path(args.out).write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
    print("PASS: full modular approval gate accepted exact evidence and rejected "+str(len(cases))+" adversarial cases")


def main():
    parser=argparse.ArgumentParser()
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--candidate-only",action="store_true")
    mode.add_argument("--modular-full",action="store_true")
    parser.add_argument("--evidence-root",required=True)
    parser.add_argument("--out",required=True)
    parser.add_argument("--archive-copy",default="artifacts/candidate-validation/candidate.zip")
    parser.add_argument("--reject-dir",default="artifacts/candidate-validation/rejections")
    args=parser.parse_args()
    if args.candidate_only:candidate_only(args)
    else:modular_full(args)


if __name__=="__main__":
    main()
