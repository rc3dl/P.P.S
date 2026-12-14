#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createProvenanceRecord } from "./job-provenance-contract.mjs";

function option(name, fallback = null) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith("--")
    ? process.argv[index + 1]
    : fallback;
}

function sha(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function inventory(root) {
  const files = [];
  function visit(directory, relative) {
    const entries = fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(directory, entry.name);
      const rel = relative ? relative + "/" + entry.name : entry.name;
      const stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) throw new Error("Artifact evidence cannot contain symbolic links: " + rel);
      if (stat.isDirectory()) visit(full, rel);
      else if (stat.isFile() && rel !== "artifact-provenance.json") files.push({ path: rel, bytes: stat.size, sha256: sha(full) });
      else if (!stat.isFile()) throw new Error("Artifact evidence contains a non-regular entry: " + rel);
    }
  }
  visit(root, "");
  return files;
}

function classifyStep(name) {
  if (/^Initialize containers$/i.test(name)) return "service_initialization";
  if (/Set up Node\.js/i.test(name)) return "setup_node";
  if (/Set up Python/i.test(name)) return "setup_python";
  if (/Restore .*cache|npm package cache/i.test(name)) return "cache_restore";
  if (/Download and verify|Download .*artifact|Download.*candidate/i.test(name)) return "artifact_download";
  if (/Upload .*artifact|Upload .*bundle|Upload .*dist|Upload immutable/i.test(name)) return "artifact_upload";
  if (/Prepare shared P\.P\.S Node\.js toolchain/i.test(name)) return "composite_node_toolchain_setup";
  if (/Checkout/i.test(name)) return "checkout";
  if (/Measure/i.test(name)) return "measured_resource_command";
  return "other";
}

function buildStepTelemetry(job) {
  const steps = Array.isArray(job.steps) ? job.steps : [];
  const categoryTotals = {};
  const records = steps.map((step) => {
    const started = step.started_at ? Date.parse(step.started_at) : NaN;
    const completed = step.completed_at ? Date.parse(step.completed_at) : NaN;
    const duration = Number.isFinite(started) && Number.isFinite(completed) && completed >= started
      ? completed - started
      : null;
    const category = classifyStep(String(step.name || ""));
    if (duration !== null) categoryTotals[category] = (categoryTotals[category] || 0) + duration;
    return {
      number: step.number,
      name: step.name,
      category,
      status: step.status,
      conclusion: step.conclusion,
      started_at: step.started_at || null,
      completed_at: step.completed_at || null,
      duration_ms: duration,
    };
  });
  return {
    source: "GitHub Actions Jobs API step.started_at/completed_at",
    records,
    category_duration_ms: Object.fromEntries(Object.entries(categoryTotals).sort(([a], [b]) => a.localeCompare(b))),
    note: "These are official step wall durations. A composite action appears as its outer step unless GitHub exposes child steps separately; measured command events remain in resource-telemetry.jsonl.",
  };
}

