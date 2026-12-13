#!/usr/bin/env python3
"""Fail-closed GitHub Pages candidate preflight; Environment is the sole human approval gate."""
from __future__ import annotations
import argparse, hashlib, json, os, re, stat, sys, tempfile, urllib.request, zipfile
from pathlib import Path, PurePosixPath
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE))
from github_artifact_download import download_artifact_to
from verify_candidate_archive import verify_archive

REPO="rc3dl/P.P.S"
OWNER="rc3dl"
ENVIRONMENT="github-pages"
PAGES_URL="https://rc3dl.github.io/P.P.S/"
SHA_RE=re.compile(r"^[0-9a-f]{40}$")
DIGEST_RE=re.compile(r"^sha256:[0-9a-f]{64}$")
MAX_ZIP_ENTRIES=30000
MAX_ZIP_EXPANDED=1536*1024*1024

def api_root():
    return (os.environ.get("GITHUB_API_URL") or "https://api.github.com").rstrip("/")

def api_get(path,token):
    url=path if path.startswith("https://") else api_root()+path
    request=urllib.request.Request(url,headers={
        "Accept":"application/vnd.github+json","Authorization":"Bearer "+token,
        "X-GitHub-Api-Version":"2022-11-28","User-Agent":"pps-pages-preflight"})
    with urllib.request.urlopen(request,timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))

def api_list(path,token,key):
    items=[]
    for page in range(1,1001):
        separator="&" if "?" in path else "?"
        response=api_get(path+separator+f"per_page=100&page={page}",token)
        batch=response if isinstance(response,list) else response.get(key) if isinstance(response,dict) else None
        if not isinstance(batch,list):
            raise RuntimeError("BLOCKED: invalid GitHub API pagination response for "+key)
        items.extend(batch)
        if len(batch)<100:return items
    raise RuntimeError("BLOCKED: GitHub API pagination exceeded its safety limit for "+key)

def sha256_bytes(value):
    return hashlib.sha256(value).hexdigest()

def sha256_file(path):
    digest=hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda:stream.read(1024*1024),b""):digest.update(chunk)
    return digest.hexdigest()

def safe_zip_inventory(archive):
    members={}
    total=0
    for info in archive.infolist():
        name=info.filename
        if not name or "\\" in name or "\x00" in name or re.match(r"^[A-Za-z]:",name):
            raise ValueError("unsafe ZIP member path: "+repr(name))
        relative=PurePosixPath(name)
        if relative.is_absolute() or any(part in ("",".","..") for part in relative.parts):
            raise ValueError("ZIP path traversal rejected: "+name)
        normalized=relative.as_posix().rstrip("/")
        if not normalized:raise ValueError("empty ZIP member path rejected")
        if info.is_dir():continue
        if normalized in members:raise ValueError("duplicate ZIP member rejected: "+normalized)
        mode=(info.external_attr>>16)&0xFFFF
        if stat.S_ISLNK(mode) or info.flag_bits&1:raise ValueError("symlink/encrypted ZIP member rejected: "+normalized)
        if info.file_size<0:raise ValueError("negative ZIP member size rejected")
        total+=info.file_size
        if len(members)>=MAX_ZIP_ENTRIES or total>MAX_ZIP_EXPANDED:
            raise ValueError("ZIP expanded inventory exceeds safety limits")
        members[normalized]=info
    return members

