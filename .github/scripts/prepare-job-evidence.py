#!/usr/bin/env python3
"""Create deterministic per-job summary evidence without masking the test result."""
import json
import os
from datetime import datetime,timezone
from pathlib import Path

job=os.environ["GITHUB_JOB"]
root=Path(os.environ.get("SYSTEM_JOB_EVIDENCE_ROOT","artifacts/job-evidence"))
root.mkdir(parents=True,exist_ok=True)
try:
    steps=json.loads(os.environ.get("SYSTEM_STEP_OUTCOMES","{}"))
except json.JSONDecodeError as error:
    raise SystemExit("BLOCKED: job step outcomes are not valid JSON: "+str(error))
outcomes=[]
if isinstance(steps,dict):
    for key,value in steps.items():
        if not isinstance(value,dict):continue
        outcomes.append({
            "id":key,"outcome":value.get("outcome","unknown"),
            "conclusion":value.get("conclusion","unknown"),
            "outputs_present":bool(value.get("outputs")),
        })
result={
    "schema":1,
    "repository":os.environ["GITHUB_REPOSITORY"],
    "commit_sha":os.environ["GITHUB_SHA"],
    "run_id":int(os.environ["GITHUB_RUN_ID"]),
    "run_number":int(os.environ["GITHUB_RUN_NUMBER"]),
    "run_attempt":int(os.environ["GITHUB_RUN_ATTEMPT"]),
    "job_name":job,
    "suite":os.environ.get("SYSTEM_SUITE","full"),
    "diagnostic_only":os.environ.get("SYSTEM_SUITE","full")!="full",
    "generated_at":datetime.now(timezone.utc).isoformat().replace("+00:00","Z"),
    "steps":outcomes,
    "failed_steps":[item["id"] for item in outcomes if item["outcome"]=="failure" or item["conclusion"]=="failure"],
    "cancelled_steps":[item["id"] for item in outcomes if item["outcome"]=="cancelled" or item["conclusion"]=="cancelled"],
    "skipped_steps":[item["id"] for item in outcomes if item["outcome"]=="skipped" or item["conclusion"]=="skipped"],
}
(root/"job-result.json").write_text(json.dumps(result,indent=2)+"\n",encoding="utf-8")
print("JOB_EVIDENCE_SUMMARY "+str(root/"job-result.json"))
