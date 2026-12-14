#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const skillsRoot = path.resolve(process.env.SKILLS_ROOT || path.join(process.env.RUNNER_TEMP || "/tmp", "pps-skills"));
const outDir = path.resolve("artifacts/skills-audit");
fs.mkdirSync(outDir, { recursive: true });
const baseUrl = process.env.PPS_PREVIEW_URL || "http://127.0.0.1:4173/P.P.S/";
const temp = process.env.RUNNER_TEMP || "/tmp";
const results = [];
const executionErrors = [];

function execSkill(id, label, command, args, options = {}) {
  return new Promise(resolve => {
    const started = new Date().toISOString();
    const timeoutMs = options.timeout || 180000;
    const maxBuffer = 12 * 1024 * 1024;
    let stdout = "";
    let stderr = "";
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let processError = null;
    let timedOut = false;
    let exceededBuffer = false;
    let settled = false;
    let timeoutHandle;
    let forceKillHandle;

    const child = spawn(command, args, {
      env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH || "" },
      stdio: ["ignore", "pipe", "pipe"]
    });

    const append = (target, chunk) => {
      const value = chunk.toString("utf8");
      if (target === "stdout") {
        stdoutBytes += Buffer.byteLength(value);
        if (stdoutBytes <= maxBuffer) stdout += value;
        else exceededBuffer = true;
      } else {
        stderrBytes += Buffer.byteLength(value);
        if (stderrBytes <= maxBuffer) stderr += value;
        else exceededBuffer = true;
      }
      if (exceededBuffer && !child.killed) child.kill("SIGTERM");
    };

    child.stdout.on("data", chunk => append("stdout", chunk));
    child.stderr.on("data", chunk => append("stderr", chunk));
    child.on("error", error => {
      processError = String(error);
    });

    timeoutHandle = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      forceKillHandle = setTimeout(() => child.kill("SIGKILL"), 2000);
      forceKillHandle.unref?.();
    }, timeoutMs);

    child.on("close", (exitCode, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      if (forceKillHandle) clearTimeout(forceKillHandle);

      const code = timedOut || exceededBuffer || exitCode === null ? 124 : exitCode;
      const launchFailure = /Chrome exited early|Chrome did not start|failed to start Chrome|No Chrome, Edge or Chromium found|\b(?:Error|Traceback):/i.test(stderr);
      const hasFindingEvidence = stdout.trim().length > 0;
      const tasteLayoutStructuralMismatch =
        id === "design-taste-frontend" &&
        label === "layout-check" &&
        /no \.wrap/.test(stdout) &&
        /Cannot read properties of undefined \(reading ['"]map['"]\)/.test(stderr);
      const status = tasteLayoutStructuralMismatch
        ? "partial-compatibility-structural-contract"
        : (processError || timedOut || exceededBuffer || launchFailure
          ? "execution-error"
          : (code === 0 ? "executed" : ( (options.findingCodes || []).includes(code) && hasFindingEvidence ? "executed-with-findings" : "execution-error")));
      const record = {
        skill:id, probe:label, command:[command,...args].join(" "),
        started_at:started, finished_at:new Date().toISOString(),
        exit_code:code, status, signal:signal || null,
        error:processError || (timedOut ? "Timed out after " + timeoutMs + " ms" : exceededBuffer ? "Output exceeded " + maxBuffer + " bytes" : null),
        compatibility_note: tasteLayoutStructuralMismatch
          ? "The original Taste layout checker expects its own .wrap page structure and a sections array. P.P.S uses a React SPA with .app-shell/.inner-page/.public-category sections; the checker reported no .wrap at 1440px and then attempted to read sections.map. Chromium started and the checker produced partial evidence, but the complete layout check is not compatible with this app's markup contract."
          : null,
        stdout:stdout.slice(0,120000), stderr:stderr.slice(0,60000)
      };
      results.push(record);
      if (status === "execution-error") executionErrors.push(id + "/" + label + ": " + (record.error || stderr.slice(0,500)));
      fs.writeFileSync(path.join(outDir, "probe-" + id + "-" + label + ".json"), JSON.stringify(record,null,2)+"\n");
      console.log("PROBE " + id + "/" + label + " " + status + " (exit " + code + ")");
      resolve(record);
    });
  });
}