def verify_review_packet(path,expected_digest,expected_sha,run_id,run_number,run_attempt,
                         candidate_id,candidate_digest,candidate_manifest_sha):
    if not DIGEST_RE.fullmatch(expected_digest):raise ValueError("review packet digest format invalid")
    if "sha256:"+sha256_file(path)!=expected_digest:
        raise ValueError("review packet ZIP digest does not match GitHub artifact metadata")
    with zipfile.ZipFile(path) as archive:
        members=safe_zip_inventory(archive)
        manifest_name="gpt6-review-manifest.json"
        if manifest_name not in members:raise ValueError("review packet manifest is missing")
        manifest=json.loads(archive.read(members[manifest_name]).decode("utf-8"))
        if (manifest.get("schema")!=2 or manifest.get("repository")!=REPO or
            manifest.get("commit_sha")!=expected_sha or manifest.get("run_id")!=run_id or
            manifest.get("run_number")!=run_number or manifest.get("run_attempt")!=run_attempt or
            manifest.get("suite")!="full" or manifest.get("diagnostic_only") is not False or
            manifest.get("complete_audit") is not True or manifest.get("candidate_eligible") is not True):
            raise ValueError("review packet manifest is not bound to the exact complete audited candidate")
        listed={}
        for item in manifest.get("files",[]):
            if not isinstance(item,dict):raise ValueError("malformed review packet file inventory")
            name=item.get("path")
            if not isinstance(name,str) or name in listed or name==manifest_name:
                raise ValueError("invalid/duplicate review packet file path")
            safe=PurePosixPath(name)
            if safe.is_absolute() or any(p in ("",".","..") for p in safe.parts) or "\\" in name:
                raise ValueError("unsafe review packet manifest path")
            listed[name]=item
        if set(members)-{manifest_name}!=set(listed):
            raise ValueError("review packet ZIP inventory differs from its manifest")
        for name,item in listed.items():
            value=archive.read(members[name])
            if item.get("bytes")!=len(value) or item.get("sha256")!=sha256_bytes(value):
                raise ValueError("review packet file hash/size mismatch: "+name)
        report_name="evidence/artifacts/skills-audit/candidate-verification.json"
        manifest_text_name="evidence/artifacts/skills-audit/pages-artifact-manifest.txt"
        if report_name not in members or manifest_text_name not in members:
            raise ValueError("review packet lacks canonical candidate verification evidence")
        report=json.loads(archive.read(members[report_name]).decode("utf-8"))
        if (report.get("status")!="verified" or report.get("repository")!=REPO or
            report.get("commit_sha")!=expected_sha or report.get("audit_run_id")!=run_id or
            report.get("artifact_id")!=candidate_id or report.get("artifact_digest")!=candidate_digest or
            report.get("manifest_sha256")!=candidate_manifest_sha):
            raise ValueError("review packet candidate report does not match selected candidate")
        values={}
        for line in archive.read(members[manifest_text_name]).decode("utf-8").splitlines():
            if "=" in line:
                key,value=line.split("=",1)
                if key in values:raise ValueError("duplicate candidate manifest key: "+key)
                values[key]=value
        for key,value in {
            "MANIFEST_SHA256":candidate_manifest_sha,
            "candidate_artifact_id":str(candidate_id),
            "candidate_artifact_digest":candidate_digest,
            "candidate_verified_sha":expected_sha,
            "candidate_verified_run_id":str(run_id),
        }.items():
            if values.get(key)!=value:raise ValueError("review packet candidate manifest mismatch: "+key)
    return manifest

def validate_pages_config(pages):
    if pages.get("build_type")!="workflow":
        raise ValueError("GitHub Pages source must be GitHub Actions (build_type=workflow)")
    if pages.get("html_url","").rstrip("/")+"/"!=PAGES_URL:
        raise ValueError("GitHub Pages URL does not match project site")
    return {"build_type":pages["build_type"],"html_url":pages["html_url"]}

def validate_environment_config(environment,branch_policies):
    if environment.get("name")!=ENVIRONMENT:raise ValueError("required GitHub Pages Environment is missing")
    if environment.get("can_admins_bypass") is not False:
        raise ValueError("GitHub Pages Environment must disable administrator bypass")
    rules=[r for r in (environment.get("protection_rules") or []) if r.get("type")=="required_reviewers"]
    if len(rules)!=1:raise ValueError("Environment must have exactly one required-reviewers rule")
    reviewers={(x.get("reviewer") or {}).get("login","").lower()
               for x in rules[0].get("reviewers",[]) if x.get("type")=="User"}
    if OWNER not in reviewers:raise ValueError("Environment must require review by "+OWNER)
    policy=environment.get("deployment_branch_policy") or {}
    if policy.get("custom_branch_policies") is not True:
        raise ValueError("Environment must restrict deployments to explicit branch allowlist")
    allowed={x.get("name") for x in branch_policies}
    if allowed!={"main"}:raise ValueError("Environment branch allowlist must contain only main")
    return {"reviewers":sorted(reviewers),"allowed_branches":sorted(allowed),"admin_bypass":False}

