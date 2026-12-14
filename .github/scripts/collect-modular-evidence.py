#!/usr/bin/env python3
"""Collect immutable per-job evidence from all attempts of one workflow run."""
import argparse
import hashlib
import json
import os
import re
import shutil
import stat
import sys
import tempfile
import zipfile
from datetime import datetime
from pathlib import Path, PurePosixPath

from github_artifact_download import download_artifact_to
from modular_audit import (
    REQUIRED_UNITS, ALL_UNITS, select_latest_job_records,
    job_record_executed_in_attempt, evidence_artifact_name, role_artifact_name, kge_artifact_name,
    candidate_artifact_name, aggregate_evidence_artifact_name,
    find_artifact_by_id, current_workflow_identity, verify_provenance,
)
from verify_candidate_archive import verify_archive

API_VERSION="2022-11-28"
MAX_PAGES=1000
MAX_ARTIFACT_BYTES=600*1024*1024
MAX_EXPANDED_BYTES=2*1024*1024*1024
MAX_FILES=30000


def api_json(url, token):
    import urllib.request
    request=urllib.request.Request(url,headers={
        "Accept":"application/vnd.github+json",
        "Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":API_VERSION,
        "User-Agent":"pps-modular-evidence-collector",
    })
    with urllib.request.urlopen(request,timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def api_list(url, key, token):
    output=[]
    for page in range(1,MAX_PAGES+1):
        separator="&" if "?" in url else "?"
        data=api_json(url+separator+"per_page=100&page="+str(page),token)
        batch=data if isinstance(data,list) else data.get(key) if isinstance(data,dict) else None
        if not isinstance(batch,list):
            raise RuntimeError("GitHub API returned an invalid page for "+key)
        output.extend(batch)
        if len(batch)<100:
            return output
    raise RuntimeError("GitHub API pagination exceeded "+str(MAX_PAGES)+" pages for "+key+"; refusing partial inventory")


def digest_file(path):
    value=hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b""):
            value.update(chunk)
    return value.hexdigest()


def safe_zip_path(name):
    if not isinstance(name,str) or not name or "\\" in name or "\x00" in name:
        raise ValueError("unsafe ZIP member name")
    if re.match(r"^[A-Za-z]:",name):
        raise ValueError("drive-qualified ZIP member")
    rel=PurePosixPath(name)
    if rel.is_absolute() or not rel.parts or any(part in ("",".","..") for part in rel.parts):
        raise ValueError("path traversal in ZIP member")
    return rel


def extract_verified_zip(archive_path,destination):
    destination=Path(destination)
    destination.mkdir(parents=True,exist_ok=False)
    seen=set()
    total=0
    count=0
    with zipfile.ZipFile(archive_path) as archive:
        for info in archive.infolist():
            relative=safe_zip_path(info.filename)
            normalized=relative.as_posix().rstrip("/")
            if normalized in seen:
                raise ValueError("duplicate ZIP entry: "+normalized)
            seen.add(normalized)
            mode=(info.external_attr>>16)&0xFFFF
            if stat.S_ISLNK(mode) or info.flag_bits&1:
                raise ValueError("symlink or encrypted ZIP entry rejected: "+normalized)
            count+=1
            if count>MAX_FILES:
                raise ValueError("artifact exceeds file-count limit")
            total+=info.file_size
            if info.file_size<0 or total>MAX_EXPANDED_BYTES:
                raise ValueError("artifact exceeds expanded-size limit")
            target=destination.joinpath(*relative.parts)
            if info.is_dir():
                target.mkdir(parents=True,exist_ok=True)
                continue
            target.parent.mkdir(parents=True,exist_ok=True)
            with archive.open(info) as source,target.open("xb") as output:
                copied=0
                while True:
                    chunk=source.read(1024*1024)
                    if not chunk: break
                    copied+=len(chunk)
                    if copied>info.file_size or copied>MAX_EXPANDED_BYTES:
                        raise ValueError("ZIP member expanded beyond its declared size: "+normalized)
                    output.write(chunk)
                if copied!=info.file_size:
                    raise ValueError("ZIP member size mismatch: "+normalized)
    return {"files":count,"expanded_bytes":total}


