#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const manifest = JSON.parse(fs.readFileSync(".github/skills/manifest.json", "utf8"));
const skillsRoot = path.resolve(process.env.SKILLS_ROOT || path.join(process.env.RUNNER_TEMP || "/tmp", "pps-skills"));
const outDir = path.resolve("artifacts/job-evidence/skills-integrity/static-probes");
fs.mkdirSync(outDir, { recursive: true });
const MAX_CONCURRENCY = Number(manifest.static_probe_policy?.max_concurrency || 1);
const MAX_OUTPUT_BYTES = Number(manifest.static_probe_policy?.max_output_bytes || 4 * 1024 * 1024);
if (!Number.isInteger(MAX_CONCURRENCY) || MAX_CONCURRENCY < 1 || MAX_CONCURRENCY > 6) throw new Error("Invalid static Skill probe concurrency policy.");
if (!Number.isInteger(MAX_OUTPUT_BYTES) || MAX_OUTPUT_BYTES < 1024) throw new Error("Invalid static Skill probe output policy.");
const results = [];
const executionErrors = [];
const skillById = new Map(manifest.skills.map(skill => [skill.id, skill]));
const contracts = manifest.static_probe_contracts;
if (!Array.isArray(contracts)) throw new Error("manifest.static_probe_contracts must be an array.");
const contractIds = new Set();
for (const contract of contracts) {
  const skill = skillById.get(contract.skill_id);
  if (!skill) throw new Error("Static probe references unknown Skill: " + contract.skill_id);
  if (skill.mode !== "executable-toolkit") throw new Error("Static probe references a non-executable Skill: " + contract.skill_id);
  if (!Array.isArray(skill.required_paths) || !skill.required_paths.includes(contract.script)) throw new Error("Static probe script is not a manifest-verified resource: " + contract.skill_id + "/" + contract.script);
  if (!["python3","sh"].includes(contract.command)) throw new Error("Unsupported static probe command: " + contract.command);
  if (!/^[a-z0-9-]+$/.test(contract.probe_id) || contractIds.has(contract.skill_id + "/" + contract.probe_id)) throw new Error("Duplicate or invalid static probe ID.");
  if (!Array.isArray(contract.args) || !Number.isInteger(contract.timeout_ms) || contract.timeout_ms < 1000) throw new Error("Invalid static probe arguments or timeout: " + contract.probe_id);
  const scriptPath = path.resolve(skillsRoot, contract.skill_id, contract.script);
  const skillRoot = path.resolve(skillsRoot, contract.skill_id);
  if (!scriptPath.startsWith(skillRoot + path.sep)) throw new Error("Static probe script escapes its Skill root: " + contract.probe_id);
  contractIds.add(contract.skill_id + "/" + contract.probe_id);
}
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
const tasks = contracts.map(contract => () => {
  const scriptPath = path.join(skillsRoot, contract.skill_id, contract.script);
  return execSkill(contract.skill_id, contract.probe_id, contract.command, [scriptPath, ...contract.args], {
    timeout: contract.timeout_ms,
    findingCodes: contract.finding_codes || []
  });
});
let nextTask = 0;
async function worker() {
  while (nextTask < tasks.length) {
    const index = nextTask++;
    await tasks[index]();
  }
}
await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENCY, tasks.length) }, () => worker()));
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
const executableProbeIds = contracts.map(contract => contract.skill_id + "/" + contract.probe_id).sort();
const instructionContractIds = instructionSkillIds;
const report = {
  schema: 2, scope: "static-skill-probes-and-instruction-contracts",
  generated_at: new Date().toISOString(), max_concurrency: MAX_CONCURRENCY,
  executable_probe_count: contracts.length, instruction_contract_count: instructionSkillIds.length,
  executable_probe_ids: executableProbeIds, instruction_contract_ids: instructionContractIds,
  skill_ids: [...new Set(results.map(item => item.skill))].sort(),
  results, execution_errors: executionErrors
};
fs.writeFileSync(path.join(outDir, "skill-static-probes.json"), JSON.stringify(report, null, 2) + "\n");
if (executionErrors.length) {
  console.error("One or more static Skill probes could not complete. See skill-static-probes.json.");
  process.exitCode = 1;
}