def ensure_no_prior_deployment(deployments):
    if deployments:
        raise ValueError("duplicate deployment blocked: existing Pages deployment "+str(deployments[0].get("id","unknown")))
    return True

def verify_index_assets(site_dir):
    index=Path(site_dir)/"index.html"
    if not index.is_file() or not (Path(site_dir)/".nojekyll").is_file():
        raise ValueError("candidate missing index.html or .nojekyll")
    html=index.read_text(encoding="utf-8")
    urls=re.findall(r'(?:src|href)="([^"]+)"',html)
    scripts,styles=[],[]
    for url in urls:
        if url.startswith(("https://","http://","data:","mailto:","#")):continue
        if not url.startswith("/P.P.S/"):raise ValueError("local Pages resource not rooted at /P.P.S/: "+url)
        relative=url[len("/P.P.S/"):]
        if not (Path(site_dir)/Path(*PurePosixPath(relative).parts)).is_file():
            raise ValueError("candidate HTML references missing local resource: "+url)
        if url.endswith(".js"):scripts.append(url)
        if url.endswith(".css"):styles.append(url)
    if not scripts or not styles:raise ValueError("candidate HTML must reference JS and CSS bundles")
    if not (Path(site_dir)/"pps-mark.svg").is_file():raise ValueError("candidate favicon missing")
    return {"html":True,"nojekyll":True,"script_bundles":scripts,"style_bundles":styles}

def review_packet_artifact_name(run_number,run_attempt):
    suffix=f"-attempt-{run_attempt}" if int(run_attempt)>1 else ""
    return f"pps-gpt6-review-packet-{int(run_number)}"+suffix

def extract_candidate_identity(review_zip):
    with zipfile.ZipFile(review_zip) as archive:
        members=safe_zip_inventory(archive)
        report_name="evidence/artifacts/skills-audit/candidate-verification.json"
        if report_name not in members:
            raise ValueError("review packet lacks canonical candidate verification evidence")
        report=json.loads(archive.read(members[report_name]).decode("utf-8"))
        required=("artifact_id","artifact_digest","manifest_sha256","artifact_name",
                  "candidate_validation_job_id","candidate_validation_attempt",
                  "candidate_validation_job_name","source_app_build")
        if any(key not in report for key in required):
            raise ValueError("candidate verification report lacks required producer provenance")
        if (report.get("status")!="verified" or report.get("repository")!=REPO or
            report.get("schema")!=2 or report.get("candidate_validation_job_name")!="candidate-validation"):
            raise ValueError("review packet candidate report is not a verified schema-2 candidate")
        if type(report.get("artifact_id")) is not int or report["artifact_id"]<1:
            raise ValueError("candidate artifact ID in review packet is invalid")
        if type(report.get("candidate_validation_job_id")) is not int or report["candidate_validation_job_id"]<1:
            raise ValueError("candidate producer job ID in review packet is invalid")
        if type(report.get("candidate_validation_attempt")) is not int or report["candidate_validation_attempt"]<1:
            raise ValueError("candidate producer attempt in review packet is invalid")
        if not DIGEST_RE.fullmatch(str(report.get("artifact_digest",""))):
            raise ValueError("candidate artifact digest in review packet is invalid")
        if not re.fullmatch(r"[0-9a-f]{64}",str(report.get("manifest_sha256",""))):
            raise ValueError("candidate manifest digest in review packet is invalid")
        return report

def validate_candidate_audit_binding(report,audit,sha,run_id):
    expected={"commit_sha":sha,"audit_run_id":run_id,
        "audit_run_number":audit.get("run_number"),"audit_run_attempt":audit.get("run_attempt")}
    for key,value in expected.items():
        if report.get(key)!=value:
            raise ValueError("candidate verification report audit binding mismatch: "+key)
    return True