def verify_file_inventory(root,provenance):
    expected=provenance.get("files")
    if not isinstance(expected,list):
        raise ValueError("artifact-provenance.json has no files inventory")
    expected_map={}
    for item in expected:
        if not isinstance(item,dict):
            raise ValueError("malformed artifact provenance file entry")
        rel=safe_zip_path(item.get("path","")).as_posix()
        if rel=="artifact-provenance.json" or rel in expected_map:
            raise ValueError("duplicate or recursive provenance entry: "+rel)
        expected_map[rel]=item
    actual={}
    root=Path(root)
    for path in root.rglob("*"):
        info=path.lstat()
        if stat.S_ISLNK(info.st_mode):
            raise ValueError("symbolic link in extracted job artifact: "+str(path))
        if stat.S_ISDIR(info.st_mode):
            continue
        if not stat.S_ISREG(info.st_mode):
            raise ValueError("non-regular file in extracted job artifact: "+str(path))
        rel=path.relative_to(root).as_posix()
        if rel=="artifact-provenance.json":
            continue
        actual[rel]={"bytes":info.st_size,"sha256":digest_file(path)}
    if set(actual)!=set(expected_map):
        raise ValueError("artifact file set mismatch; missing="+repr(sorted(set(expected_map)-set(actual)))+
                         "; extra="+repr(sorted(set(actual)-set(expected_map))))
    for rel,item in expected_map.items():
        current=actual[rel]
        if type(item.get("bytes")) is not int or item.get("bytes")!=current["bytes"] or item.get("sha256")!=current["sha256"]:
            raise ValueError("artifact content hash/size mismatch: "+rel)
    return actual


def find_exact_artifact(artifacts,name):
    matches=[item for item in artifacts if item.get("name")==name]
    active=[item for item in matches if not item.get("expired",False)]
    if len(active)>1:
        raise ValueError("duplicate active artifacts with the same immutable name: "+name)
    if len(active)==1:
        return active[0]
    if matches:
        raise ValueError("artifact exists but is expired: "+name)
    return None


def download_artifact(repo,token,artifact,destination):
    if artifact is None:
        return None
    if type(artifact.get("size_in_bytes")) is int and artifact["size_in_bytes"]>MAX_ARTIFACT_BYTES:
        raise ValueError("artifact exceeds compressed-size limit: "+artifact.get("name",""))
    destination=Path(destination)
    destination.parent.mkdir(parents=True,exist_ok=True)
    download_artifact_to(artifact["archive_download_url"],token,destination,timeout=180)
    actual="sha256:"+digest_file(destination)
    if actual!=artifact.get("digest"):
        raise ValueError("GitHub artifact ZIP digest mismatch: "+artifact.get("name",""))
    return actual