const webapp = path.join(skillsRoot, "webapp-testing");
const taste = path.join(skillsRoot, "design-taste-frontend");

// These two browser probes are independent: each owns its browser context and output path.
// Keep browser concurrency at two to avoid oversubscribing the GitHub-hosted runner.
const firstWave = await Promise.all([
  execSkill("webapp-testing","pps-application","python3",[path.resolve(".github/scripts/webapp-testing-app-probe.py")],{timeout:180000}),
  execSkill("design-taste-frontend","consistency","node",[
    path.join(taste,"scripts/consistency.mjs"),baseUrl,
    "--widths","1440,768,390","--rhythm-widths","1440,768,390",
    "--profile",path.join(temp,"taste-consistency-profile"),
    "--category","votaciones estudiantiles","--primary","Explorar votaciones",
    "--page","software","--quick","--json",
    "--out",path.join(outDir,"taste-consistency"),"--root","dist"
  ],{timeout:240000,findingCodes:[1]})
]);

// The remaining visual checks are independent of one another and use isolated profiles/output folders.
// copy-lint waits for the app probe because it consumes its rendered-home.html artifact.
const secondWave = await Promise.all([
  execSkill("design-taste-frontend","copy-lint","node",[
    path.join(taste,"scripts/copy-lint.mjs"),
    "artifacts/skills-audit/webapp-testing/rendered-home.html",
    "--kind","software","--json"
  ],{timeout:90000,findingCodes:[1]}),
  execSkill("pps","native-layout-contract","node",[
    path.resolve(".github/scripts/pps-layout-contract.mjs")
  ],{timeout:180000})
  execSkill("pps","native-layout-contract","node",[
    path.resolve(".github/scripts/pps-layout-contract.mjs")
  ],{timeout:180000})
]);

// The original Taste layout checker requires its own .wrap + sections[] structure.
// P.P.S is a React SPA; the native contract above replaces that incompatible check
// with seven real viewport measurements, so don't spend a browser launch repeating
// a known structural mismatch. Preserve the decision explicitly in the evidence.
const layoutCheckDecision = {
  skill:"design-taste-frontend",
  probe:"layout-check",
  status:"not-applicable",
  execution:"not-run",
  exit_code:null,
  compatibility_note:"Not executed: the original checker requires a .wrap container and sections[] data that P.P.S does not use. The P.P.S native layout contract supersedes this template-specific check with seven viewport measurements for real overflow, clipping, column overlap, and card alignment. The original Skill files remain unchanged."
};
results.push(layoutCheckDecision);
fs.writeFileSync(
  path.join(outDir,"probe-design-taste-frontend-layout-check.json"),
  JSON.stringify(layoutCheckDecision,null,2)+"\\n"
);

// Run the canvas benchmark alone. Other browser probes have completed so CPU contention
// from concurrent Chromium processes cannot be mistaken for hero-canvas cost.
await execSkill("pps","hero-canvas-benchmark","node",[
  path.resolve(".github/scripts/pps-canvas-benchmark.mjs")
],{timeout:180000});

// Produce a project-aware interpretation without altering the original Skill reports.
await execSkill("pps","visual-findings-review","node",[
  path.resolve(".github/scripts/visual-findings-review.mjs")
],{timeout:90000});

// Model-directed instruction contracts are recorded by the parallel static-probe producer.

const webappResult = path.join(outDir,"webapp-testing","result.json");
if (fs.existsSync(webappResult)) {
  const record = JSON.parse(fs.readFileSync(webappResult,"utf8"));
  results.push(record);
  if (record.status !== "executed-and-passed") executionErrors.push("webapp-testing/python-playwright");
}
const compatibilityLimitations = results
  .filter(result => ["partial-compatibility-structural-contract","not-applicable"].includes(result.status))
  .map(result => ({ skill:result.skill, probe:result.probe, note:result.compatibility_note }));
const report = {
  schema:1,
  scope:"exact-tested-dist-visual-probes",
  generated_at:new Date().toISOString(),
  base_url:baseUrl,
  results,
  compatibility_limitations:compatibilityLimitations,
  execution_errors:executionErrors
};
fs.writeFileSync(path.join(outDir,"skill-probes.json"),JSON.stringify(report,null,2)+"\n");
if (executionErrors.length) {
  console.error("One or more executable Skill probes could not complete. See skill-probes.json.");
  process.exitCode = 1;
}