def run_preflight(args):
    token=os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:raise ValueError("GITHUB_TOKEN with contents/actions/pages/deployments read permissions required")
    if os.environ.get("GITHUB_REPOSITORY")!=REPO:raise ValueError("workflow is not exact P.P.S repository")
    if os.environ.get("GITHUB_REF")!="refs/heads/main":raise ValueError("workflow only allowed from refs/heads/main")
    if os.environ.get("GITHUB_SHA")!=args.sha:raise ValueError("workflow SHA differs from selected candidate SHA")
    if not SHA_RE.fullmatch(args.sha):raise ValueError("candidate SHA must be lowercase 40-character commit SHA")
    if not DIGEST_RE.fullmatch(args.artifact_digest):raise ValueError("candidate digest must be GitHub sha256 digest")
    if args.audit_run_id<1 or args.artifact_id<1:raise ValueError("audit run ID and artifact ID must be positive")
    main_ref=api_get(f"/repos/{REPO}/git/ref/heads/main",token)
    main_sha=main_ref.get("object",{}).get("sha")
    if main_sha!=args.sha:raise ValueError("candidate SHA is no longer current main HEAD")

    audit=api_get(f"/repos/{REPO}/actions/runs/{args.audit_run_id}",token)
    if (audit.get("head_sha")!=args.sha or audit.get("head_branch")!="main" or
        audit.get("status")!="completed" or audit.get("conclusion")!="success" or
        audit.get("path")!=".github/workflows/skills-audit.yml" or
        audit.get("event") not in ("push","workflow_dispatch") or audit.get("run_attempt",0)<1):
        raise ValueError("audit is not successful full Skills run for exact main SHA")

    artifacts=api_list(f"/repos/{REPO}/actions/runs/{args.audit_run_id}/artifacts",token,"artifacts")
    packet_name=review_packet_artifact_name(audit["run_number"],audit["run_attempt"])
    packet_matches=[x for x in artifacts if x.get("name")==packet_name]
    if len(packet_matches)!=1:raise ValueError("exact GPT-6 review packet is missing or ambiguous")
    packet=packet_matches[0]
    if (packet.get("expired") is not False or packet.get("workflow_run",{}).get("id")!=args.audit_run_id
        or not packet.get("archive_download_url") or not DIGEST_RE.fullmatch(str(packet.get("digest","")))):
        raise ValueError("review packet metadata is not bound to the selected audit run")

    temporary=tempfile.TemporaryDirectory(prefix="pps-pages-preflight-")
    temp_root=Path(temporary.name)
    review_zip=temp_root/"review-packet.zip"
    download_artifact_to(packet["archive_download_url"],token,review_zip,timeout=240)
    report=extract_candidate_identity(review_zip)
    validate_candidate_audit_binding(report,audit,args.sha,args.audit_run_id)
    if report.get("artifact_id")!=args.artifact_id or report.get("artifact_digest")!=args.artifact_digest:
        raise ValueError("dispatch candidate identity differs from the exact review packet")

    candidate_matches=[x for x in artifacts if str(x.get("id"))==str(args.artifact_id)]
    if len(candidate_matches)!=1:raise ValueError("candidate artifact ID missing or ambiguous")
    candidate=candidate_matches[0]
    if (candidate.get("expired") is not False or candidate.get("digest")!=args.artifact_digest or
        candidate.get("name")!=report["artifact_name"] or
        candidate.get("workflow_run",{}).get("id")!=args.audit_run_id or not candidate.get("archive_download_url")):
        raise ValueError("candidate artifact metadata differs from exact review packet identity")

    review_manifest=verify_review_packet(review_zip,packet["digest"],args.sha,args.audit_run_id,
        int(audit["run_number"]),int(audit["run_attempt"]),args.artifact_id,args.artifact_digest,
        report["manifest_sha256"])

    pages=validate_pages_config(api_get(f"/repos/{REPO}/pages",token))
    environment=api_get(f"/repos/{REPO}/environments/{ENVIRONMENT}",token)
    policies=api_list(f"/repos/{REPO}/environments/{ENVIRONMENT}/deployment-branch-policies",token,"branch_policies")
    protection=validate_environment_config(environment,policies)
    deployments=api_list(f"/repos/{REPO}/deployments?sha={args.sha}&environment={ENVIRONMENT}",token,"deployments")
    ensure_no_prior_deployment(deployments)

    site_dir=Path(args.site_dir).resolve()
    site_dir.mkdir(parents=True,exist_ok=True)
    if any(site_dir.iterdir()):raise ValueError("verified candidate extraction directory must be empty")
    candidate_zip=temp_root/"candidate.zip"
    download_artifact_to(candidate["archive_download_url"],token,candidate_zip,timeout=180)
    source_build=report["source_app_build"]
    verify_archive(candidate_zip,args.artifact_digest,args.sha,args.audit_run_id,
        int(report["candidate_validation_attempt"]),report["manifest_sha256"],site_dir,
        producer_job_id=int(report["candidate_validation_job_id"]),
        producer_job_name="candidate-validation",suite="full",
        source_app_build=source_build,require_schema2=True)
    assets=verify_index_assets(site_dir)

    latest_main=api_get(f"/repos/{REPO}/git/ref/heads/main",token).get("object",{}).get("sha")
    if latest_main!=args.sha:raise ValueError("main moved during preflight; candidate is no longer current HEAD")
    receipt={
        "schema":1,"status":"preflight_passed","phase":args.phase,"repository":REPO,"branch":"main",
        "candidate_sha":args.sha,"main_sha_at_validation":latest_main,
        "audit":{"run_id":args.audit_run_id,"run_number":audit["run_number"],
            "run_attempt":audit["run_attempt"],"workflow":audit["path"],"conclusion":audit["conclusion"]},
        "candidate":{"artifact_id":args.artifact_id,"artifact_name":candidate["name"],
            "artifact_digest":args.artifact_digest,"manifest_sha256":report["manifest_sha256"],
            "producer_job_id":int(report["candidate_validation_job_id"]),
            "producer_attempt":int(report["candidate_validation_attempt"]),"source_app_build":source_build},
        "review_packet":{"artifact_id":int(packet["id"]),"artifact_name":packet["name"],
            "artifact_digest":packet["digest"],"manifest_packet_sha256":review_manifest["packet_sha256"]},
        "human_approval":{"mechanism":"GitHub Environment","environment":ENVIRONMENT,
            "required_reviewer":"rc3dl","approval_status":"required-before-publish"},
        "pages":pages,"environment":protection,
        "deployment_history":{"existing_for_sha":0,"duplicate_guard":"passed"},
        "site_assets":assets,"deployment_triggered":False}
    temporary.cleanup()
    return receipt

