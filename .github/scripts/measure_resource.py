#!/usr/bin/env python3
"""Measure one CI resource-preparation command and retain an immutable JSONL event."""
from __future__ import annotations
import argparse, datetime as dt, hashlib, importlib.metadata, json, os, platform, subprocess, sys, time
from pathlib import Path

def utc():
    return dt.datetime.now(dt.timezone.utc).isoformat()

def probe(argv):
    try:
        p=subprocess.run(argv,capture_output=True,text=True,timeout=10,check=False)
        return (p.stdout or p.stderr).strip().splitlines()[0][:400] if p.returncode==0 and (p.stdout or p.stderr).strip() else None
    except (OSError, subprocess.SubprocessError, IndexError):
        return None

def digest(path):
    if not path.is_file(): return None
    h=hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda:f.read(1024*1024),b""): h.update(block)
    return h.hexdigest()

def scan(raw):
    p=Path(os.path.expandvars(raw)).expanduser()
    item={"path":str(p),"exists":p.exists(),"bytes":0,"files":0,"directories":0,"error":None}
    if not p.exists(): return item
    if p.is_symlink(): item["error"]="symlink_not_followed"; return item
    try:
        if p.is_file(): item["bytes"]=p.stat().st_size; item["files"]=1; return item
        for root,dirs,files in os.walk(p,followlinks=False):
            dirs[:]=[d for d in dirs if not (Path(root)/d).is_symlink()]
            item["directories"]+=len(dirs)
            for name in files:
                f=Path(root)/name
                try:
                    if f.is_symlink(): continue
                    st=f.stat()
                    if f.is_file(): item["bytes"]+=st.st_size; item["files"]+=1
                except OSError: pass
    except OSError as exc: item["error"]=f"{type(exc).__name__}: {str(exc)[:200]}"
    return item

def workflow_identity():
    active = ".github/workflows/audit-workflow-lint.yml" if "syntax" in (os.environ.get("GITHUB_WORKFLOW") or "").lower() else ".github/workflows/skills-audit.yml"
    commit = probe(["git", "log", "-1", "--format=%H", "HEAD", "--", active])
    blob = probe(["git", "rev-parse", "HEAD:" + active])
    return {"file": active, "commit_sha": commit, "blob_sha": blob}

