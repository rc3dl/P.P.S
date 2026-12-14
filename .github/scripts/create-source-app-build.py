#!/usr/bin/env python3
"""Bind candidate-validation to the exact app-build artifact selected by workflow dependencies."""
import json
import os
from pathlib import Path

required=(
    "APP_BUILD_PRODUCER_JOB_ID","APP_BUILD_PRODUCER_ATTEMPT","APP_BUILD_ARTIFACT_ID",
    "APP_BUILD_ARTIFACT_NAME","APP_BUILD_ARTIFACT_DIGEST",
)
missing=[name for name in required if not os.environ.get(name)]
if missing:
    raise SystemExit("BLOCKED: missing app-build producer outputs: "+", ".join(missing))
record={
    "repository":os.environ["GITHUB_REPOSITORY"],
    "commit_sha":os.environ["GITHUB_SHA"],
    "run_id":int(os.environ["GITHUB_RUN_ID"]),
    "job_id":int(os.environ["APP_BUILD_PRODUCER_JOB_ID"]),
    "job_name":"app-build",
    "run_attempt":int(os.environ["APP_BUILD_PRODUCER_ATTEMPT"]),
    "artifact_id":int(os.environ["APP_BUILD_ARTIFACT_ID"]),
    "artifact_name":os.environ["APP_BUILD_ARTIFACT_NAME"],
    "artifact_digest":os.environ["APP_BUILD_ARTIFACT_DIGEST"],
}
if not record["artifact_digest"].startswith("sha256:") or len(record["artifact_digest"])!=71:
    raise SystemExit("BLOCKED: app-build artifact digest is malformed")
if record["run_id"]<1 or record["job_id"]<1 or record["run_attempt"]<1 or record["artifact_id"]<1:
    raise SystemExit("BLOCKED: app-build producer ID/attempt is invalid")
target=Path("artifacts/skills-audit/source-app-build.json")
target.parent.mkdir(parents=True,exist_ok=True)
encoded=json.dumps(record,separators=(",",":"),sort_keys=True)
target.write_text(json.dumps(record,indent=2)+"\n",encoding="utf-8")
with open(os.environ["GITHUB_OUTPUT"],"a",encoding="utf-8") as stream:
    stream.write("source_app_build="+encoded+"\n")
print("SOURCE_APP_BUILD "+json.dumps(record,sort_keys=True))
