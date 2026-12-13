#!/usr/bin/env python3
"""Record the immutable GitHub Actions artifact digest for the GPT-6 review packet."""
import json
import os
import urllib.request
from pathlib import Path

repo = os.environ["GITHUB_REPOSITORY"]
run_id = os.environ["GITHUB_RUN_ID"]
run_number = os.environ["GITHUB_RUN_NUMBER"]
token = os.environ["GITHUB_TOKEN"]
url = f"https://api.github.com/repos/{repo}/actions/runs/{run_id}/artifacts?per_page=100"
request = urllib.request.Request(url, headers={
    "Accept": "application/vnd.github+json",
    "Authorization": "Bearer " + token,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "pps-artifact-digest-capture",
})
with urllib.request.urlopen(request, timeout=30) as response:
    artifacts = json.loads(response.read().decode("utf-8")).get("artifacts", [])
expected = f"pps-pages-candidate-{run_number}"
candidate = next((item for item in artifacts if item.get("name") == expected and not item.get("expired")), None)
if not candidate or not str(candidate.get("digest", "")).startswith("sha256:"):
    raise SystemExit("BLOCKED: uploaded Pages candidate or GitHub SHA-256 artifact digest is missing")
path = Path("artifacts/skills-audit/pages-artifact-manifest.txt")
with path.open("a", encoding="utf-8") as stream:
    stream.write("candidate_artifact_digest=" + candidate["digest"] + "\n")
    stream.write("candidate_artifact_id=" + str(candidate["id"]) + "\n")
print("Captured immutable GitHub artifact digest: " + candidate["digest"])