def versions(resource):
    v={"node":probe(["node","--version"]),"npm":probe(["npm","--version"]),
       "python":probe([sys.executable,"--version"]),"go":probe(["go","version"]),
       "platform":platform.platform()}
    if resource in {"playwright-chromium","node-playwright-chromium"}:
        try:
            package=json.loads(Path("node_modules/@playwright/test/package.json").read_text(encoding="utf-8"))
            v["node_playwright"]=package.get("version")
        except (OSError, json.JSONDecodeError, AttributeError):
            v["node_playwright"]=None
        exe=probe(["node","--input-type=module","-e","import { chromium } from '@playwright/test'; console.log(chromium.executablePath())"])
        v["chromium_executable"]=exe
        v["chromium_version"]=probe([exe,"--version"]) if exe else None
    if resource=="python-playwright":
        try: v["python_playwright"]=importlib.metadata.version("playwright")
        except importlib.metadata.PackageNotFoundError: v["python_playwright"]=None
        exe=probe([sys.executable,"-c","from playwright.sync_api import sync_playwright; p=sync_playwright().start(); print(p.chromium.executable_path); p.stop()"])
        v["python_chromium_executable"]=exe
        v["python_chromium_version"]=probe([exe,"--version"]) if exe else None
    return v

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--resource",required=True); ap.add_argument("--operation",required=True)
    ap.add_argument("--job-name",default=os.environ.get("PPS_JOB_NAME") or os.environ.get("GITHUB_JOB") or "unknown")
    ap.add_argument("--observe",action="append",default=[]); ap.add_argument("--metadata",action="append",default=[])
    ap.add_argument("--output"); ap.add_argument("command",nargs=argparse.REMAINDER)
    a=ap.parse_args(); cmd=list(a.command)
    if cmd and cmd[0]=="--": cmd=cmd[1:]
    if not cmd: ap.error("a command must follow --")
    observations=[]
    for raw in a.observe:
        if "=" not in raw: ap.error("--observe requires NAME=PATH")
        observations.append(tuple(raw.split("=",1)))
    metadata={}
    for raw in a.metadata:
        if "=" not in raw: ap.error("--metadata requires KEY=VALUE")
        k,v=raw.split("=",1); metadata[k.strip()]=v.strip()
    before={k:scan(p) for k,p in observations}
    started_at=utc(); t=time.monotonic()
    try: code=subprocess.run(cmd,check=False).returncode
    except OSError as exc:
        print(f"RESOURCE_COMMAND_ERROR: {exc}",file=sys.stderr); code=127
    duration=round((time.monotonic()-t)*1000); finished_at=utc()
    after={k:scan(p) for k,p in observations}
    paths={}
    for name,b in before.items():
        z=after[name]
        paths[name]={"path":z["path"],"exists_before":b["exists"],"exists_after":z["exists"],
          "bytes_before":b["bytes"],"bytes_after":z["bytes"],"filesystem_delta_bytes":z["bytes"]-b["bytes"],
          "files_before":b["files"],"files_after":z["files"],"directories_after":z["directories"],"scan_error":z["error"] or b["error"]}
    root=Path.cwd()
    workflow_info=workflow_identity()
    event={"schema_version":1,"event_type":"resource_preparation","resource":a.resource,"operation":a.operation,
      "logical_consumer":a.job_name,"physical_job":os.environ.get("GITHUB_JOB") or a.job_name,
      "repository":os.environ.get("GITHUB_REPOSITORY"),"source_sha":os.environ.get("GITHUB_SHA"),
      "workflow_sha":workflow_info["commit_sha"],"workflow_definition_file":workflow_info["file"],
      "workflow_definition_blob_sha":workflow_info["blob_sha"],"run_id":os.environ.get("GITHUB_RUN_ID"),
      "run_number":os.environ.get("GITHUB_RUN_NUMBER"),"run_attempt":os.environ.get("GITHUB_RUN_ATTEMPT"),
      "workflow":os.environ.get("GITHUB_WORKFLOW"),"event":os.environ.get("GITHUB_EVENT_NAME"),
      "runner_os":os.environ.get("RUNNER_OS") or platform.system(),"runner_arch":os.environ.get("RUNNER_ARCH") or platform.machine(),
      "runner_image_os":os.environ.get("ImageOS"),"runner_image_version":os.environ.get("ImageVersion"),
      "started_at":started_at,"finished_at":finished_at,"duration_ms":duration,"exit_code":code,
      "status":"PASSED" if code==0 else "FAILED","command":cmd,"versions":versions(a.resource),
      "dependency_fingerprint":{"package_json_sha256":digest(root/"package.json"),
        "package_lock_present":(root/"package-lock.json").is_file(),"package_lock_sha256":digest(root/"package-lock.json"),
        "npm_shrinkwrap_sha256":digest(root/"npm-shrinkwrap.json")},
      "observed_paths":paths,"metadata":metadata,"download_bytes":None,
      "download_bytes_note":"Filesystem deltas are not network-transfer counters; exact network bytes were not measured."}
    output=Path(a.output) if a.output else Path("artifacts/job-evidence")/a.job_name/"resource-telemetry.jsonl"
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open("a",encoding="utf-8") as f: f.write(json.dumps(event,sort_keys=True)+"\n")
    summary=os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary,"a",encoding="utf-8") as f:
            f.write(f"| {a.resource} | {a.operation} | {a.job_name} | {duration} ms | {event['status']} |\n")
    print(f"RESOURCE_TELEMETRY resource={a.resource} operation={a.operation} job={a.job_name} duration_ms={duration} status={event['status']} record={output}")
    return code

if __name__=="__main__": raise SystemExit(main())