async function githubGet(url, token, label) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "pps-job-provenance",
    },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${label} API ${response.status}`);
  return response.json();
}

async function apiJobs(repo, run, attempt, token, api) {
  const result = [];
  for (let page = 1; page <= 1000; page++) {
    const url = `${api}/repos/${repo}/actions/runs/${run}/attempts/${attempt}/jobs?per_page=100&page=${page}`;
    const data = await githubGet(url, token, "GitHub Jobs");
    if (!Array.isArray(data.jobs)) throw new Error("GitHub Jobs API returned an invalid page");
    result.push(...data.jobs);
    if (data.jobs.length < 100) return result;
  }
  throw new Error("GitHub Jobs API pagination limit exceeded");
}

async function apiArtifacts(repo, run, token, api) {
  const result = [];
  for (let page = 1; page <= 1000; page++) {
    const url = `${api}/repos/${repo}/actions/runs/${run}/artifacts?per_page=100&page=${page}`;
    const data = await githubGet(url, token, "GitHub Artifacts");
    if (!Array.isArray(data.artifacts)) throw new Error("GitHub Artifacts API returned an invalid page");
    result.push(...data.artifacts);
    if (data.artifacts.length < 100) return result;
  }
  throw new Error("GitHub Artifacts API pagination limit exceeded");
}

function workflowIdentity(root) {
  const workflowFile = String(process.env.PPS_WORKFLOW_FILE || "").trim().replaceAll("\\", "/");
  const workflowRef = String(process.env.GITHUB_WORKFLOW_REF || "").trim();
  const repository = String(process.env.GITHUB_REPOSITORY || "").trim();
  const sourceSha = String(process.env.GITHUB_SHA || "").trim();
  if (!workflowFile || !workflowRef || !repository || !sourceSha) {
    throw new Error("PPS_WORKFLOW_FILE, GITHUB_WORKFLOW_REF, GITHUB_REPOSITORY and GITHUB_SHA are required");
  }
  const prefix = repository + "/";
  const refPath = workflowRef.split("@", 1)[0];
  if (!workflowFile.startsWith(".github/workflows/") || !refPath.startsWith(prefix) || refPath.slice(prefix.length) !== workflowFile) {
    throw new Error("PPS_WORKFLOW_FILE does not match GITHUB_WORKFLOW_REF");
  }
  const repositoryRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
  const target = path.resolve(repositoryRoot, workflowFile);
  const stat = fs.lstatSync(target);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error("Workflow definition is not a regular file");
  const checkedOutSha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (checkedOutSha !== sourceSha) throw new Error("Checked-out HEAD does not match GITHUB_SHA");
  const blobSha = execFileSync("git", ["rev-parse", `HEAD:${workflowFile}`], { encoding: "utf8" }).trim();
  if (!/^[0-9a-f]{40}$/.test(blobSha)) throw new Error("Workflow definition blob SHA is invalid");
  return {
    workflow_file: workflowFile,
    workflow_ref: workflowRef,
    workflow_sha: sourceSha,
    workflow_blob_sha: blobSha,
  };
}

const jobKey = process.env.PPS_JOB_NAME || process.env.GITHUB_JOB;
const root = path.resolve(option("--root"));
const role = option("--role");
const artifactName = option("--artifact-name");
const suite = process.env.PPS_SUITE || "full";
if (!root || !role || !artifactName || !jobKey) {
  throw new Error("Usage: write-job-provenance.mjs --root DIR --role ROLE --artifact-name NAME");
}
const stat = fs.lstatSync(root);
if (stat.isSymbolicLink() || !stat.isDirectory() || fs.realpathSync(root) !== root) {
  throw new Error("Provenance root must be a real, non-symlink directory path");
}

const repo = process.env.GITHUB_REPOSITORY;
const runId = process.env.GITHUB_RUN_ID;
const attempt = process.env.GITHUB_RUN_ATTEMPT;
const token = process.env.GITHUB_TOKEN;
const api = (process.env.GITHUB_API_URL || "https://api.github.com").replace(/\/+$/, "");
if (!repo || !runId || !attempt || !token) throw new Error("Missing GitHub run identity or actions:read token");

const [jobs, artifacts] = await Promise.all([
  apiJobs(repo, runId, attempt, token, api),
  apiArtifacts(repo, runId, token, api),
]);
const matches = jobs.filter((job) => job.name === jobKey);
if (matches.length !== 1) throw new Error(`Expected one current-attempt job named ${jobKey}; found ${matches.length}`);
const job = matches[0];
const workflow = workflowIdentity(process.cwd());
const relevantArtifacts = artifacts
  .filter((artifact) => !artifact.workflow_run || artifact.workflow_run.id === Number(runId))
  .map((artifact) => ({
    artifact_id: artifact.id,
    name: artifact.name,
    size_in_bytes: artifact.size_in_bytes,
    digest: artifact.digest || null,
    expired: artifact.expired,
    created_at: artifact.created_at || null,
    expires_at: artifact.expires_at || null,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

const record = createProvenanceRecord({
  repository: repo,
  commitSha: process.env.GITHUB_SHA,
  workflowIdentity: workflow,
  metadata: {
    run_id: Number(runId),
    run_number: Number(process.env.GITHUB_RUN_NUMBER),
    run_attempt: Number(attempt),
    event: process.env.GITHUB_EVENT_NAME || null,
    ref: process.env.GITHUB_REF || null,
    suite,
    diagnostic_only: suite !== "full" || process.env.GITHUB_REF !== "refs/heads/main",
    job_id: Number(job.id),
    job_name: jobKey,
    artifact_role: role,
    artifact_name: artifactName,
    generated_at: new Date().toISOString(),
    job_started_at: job.started_at || null,
    job_completed_at: job.completed_at || null,
    job_duration_ms: job.started_at && job.completed_at ? Math.max(0, Date.parse(job.completed_at) - Date.parse(job.started_at)) : null,
    runner_step_telemetry: buildStepTelemetry(job),
    artifacts_visible_at_capture: relevantArtifacts,
    artifact_size_note: "size_in_bytes is GitHub Actions artifact archive size metadata, not a network-interface byte counter.",
    files: inventory(root),
  },
});

const target = path.join(root, "artifact-provenance.json");
fs.writeFileSync(target, JSON.stringify(record, null, 2) + "\n", "utf8");
const output = process.env.GITHUB_OUTPUT;
if (output) {
  fs.appendFileSync(
    output,
    "job_id=" + record.job_id + "\n" +
    "job_name=" + record.job_name + "\n" +
    "run_attempt=" + record.run_attempt + "\n" +
    "artifact_name=" + artifactName + "\n" +
    "provenance_sha256=" + sha(target) + "\n",
  );
}
process.stdout.write(`PROVENANCE_OK job=${record.job_name} id=${record.job_id} attempt=${record.run_attempt} role=${role}\n`);
process.stdout.write(`GITHUB_STEP_TELEMETRY steps=${record.runner_step_telemetry.records.length} artifacts=${relevantArtifacts.length}\n`);