def check_producer_artifact(repo,sha,run_id,run_number,suite,unit,artifact,role,expected_name,token,out_root):
    if artifact is None:
        return None,{"status":"missing","errors":["required artifact is missing or expired"]}
    record={
        "name":artifact.get("name"),"id":artifact.get("id"),"digest":artifact.get("digest"),
        "size_bytes":artifact.get("size_in_bytes"),"expired":artifact.get("expired"),
        "created_at":artifact.get("created_at"),"expires_at":artifact.get("expires_at"),
    }
    if record["name"]!=expected_name:
        return None,{"status":"invalid","errors":["artifact name does not match producer attempt"]}
    stage_root=Path(tempfile.mkdtemp(prefix="pps-artifact-stage-"))
    temp_zip=stage_root/"artifact.zip"
    extract_dir=stage_root/"content"
    try:
        digest=download_artifact(repo,token,artifact,temp_zip)
        extract_verified_zip(temp_zip,extract_dir)
        provenance_path=extract_dir/"artifact-provenance.json"
        if not provenance_path.is_file():
            raise ValueError("artifact-provenance.json is missing")
        provenance=json.loads(provenance_path.read_text(encoding="utf-8"))
        errors=verify_provenance(
            provenance,repository=repo,commit_sha=sha,run_id=run_id,run_number=run_number,
            job_id=int(unit["job_id"]),job_name=unit["job_name"],run_attempt=int(unit["run_attempt"]),
            suite=suite,artifact_role=role,artifact_name=expected_name,
            **current_workflow_identity(),
        )
        if errors:
            raise ValueError("; ".join(errors))
        verify_file_inventory(extract_dir,provenance)
        target=Path(out_root)/"units"/unit["job_name"]/"artifacts"/role
        if target.exists():
            shutil.rmtree(target)
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copytree(extract_dir,target,symlinks=False)
        record["computed_zip_digest"]=digest
        record["provenance_sha256"]=digest_file(provenance_path)
        record["producer_provenance"]=provenance
        return record,{"status":"verified","path":str(target),"errors":[]}
    except Exception as error:
        return record,{"status":"invalid","errors":[str(error)]}
    finally:
        shutil.rmtree(stage_root,ignore_errors=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--out",default="artifacts/final-review/evidence")
    args=parser.parse_args()
    repo=os.environ["GITHUB_REPOSITORY"]
    sha=os.environ["GITHUB_SHA"]
    run_id=int(os.environ["GITHUB_RUN_ID"])
    run_number=int(os.environ["GITHUB_RUN_NUMBER"])
    latest_attempt=int(os.environ["GITHUB_RUN_ATTEMPT"])
    event=os.environ.get("GITHUB_EVENT_NAME","unknown")
    ref=os.environ.get("GITHUB_REF","unknown")
    suite=os.environ.get("PPS_SUITE","full")
    token=os.environ["GITHUB_TOKEN"]
    api=(os.environ.get("GITHUB_API_URL") or "https://api.github.com").rstrip("/")
    out=Path(args.out)
    out.mkdir(parents=True,exist_ok=True)
    jobs_by_attempt=[]
    carried_forward_records=[]
    attempt_metadata=[]
    for attempt in range(1,latest_attempt+1):
        attempt_url=f"{api}/repos/{repo}/actions/runs/{run_id}/attempts/{attempt}"
        attempt_run=api_json(attempt_url,token)
        attempt_started_at=attempt_run.get("run_started_at")
        if not attempt_started_at:
            raise SystemExit("BLOCKED: workflow attempt has no run_started_at; refusing to infer producer attempts")
        jobs_url=f"{api}/repos/{repo}/actions/runs/{run_id}/attempts/{attempt}/jobs"
        records=api_list(jobs_url,"jobs",token)
        executed_count=0
        carried_count=0
        for record in records:
            item=dict(record)
            item["run_attempt"]=attempt
            item["observed_in_attempt"]=attempt
            item["attempt_started_at"]=attempt_started_at
            try:
                executed=job_record_executed_in_attempt(item)
            except ValueError as error:
                raise SystemExit("BLOCKED: cannot classify "+str(item.get("name"))+
                                 " in attempt "+str(attempt)+": "+str(error))
            if executed:
                item["execution_state"]="executed"
                jobs_by_attempt.append(item)
                executed_count+=1
            else:
                item["execution_state"]="carried-forward"
                carried_forward_records.append(item)
                carried_count+=1
        attempt_metadata.append({
            "run_attempt":attempt,"run_started_at":attempt_started_at,
            "observed_job_records":len(records),"executed_jobs":executed_count,
            "carried_forward_job_records":carried_count,
        })
    selected=select_latest_job_records(jobs_by_attempt)
    artifacts=api_list(f"{api}/repos/{repo}/actions/runs/{run_id}/artifacts","artifacts",token)
    run=api_json(f"{api}/repos/{repo}/actions/runs/{run_id}",token)
    workflow_identity=current_workflow_identity()
    if (run.get("head_sha")!=sha or run.get("id")!=run_id or
        run.get("run_number")!=run_number or run.get("run_attempt")!=latest_attempt):
        raise SystemExit("BLOCKED: workflow run identity changed while collecting evidence")
    if workflow_identity["workflow_file"]!=run.get("path"):
        raise SystemExit("BLOCKED: checked-out workflow file differs from GitHub run metadata")
    if not workflow_identity["workflow_ref"].startswith(repo+"/"+str(run.get("path"))+"@"):
        raise SystemExit("BLOCKED: checked-out workflow ref differs from GitHub run metadata")
    if workflow_identity["workflow_sha"]!=sha:
        raise SystemExit("BLOCKED: workflow source SHA differs from the audited run")
    latest_attempt_start=attempt_metadata[-1]["run_started_at"] if attempt_metadata else None
    if run.get("run_started_at")!=latest_attempt_start:
        raise SystemExit("BLOCKED: latest workflow attempt start time changed while collecting evidence")
    carried_forward_summary=[]
    for record in carried_forward_records:
        retained=selected.get(str(record.get("name")))
        carried_forward_summary.append({
            "job_name":record.get("name"),
            "observed_in_attempt":record.get("observed_in_attempt"),
            "api_job_id":record.get("id"),
            "started_at":record.get("started_at"),
            "completed_at":record.get("completed_at"),
            "retained_producer_attempt":retained.get("run_attempt") if retained else None,
            "retained_job_id":retained.get("id") if retained else None,
            "classification":"carried-forward; execution timestamps predate this attempt",
        })
    # Remove any pre-existing finalizer staging directory; this is a fresh job workspace.
    for child in out.iterdir():
        if child.is_dir(): shutil.rmtree(child)
        else: child.unlink()
    (out/"units").mkdir(parents=True,exist_ok=True)
    jobs={}
    artifact_inventory=[]
    for item in artifacts:
        artifact_inventory.append({
            "name":item.get("name"),"id":item.get("id"),"digest":item.get("digest"),
            "size_bytes":item.get("size_in_bytes"),"expired":bool(item.get("expired")),
            "created_at":item.get("created_at"),"expires_at":item.get("expires_at"),
        })
    for name in ALL_UNITS:
        record=selected.get(name)
        if record is None:
            jobs[name]={
                "job_name":name,"job_id":None,"run_attempt":None,"status":"not_found",
                "conclusion":"missing","steps":[],"evidence_artifact":None,
                "evidence_validation":{"status":"missing","errors":["job was not present in any run attempt"]},
            }
            continue
        unit={
            "job_name":name,"job_id":int(record["id"]),"run_attempt":int(record["run_attempt"]),
            "status":record.get("status"),"conclusion":record.get("conclusion"),
            "execution_state":record.get("execution_state","executed"),
            "attempt_started_at":record.get("attempt_started_at"),
            "html_url":record.get("html_url"),"started_at":record.get("started_at"),
            "completed_at":record.get("completed_at"),
            "steps":[{"number":step.get("number"),"name":step.get("name"),
                      "status":step.get("status"),"conclusion":step.get("conclusion")}
                     for step in record.get("steps",[])],
        }
        evidence_name=evidence_artifact_name(name,run_number,unit["run_attempt"])
        try:
            artifact=find_exact_artifact(artifacts,evidence_name)
        except Exception as error:
            artifact=None
            unit["evidence_validation"]={"status":"invalid","errors":[str(error)]}
        if artifact is None and "evidence_validation" not in unit:
            unit["evidence_validation"]={"status":"missing","errors":["job evidence artifact is missing or expired"]}
        elif artifact is not None:
            unit["evidence_artifact"]={
                "name":artifact["name"],"id":artifact["id"],"digest":artifact.get("digest"),
                "size_bytes":artifact.get("size_in_bytes"),"expired":bool(artifact.get("expired")),
            }
            artifact_record,validation=check_producer_artifact(
                repo,sha,run_id,run_number,suite,unit,artifact,"job-evidence",evidence_name,token,out
            )
            unit["evidence_validation"]=validation
            if artifact_record and validation.get("status")=="verified":
                unit["provenance"]=artifact_record.get("producer_provenance")
        jobs[name]=unit

    # Verify additional immutable outputs from the selected producer attempts.
    for name,role in (("skills-integrity","skills-installation-bundle"),("app-quality","tested-application-build"),("kge-core","knowledge-graph-snapshot")):
        unit=jobs[name]
        if unit.get("conclusion")!="success":
            unit["role_artifact_validation"]={"status":"not-eligible","errors":["producer job did not succeed"]}
            continue
        attempt=unit.get("run_attempt")
        if not attempt:
            unit["role_artifact_validation"]={"status":"missing","errors":["producer attempt missing"]}
            continue
        if name=="skills-integrity":
            expected=role_artifact_name("skills-bundle",run_number,int(attempt))
        elif name=="app-quality":
            expected=role_artifact_name("app-dist",run_number,int(attempt))
        else:
            expected=kge_artifact_name(run_id,int(attempt))
        try:
            artifact=find_exact_artifact(artifacts,expected)
            record,validation=check_producer_artifact(
                repo,sha,run_id,run_number,suite,unit,artifact,role,expected,token,out
            )
            unit["role_artifact"]=record
            unit["role_artifact_validation"]=validation
            if record and validation.get("status")=="verified":
                unit["role_provenance"]=record.get("producer_provenance")
        except Exception as error:
            unit["role_artifact_validation"]={"status":"invalid","errors":[str(error)]}

    candidate_unit=jobs["candidate-validation"]
    candidate=None
    if candidate_unit.get("evidence_validation",{}).get("status")=="verified":
        candidate_evidence_dir=out/"units"/"candidate-validation"/"artifacts"/"job-evidence"
        report_path=candidate_evidence_dir/"artifacts"/"skills-audit"/"candidate-verification.json"
        if not report_path.is_file():
            report_path=candidate_evidence_dir/"candidate-verification.json"
        manifest_path=candidate_evidence_dir/"artifacts"/"skills-audit"/"pages-artifact-manifest.txt"
        if not manifest_path.is_file():
            manifest_path=candidate_evidence_dir/"pages-artifact-manifest.txt"
        try:
            report=json.loads(report_path.read_text(encoding="utf-8"))
            manifest_text=manifest_path.read_text(encoding="utf-8")
            manifest_values={}
            for line in manifest_text.splitlines():
                if "=" in line:
                    key,value=line.split("=",1)
                    if key in manifest_values: raise ValueError("duplicate candidate manifest field: "+key)
                    manifest_values[key]=value
            artifact_id=report.get("artifact_id")
            candidate_metadata=find_artifact_by_id(artifacts,artifact_id)
            if candidate_metadata is None or candidate_metadata.get("expired"):
                raise ValueError("candidate artifact ID is absent, ambiguous or expired")
            if candidate_metadata.get("name")!=report.get("artifact_name"):
                raise ValueError("candidate artifact name differs from report")
            if candidate_metadata.get("digest")!=report.get("artifact_digest"):
                raise ValueError("candidate artifact digest differs from report")
            if report.get("schema")!=2 or report.get("status")!="verified":
                raise ValueError("candidate verification report schema/status is invalid")
            if report.get("repository")!=repo or report.get("commit_sha")!=sha or report.get("audit_run_id")!=run_id:
                raise ValueError("candidate report repository/SHA/run identity mismatch")
            if report.get("candidate_validation_job_id")!=candidate_unit.get("job_id"):
                raise ValueError("candidate validation job ID differs from selected job")
            if report.get("candidate_validation_attempt")!=candidate_unit.get("run_attempt"):
                raise ValueError("candidate validation attempt differs from selected job")
            expected_candidate_name=candidate_artifact_name(run_number,int(candidate_unit["run_attempt"]))
            if report.get("artifact_name")!=expected_candidate_name:
                raise ValueError("candidate artifact name does not match candidate-validation producer attempt")
            source_build=report.get("source_app_build")
            app_unit=jobs["app-quality"]
            app_artifact=app_unit.get("role_artifact") or {}
            if not isinstance(source_build,dict):
                raise ValueError("candidate report is missing source app-quality provenance")
            expected_source={
                "repository":repo,"commit_sha":sha,"run_id":run_id,
                "job_id":app_unit.get("job_id"),"job_name":"app-quality",
                "run_attempt":app_unit.get("run_attempt"),
                "artifact_id":app_artifact.get("id"),"artifact_name":app_artifact.get("name"),
                "artifact_digest":app_artifact.get("digest"),
            }
            for key,value in expected_source.items():
                if source_build.get(key)!=value:
                    raise ValueError("candidate source app-quality provenance mismatch: "+key)
            if manifest_values.get("MANIFEST_SHA256")!=report.get("manifest_sha256"):
                raise ValueError("candidate manifest SHA does not match verification report")
            if manifest_values.get("candidate_artifact_id")!=str(artifact_id):
                raise ValueError("candidate artifact ID in manifest differs from verification report")
            if source_build.get("run_attempt")!=jobs["app-quality"].get("run_attempt"):
                raise ValueError("candidate source dist was not produced by the selected app-quality attempt")
            candidate_stage=Path(tempfile.mkdtemp(prefix="pps-pages-candidate-stage-"))
            candidate_zip=candidate_stage/"candidate.zip"
            extracted=candidate_stage/"candidate"
            try:
                download_artifact_to(candidate_metadata["archive_download_url"],token,candidate_zip,timeout=180)
                actual="sha256:"+digest_file(candidate_zip)
                if actual!=candidate_metadata.get("digest"): raise ValueError("candidate ZIP digest mismatch")
                verify_archive(
                    candidate_zip,actual,sha,run_id,int(candidate_unit["run_attempt"]),
                    str(report.get("manifest_sha256")),extracted,
                    producer_job_id=int(candidate_unit["job_id"]),producer_job_name="candidate-validation",
                    suite=suite,source_app_build=source_build,require_schema2=True,
                )
            finally:
                shutil.rmtree(candidate_stage,ignore_errors=True)
            shutil.copy2(report_path,out/"candidate-verification.json")
            shutil.copy2(manifest_path,out/"pages-artifact-manifest.txt")
            skills_dir=out/"artifacts"/"skills-audit"
            skills_dir.mkdir(parents=True,exist_ok=True)
            shutil.copy2(report_path,skills_dir/"candidate-verification.json")
            shutil.copy2(manifest_path,skills_dir/"pages-artifact-manifest.txt")
            candidate={
                "status":"verified","repository":repo,"commit_sha":sha,"run_id":run_id,
                "job_id":candidate_unit["job_id"],"run_attempt":candidate_unit["run_attempt"],
                "producer_job_status":candidate_unit.get("status"),
                "producer_job_conclusion":candidate_unit.get("conclusion"),
                "eligible":candidate_unit.get("conclusion")=="success",
                "artifact":{"id":candidate_metadata["id"],"name":candidate_metadata["name"],"digest":candidate_metadata["digest"],"expired":False},
                "manifest_sha256":report["manifest_sha256"],"source_app_build":source_build,
                "verification":report.get("verification"),
                "note":None if candidate_unit.get("conclusion")=="success" else "Candidate ZIP and manifest verified, but candidate-validation job did not conclude successfully; approval eligibility remains blocked.",
            }
        except Exception as error:
            candidate={"status":"invalid","errors":[str(error)]}
    else:
        candidate={"status":"not-created","reason":"candidate-validation did not publish a verifiable job-evidence artifact containing candidate records"}

    required_ok=all(
        jobs[name].get("conclusion")=="success" and
        jobs[name].get("evidence_validation",{}).get("status")=="verified"
        for name in REQUIRED_UNITS
    )
    roles_ok=all(
        jobs[name].get("role_artifact_validation",{}).get("status")=="verified"
        for name in ("skills-integrity","app-quality","kge-core")
    )
    complete= suite=="full" and required_ok and roles_ok
    approval_event=event in ("push","workflow_dispatch") and run.get("head_branch")=="main" and ref=="refs/heads/main"
    candidate_eligible=bool(
        complete and not (suite!="full") and approval_event and
        candidate and candidate.get("status")=="verified" and
        candidate_unit.get("conclusion")=="success" and
        candidate_unit.get("evidence_validation",{}).get("status")=="verified"
    )
    finalizer_record=selected.get("finalize-review")
    index={
        "schema":2,
        "identity":{
            "repository":repo,"commit_sha":sha,"run_id":run_id,"run_number":run_number,
            "latest_run_attempt":latest_attempt,"event":event,"ref":ref,"suite":suite,
            "diagnostic_only":suite!="full",
            **workflow_identity,
        },
        "jobs":jobs,
        "candidate":candidate,
        "candidate_manifest_sha256":candidate.get("manifest_sha256") if candidate and candidate.get("status")=="verified" else None,
        "candidate_artifact_digest":candidate.get("artifact",{}).get("digest") if candidate and candidate.get("status")=="verified" else None,
        "complete_audit":bool(complete),
        "candidate_eligible":candidate_eligible,
        "artifacts":artifact_inventory,
        "attempt_metadata":attempt_metadata,
        "carried_forward_jobs":carried_forward_summary,
        "attempt_history":{name:[
            {"job_id":int(item["id"]),"run_attempt":int(item["run_attempt"]),
             "status":item.get("status"),"conclusion":item.get("conclusion")}
            for item in jobs_by_attempt if item.get("name")==name
        ] for name in ALL_UNITS+("finalize-review",)},
        "attempt_job_records":[
            {"name":item.get("name"),"id":int(item.get("id")),"run_attempt":int(item.get("run_attempt")),
             "status":item.get("status"),"conclusion":item.get("conclusion")}
            for item in jobs_by_attempt if item.get("name") in ALL_UNITS+("finalize-review",)
        ],
        "finalizer":{
            "job_id":int(finalizer_record["id"]) if finalizer_record else None,
            "run_attempt":int(finalizer_record["run_attempt"]) if finalizer_record else latest_attempt,
            "conclusion":finalizer_record.get("conclusion") if finalizer_record else None,
        },
        "limitations":[
            "Jobs omitted from a GitHub re-run retain the newest recorded result from an earlier attempt.",
            "A newer failed, cancelled or skipped record always shadows an earlier successful record.",
            "All selected unit evidence is bound to this repository, commit SHA and workflow run ID; producer attempts may differ."
        ],
    }
    index_path=out/"audit-evidence-index.json"
    index_path.write_text(json.dumps(index,indent=2)+"\n",encoding="utf-8")
    skills_dir=out/"artifacts"/"skills-audit"
    skills_dir.mkdir(parents=True,exist_ok=True)
    shutil.copy2(index_path,skills_dir/"audit-evidence-index.json")
    summary={
        "complete_audit":complete,"candidate_eligible":candidate_eligible,
        "diagnostic_only":suite!="full","selected_attempts":{name:unit.get("run_attempt") for name,unit in jobs.items()},
        "failed_jobs":[name for name,unit in jobs.items() if unit.get("conclusion") not in ("success","skipped")],
        "invalid_evidence":[name for name,unit in jobs.items() if unit.get("evidence_validation",{}).get("status") not in ("verified","missing")],
    }
    (out/"collection-summary.json").write_text(json.dumps(summary,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(summary,indent=2))
    # A failed unit must not make evidence collection fail; invalid identity/evidence is captured
    # as a blocking state in the index. A malformed run identity or unreadable API still fails.
    return 0


if __name__=="__main__":
    main()