def main(argv=None):
    parser=argparse.ArgumentParser()
    parser.add_argument("--sha",required=True)
    parser.add_argument("--audit-run-id",required=True,type=int)
    parser.add_argument("--artifact-id",required=True,type=int)
    parser.add_argument("--artifact-digest",required=True)
    parser.add_argument("--phase",choices=("preflight","publish"),required=True)
    parser.add_argument("--site-dir",required=True)
    parser.add_argument("--receipt",required=True)
    parser.add_argument("--github-output")
    args=parser.parse_args(argv)
    receipt_path=Path(args.receipt)
    try:receipt=run_preflight(args)
    except Exception as error:
        receipt={"schema":1,"status":"blocked","phase":args.phase,"repository":REPO,
            "candidate_sha":args.sha,"audit_run_id":args.audit_run_id,
            "candidate_artifact_id":args.artifact_id,"candidate_artifact_digest":args.artifact_digest,
            "reason":str(error),"deployment_triggered":False}
        receipt_path.parent.mkdir(parents=True,exist_ok=True)
        receipt_path.write_text(json.dumps(receipt,indent=2)+"\n",encoding="utf-8")
        print("BLOCKED: "+str(error),file=sys.stderr)
        return 1
    receipt_path.parent.mkdir(parents=True,exist_ok=True)
    receipt_path.write_text(json.dumps(receipt,indent=2)+"\n",encoding="utf-8")
    if args.github_output:
        with Path(args.github_output).open("a",encoding="utf-8") as output:
            output.write("candidate_sha="+args.sha+"\n")
            output.write("candidate_artifact_id="+str(args.artifact_id)+"\n")
            output.write("candidate_artifact_digest="+args.artifact_digest+"\n")
            output.write("receipt_status=preflight_passed\n")
    print("PASS: exact candidate, review packet, Pages config, Environment protections and duplicate guard verified")
    print("No GitHub Pages deployment has been triggered.")
    return 0

if __name__=="__main__":sys.exit(main())
