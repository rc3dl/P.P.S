#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const skillsRoot = path.resolve(process.env.SKILLS_ROOT || path.join(process.env.RUNNER_TEMP || "/tmp", "pps-skills"));
const outDir = path.resolve("artifacts/job-evidence/skills-integrity/static-probes");
fs.mkdirSync(outDir, { recursive: true });
const MAX_CONCURRENCY = 3;
const MAX_OUTPUT_BYTES = 12 * 1024 * 1024;
const results = [];
const executionErrors = [];
const webapp = path.join(skillsRoot, "webapp-testing");
const uupm = path.join(skillsRoot, "ui-ux-pro-max");
const impeccable = path.join(skillsRoot, "impeccable", "scripts/impeccable");

function execSkill(id, label, command, args, options = {}) {
  return new Promise(resolve => {
    const startedAtMs = Date.now();
    const started = new Date(startedAtMs).toISOString();
    const timeoutMs = options.timeout || 180000;
    let stdout = "", stderr = "", stdoutBytes = 0, stderrBytes = 0;
    let processError = null, timedOut = false, exceededBuffer = false;
    let timeoutHandle, forceKillHandle;
    const child = spawn(command, args, {
      env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH || "" },
      stdio: ["ignore", "pipe", "pipe"]
    });
    const append = (target, chunk) => {
      const value = chunk.toString("utf8");
      const size = Buffer.byteLength(value);
      if (target === "stdout") {
        stdoutBytes += size;
        if (stdoutBytes <= MAX_OUTPUT_BYTES) stdout += value;
        else exceededBuffer = true;
      } else {
        stderrBytes += size;
        if (stderrBytes <= MAX_OUTPUT_BYTES) stderr += value;
        else exceededBuffer = true;
      }
      if (exceededBuffer && !child.killed) child.kill("SIGTERM");
    };
    child.stdout.on("data", chunk => append("stdout", chunk));
    child.stderr.on("data", chunk => append("stderr", chunk));
    child.on("error", error => { processError = String(error); });
    timeoutHandle = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      forceKillHandle = setTimeout(() => child.kill("SIGKILL"), 2000);
      forceKillHandle.unref?.();
    }, timeoutMs);
    child.on("close", (exitCode, signal) => {
      clearTimeout(timeoutHandle);
      if (forceKillHandle) clearTimeout(forceKillHandle);
      const code = timedOut || exceededBuffer || exitCode === null ? 124 : exitCode;
      const launchFailure = /Chrome exited early|Chrome did not start|failed to start Chrome|No Chrome, Edge or Chromium found|\b(?:Error|Traceback):/i.test(stderr);
      const hasFindingEvidence = stdout.trim().length > 0;
      const status = processError || timedOut || exceededBuffer || launchFailure
        ? "execution-error"
        : (code === 0 ? "executed" : ((options.findingCodes || []).includes(code) && hasFindingEvidence ? "executed-with-findings" : "execution-error"));
      const record = {
        skill: id, probe: label, command: [command, ...args].join(" "),
        started_at: started, finished_at: new Date().toISOString(),
        duration_ms: Date.now() - startedAtMs, exit_code: code, status,
        signal: signal || null,
        error: processError || (timedOut ? "Timed out after " + timeoutMs + " ms" : exceededBuffer ? "Output exceeded " + MAX_OUTPUT_BYTES + " bytes" : null),
        stdout: stdout.slice(0, 120000), stderr: stderr.slice(0, 60000)
      };
      results.push(record);
      if (status === "execution-error") executionErrors.push(id + "/" + label + ": " + (record.error || stderr.slice(0, 500)));
      fs.writeFileSync(path.join(outDir, "probe-" + id + "-" + label + ".json"), JSON.stringify(record, null, 2) + "\n");
      console.log("PROBE " + id + "/" + label + " " + status + " (exit " + code + ")");
      resolve(record);
    });
  });
}

const tasks = [
  () => execSkill("webapp-testing", "helper-help", "python3", [path.join(webapp, "scripts/with_server.py"), "--help"], { timeout: 30000 }),
  () => execSkill("ui-ux-pro-max", "data-validation", "python3", [path.join(uupm, "scripts/validate_data.py")], { timeout: 90000 }),
  () => execSkill("ui-ux-pro-max", "design-system-search-exploratory", "python3", [
    path.join(uupm, "scripts/search.py"),
    "student election voting platform school student government",
    "--design-system", "--project-name", "P.P.S. Student Elections", "--json",
    "--variance", "6", "--motion", "4", "--density", "5"
  ], { timeout: 120000 }),
  () => execSkill("ui-ux-pro-max", "ux-guidelines", "python3", [
    path.join(uupm, "scripts/search.py"),
    "keyboard focus accessibility responsive navigation student voting form validation",
    "--domain", "ux", "-n", "12"
  ], { timeout: 90000 }),
  () => execSkill("ui-ux-pro-max", "react-stack-guidelines", "python3", [
    path.join(uupm, "scripts/search.py"),
    "React component architecture state effects data fetching rendering performance",
    "--stack", "react"
  ], { timeout: 90000 }),
  () => execSkill("impeccable", "deterministic-detect", "sh", [impeccable, "detect", "--json", "src"], { timeout: 180000, findingCodes: [2] })
];
let nextTask = 0;
async function worker() {
  while (nextTask < tasks.length) {
    const index = nextTask++;
    await tasks[index]();
  }
}
await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENCY, tasks.length) }, () => worker()));

const manifest = JSON.parse(fs.readFileSync(".github/skills/manifest.json", "utf8"));
const instructionSkillIds = manifest.skills
  .filter(skill => ["instruction-only", "instruction-and-reference-data"].includes(skill.mode))
  .map(skill => skill.id)
  .sort();
for (const id of instructionSkillIds) {
  results.push({
    skill: id, probe: "instruction-contract",
    status: "readable-instructions-gpt6-required",
    execution: "not-executable-as-a-standalone-script",
    note: "The original SKILL.md and every manifest-declared required reference are model-directed instructions. This CI runner cannot invoke GPT-6; semantic application and review must be performed by ChatGPT from the published evidence package."
  });
}
results.sort((a, b) => a.skill.localeCompare(b.skill) || a.probe.localeCompare(b.probe));
const report = {
  schema: 1, scope: "static-skill-probes-and-instruction-contracts",
  generated_at: new Date().toISOString(), max_concurrency: MAX_CONCURRENCY,
  executable_probe_count: tasks.length, instruction_contract_count: instructionSkillIds.length,
  skill_ids: [...new Set(results.map(item => item.skill))].sort(),
  results, execution_errors: executionErrors
};
fs.writeFileSync(path.join(outDir, "skill-static-probes.json"), JSON.stringify(report, null, 2) + "\n");
if (executionErrors.length) {
  console.error("One or more static Skill probes could not complete. See skill-static-probes.json.");
  process.exitCode = 1;
}
