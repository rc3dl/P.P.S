#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { mockSupabase } from "../../tests/e2e/helpers/mock-supabase.js";

const ROOT = process.cwd();
const OUTPUT = path.resolve("artifacts/skills-audit/flow-d");
const SKILLS_ROOT = path.resolve(process.env.SKILLS_ROOT || "artifacts/verified-skills/skills");
const BASE_URL = process.env.PPS_PREVIEW_URL || "http://127.0.0.1:4173/P.P.S/";
const EXPECTED_STEPS = [
  "D.impeccable", "D.design-taste-frontend", "D.web-design-guidelines",
  "D.break-ui", "D.fix-layout-shift", "D.mobile-native",
  "D.improve-animations", "D.find-animation-opportunities",
  "D.animation-performance", "D.interrupt-ui", "D.review-animations",
  "D.emil-design-eng",
];

function sha256(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}
function walkFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const output = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error("Flow D refuses symlinks in evidence inputs: " + full);
    if (entry.isDirectory()) output.push(...walkFiles(full));
    else if (entry.isFile()) output.push(full);
  }
  return output;
}
function treeDigest(directory) {
  const records = walkFiles(directory).map((file) => ({
    path: path.relative(directory, file).split(path.sep).join("/"),
    bytes: fs.statSync(file).size,
    sha256: sha256(file),
  }));
  return { sha256: createHash("sha256").update(JSON.stringify(records)).digest("hex"), files: records };
}
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return null; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}
export function classifyCommandExit(exitCode, error = null, accepted = [0, 2]) {
  if (error) return "execution-error";
  if (exitCode === 0) return "executed";
  if (exitCode === 2 && accepted.includes(2)) return "executed-with-findings";
  return "execution-error";
}
export function validateFlowDWorkflow(workflow) {
  if (!workflow || workflow.id !== "D" || !Array.isArray(workflow.sequence)) {
    throw new Error("task-routing.json must contain the ordered workflow D sequence.");
  }
  const ids = workflow.sequence.map((step) => step.step_id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_STEPS)) {
    throw new Error("Flow D stage order differs from the approved 12-stage contract: " + JSON.stringify(ids));
  }
  const positions = new Map(ids.map((id, index) => [id, index]));
  const seenSkills = new Set();
  for (const step of workflow.sequence) {
    if (seenSkills.has(step.skill_id)) throw new Error("Flow D repeats Skill identity: " + step.skill_id);
    seenSkills.add(step.skill_id);
    for (const dependency of step.depends_on || []) {
      if (!positions.has(dependency) || positions.get(dependency) >= positions.get(step.step_id)) {
        throw new Error("Flow D has a missing or forward dependency at " + step.step_id + ": " + dependency);
      }
    }
    if (!Array.isArray(step.consumes) || !Array.isArray(step.produces) || !Array.isArray(step.commands)) {
      throw new Error("Flow D step lacks explicit input/output/command contracts: " + step.step_id);
    }
  }
  return { count: ids.length, ordered_step_ids: ids };
}
function runCommand(name, command, args, options = {}) {
  const startedAt = new Date().toISOString();
  const result = spawnSync(command, args, {
    cwd: ROOT, encoding: "utf8", timeout: options.timeout || 120000,
    maxBuffer: 24 * 1024 * 1024,
    env: { ...process.env, ...(options.env || {}) },
  });
  const status = classifyCommandExit(result.status, result.error, options.acceptedExitCodes || [0]);
  const record = {
    name, command: [command, ...args].join(" "),
    started_at: startedAt, finished_at: new Date().toISOString(),
    exit_code: result.status, signal: result.signal || null, status,
    stdout: result.stdout || "", stderr: result.stderr || "",
    error: result.error ? result.error.message : null,
  };
  const safeName = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  fs.writeFileSync(path.join(OUTPUT, safeName + ".stdout.txt"), record.stdout, "utf8");
  fs.writeFileSync(path.join(OUTPUT, safeName + ".stderr.txt"), record.stderr, "utf8");
  return record;
}
function copyDirectory(source, destination) {
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true, dereference: false, force: true });
}
async function captureScreenshots() {
  const destination = path.join(OUTPUT, "screenshots");
  fs.mkdirSync(destination, { recursive: true });
  const cases = [
    { name: "desktop-1440", width: 1440, height: 900 },
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "mobile-390", width: 390, height: 844 },
  ];
  const browser = await chromium.launch({ headless: true });
  const captures = [];
  try {
    for (const viewport of cases) {
      const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await mockSupabase(page, {});
      await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
      await page.locator(".pps-welcome-loader").waitFor({ state: "hidden", timeout: 10000 });
      await page.evaluate(() => document.fonts.ready);
      const file = path.join(destination, "home-" + viewport.name + ".png");
      await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
      captures.push({
        viewport: viewport.name, width: viewport.width, height: viewport.height,
        path: path.relative(ROOT, file).split(path.sep).join("/"),
        sha256: sha256(file), bytes: fs.statSync(file).size, page_errors: errors,
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return captures;
}
async function main() {
  fs.mkdirSync(OUTPUT, { recursive: true });
  const routing = readJson(".github/skills/task-routing.json");
  const manifest = readJson(".github/skills/manifest.json");
  if (!routing || !manifest) throw new Error("Pinned Skills manifest or routing configuration is missing.");
  const workflow = routing.workflows.find((item) => item.id === "D");
  const flowContract = validateFlowDWorkflow(workflow);
  const skillSpecs = new Map(manifest.skills.map((skill) => [skill.id, skill]));
  const headResult = spawnSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" });
  if (headResult.status !== 0) throw new Error("Unable to bind Flow D to the checked-out Git SHA.");
  const gitHead = headResult.stdout.trim();
  if (!/^[0-9a-f]{40}$/i.test(gitHead)) throw new Error("Checked-out Git SHA is invalid.");
  if (!fs.existsSync(path.resolve("dist/index.html"))) throw new Error("Flow D requires the exact tested dist/index.html.");

  const sourceFiles = [
    "src/App.jsx", "src/styles.css", "src/pages/VotingPage.jsx",
    "src/pages/ResultsPage.jsx", "src/pages/public-shared.jsx",
    "src/admin/AdminDashboard.jsx", "src/admin/AdminDashboard.css",
    "tests/e2e/break-ui-worst-case.spec.js", "tests/e2e/flow-d-visual-motion.spec.js",
    ".github/skills/task-routing.json", ".github/skills/manifest.json",
    ".github/scripts/skill-flow-d.mjs", ".github/scripts/test-skill-flow-d.mjs",
    ".github/workflows/skills-audit.yml", "playwright.config.js",
  ];
  const sourceInventory = sourceFiles.map((file) => {
    if (!fs.existsSync(file)) throw new Error("Flow D required source is missing: " + file);
    return { path: file, sha256: sha256(file), bytes: fs.statSync(file).size };
  });
  const skillInventory = [];
  for (const step of workflow.sequence) {
    const spec = skillSpecs.get(step.skill_id);
    if (!spec) throw new Error("Flow D references a Skill outside the pinned manifest: " + step.skill_id);
    const skillRoot = path.resolve(SKILLS_ROOT, step.skill_id);
    const required = (spec.required_paths || []).map((relative) => {
      const file = path.resolve(skillRoot, relative);
      if (!file.startsWith(skillRoot + path.sep) || !fs.existsSync(file) || fs.lstatSync(file).isSymbolicLink()) {
        throw new Error("Missing/unsafe pinned Skill resource " + step.skill_id + "/" + relative);
      }
      return { path: relative, sha256: sha256(file), bytes: fs.statSync(file).size };
    });
    skillInventory.push({
      step_id: step.step_id, skill_id: step.skill_id,
      repository: spec.repo, ref: spec.ref, mode: spec.mode,
      skill_md_sha256: sha256(path.join(skillRoot, "SKILL.md")),
      required_files: required,
    });
  }

  const dist = treeDigest(path.resolve("dist"));
  const captures = await captureScreenshots();
  const launcher = path.join(SKILLS_ROOT, "impeccable", "scripts", "impeccable");
  const impeccableCommands = [];
  if (fs.existsSync(launcher)) {
    impeccableCommands.push(runCommand(
      "impeccable-context", "sh", [launcher, "context", "--target", "src/App.jsx"],
      { timeout: 150000, acceptedExitCodes: [0] },
    ));
    if (impeccableCommands[0].status === "executed") {
      impeccableCommands.push(runCommand(
        "impeccable-source-detector", "sh", [launcher, "detect", "--json", "src"],
        { timeout: 180000, acceptedExitCodes: [0, 2] },
      ));
      impeccableCommands.push(runCommand(
        "impeccable-mobile-browser-detector", "sh", [launcher, "detect", "--json", BASE_URL, "--viewport", "390x844"],
        { timeout: 180000, acceptedExitCodes: [0, 2] },
      ));
      impeccableCommands.push(runCommand(
        "impeccable-desktop-browser-detector", "sh", [launcher, "detect", "--json", BASE_URL, "--viewport", "1440x900"],
        { timeout: 180000, acceptedExitCodes: [0, 2] },
      ));
    }
  } else {
    impeccableCommands.push({ name: "impeccable-launcher", status: "unavailable", error: "Verified Skills bundle does not contain the pinned Impeccable launcher." });
  }

  const testEnv = { PPS_PREVIEW_URL: BASE_URL, PPS_REUSE_PREVIEW: "true" };
  const breakAndMotionTests = runCommand(
    "break-ui-and-flow-d-motion-e2e", "npx",
    ["playwright", "test", "tests/e2e/break-ui-worst-case.spec.js", "tests/e2e/flow-d-visual-motion.spec.js", "--reporter=list"],
    { timeout: 420000, acceptedExitCodes: [0], env: testEnv },
  );
  const mobileNativeTest = runCommand(
    "mobile-native-specific-e2e", "npx",
    ["playwright", "test", "tests/e2e/visual-module-coverage.spec.js", "--grep", "Mobile Native gates hover", "--reporter=list"],
    { timeout: 240000, acceptedExitCodes: [0], env: testEnv },
  );
  copyDirectory(path.resolve("test-results/visual-module-coverage"), path.join(OUTPUT, "mobile-native-coverage"));
  copyDirectory(path.resolve("test-results"), path.join(OUTPUT, "playwright-results"));

  const existingProbeReport = readJson("artifacts/skills-audit/skill-probes.json");
  const taste = readJson("artifacts/skills-audit/taste-consistency/report.json");
  const findings = readJson("artifacts/skills-audit/visual-review/summary.json");
  const layout = readJson("artifacts/skills-audit/pps-layout-shift/report.json");
  const canvas = readJson("artifacts/skills-audit/pps-canvas-benchmark/report.json");
  const probe = (skill, name) => existingProbeReport?.results?.find((item) => item.skill === skill && item.probe === name) || null;
  const manualStages = new Set([
    "D.impeccable", "D.web-design-guidelines", "D.improve-animations",
    "D.find-animation-opportunities", "D.review-animations", "D.emil-design-eng",
  ]);
  const stages = workflow.sequence.map((step) => {
    const item = {
      step_id: step.step_id, skill_id: step.skill_id, mode: step.mode,
      depends_on: step.depends_on || [], consumes: step.consumes, produces: step.produces,
      source: skillInventory.find((entry) => entry.step_id === step.step_id),
      status: "agent-review-required", evidence: [],
    };
    if (step.step_id === "D.impeccable") {
      item.status = impeccableCommands.some((entry) => ["executed", "executed-with-findings"].includes(entry.status))
        ? "ci-probed-agent-critique-required" : "agent-review-and-detector-required";
      item.evidence.push(...impeccableCommands.map((entry) => entry.name + ":" + entry.status));
    } else if (step.step_id === "D.design-taste-frontend") {
      const consistency = probe("design-taste-frontend", "consistency");
      const copy = probe("design-taste-frontend", "copy-lint");
      item.status = consistency && copy ? "executed-with-findings" : "missing-execution-evidence";
      item.evidence.push(consistency ? "taste-consistency/report.json" : "consistency-probe-missing");
      item.evidence.push(copy ? "probe-design-taste-frontend-copy-lint.json" : "copy-lint-probe-missing");
      item.summary = taste ? {
        finding_count: taste.widths?.reduce((count, width) => count + (width.findings?.length || 0), 0),
        report_sha256: sha256("artifacts/skills-audit/taste-consistency/report.json"),
      } : null;
    } else if (step.step_id === "D.break-ui") {
      item.status = breakAndMotionTests.exit_code === 0 ? "executed-and-passed" : "execution-failed";
      item.evidence.push("break-ui-worst-case.spec.js", "break-ui-and-flow-d-motion-e2e.stdout.txt");
    } else if (step.step_id === "D.fix-layout-shift") {
      item.status = layout ? "measured-awaiting-source-remediation-review" : "missing-measurement";
      item.evidence.push("pps-layout-shift/report.json");
    } else if (step.step_id === "D.mobile-native") {
      item.status = mobileNativeTest.exit_code === 0 ? "executed-and-passed" : "execution-failed";
      item.evidence.push("mobile-native-specific-e2e.stdout.txt", "native-layout-contract/report.json");
    } else if (step.step_id === "D.animation-performance") {
      item.status = canvas ? "measured-awaiting-agent-interpretation" : "missing-measurement";
      item.evidence.push("pps-canvas-benchmark/report.json");
    } else if (step.step_id === "D.interrupt-ui") {
      item.status = breakAndMotionTests.exit_code === 0 ? "executed-and-passed" : "execution-failed";
      item.evidence.push("flow-d-visual-motion.spec.js", "break-ui-and-flow-d-motion-e2e.stdout.txt");
    } else if (manualStages.has(step.step_id)) {
      item.status = "agent-review-required";
    }
    return item;
  });

  const errors = [];
  if (captures.some((item) => item.page_errors.length)) errors.push("Fresh Flow D browser screenshots recorded page errors.");
  if (breakAndMotionTests.status !== "executed") errors.push("Break UI / Flow D motion E2E suite failed.");
  if (mobileNativeTest.status !== "executed") errors.push("Focused Mobile Native E2E failed.");
  if (stages.some((item) => ["missing-execution-evidence", "missing-measurement"].includes(item.status))) {
    errors.push("One or more required Flow D CI evidence inputs are missing.");
  }
  const report = {
    schema: 1, workflow_id: "D",
    status: errors.length ? "blocked" : "agent-review-required",
    complete: false,
    completion_note: "CI probes and browser checks are not semantic Skill review. Impeccable's two independent assessments and Emil's model review must be recorded by the reviewing agent; a green test run cannot mark this workflow complete.",
    repository: process.env.GITHUB_REPOSITORY || "rc3dl/P.P.S",
    branch: process.env.GITHUB_REF_NAME || "unknown",
    commit_sha: gitHead,
    tested_dist: { path: "dist", tree_sha256: dist.sha256, file_count: dist.files.length },
    source_inventory: sourceInventory, skills_inventory: skillInventory, screenshots: captures,
    impeccable_commands: impeccableCommands,
    visual_findings_summary: findings ? {
      original_findings: findings.raw, classifications: findings.classified,
      source_sha256: sha256("artifacts/skills-audit/visual-review/summary.json"),
    } : null,
    design_taste_report_sha256: taste ? sha256("artifacts/skills-audit/taste-consistency/report.json") : null,
    layout_shift_report_sha256: layout ? sha256("artifacts/skills-audit/pps-layout-shift/report.json") : null,
    canvas_benchmark_report_sha256: canvas ? sha256("artifacts/skills-audit/pps-canvas-benchmark/report.json") : null,
    stages, blocking_errors: errors,
    limitations: [
      "CI has no independent sub-agent runtime; Impeccable must be labeled single-context/degraded unless a genuinely separate reviewer is supplied.",
      "Instruction-based stages remain agent-review-required until a substantive, source-hash-bound review record is attached.",
      "The runner never changes source code or turns missing/unsupported evidence into a passed Skill.",
    ],
  };
  writeJson(path.join(OUTPUT, "flow-d-execution.json"), report);
  fs.writeFileSync(path.join(OUTPUT, "FLOW-D-AGENT-REVIEW.md"), [
    "# P.P.S — Flow D Agent Review", "",
    "- Status: **" + report.status + "**",
    "- Tested source commit: `" + gitHead + "`",
    "- Tested dist tree SHA-256: `" + dist.sha256 + "`",
    "- Screenshots: " + captures.length + " fresh full-page captures (1440, 768, 390 px).",
    "- Stage contract: " + flowContract.count + " ordered stages.", "",
    "## Required semantic review", "",
    "Read all pinned Skills and hashes in `flow-d-execution.json`. Review the fresh screenshots and original raw findings before applying or rejecting recommendations. Do not auto-edit subjective design findings.", "",
    "| Stage | Status | Evidence |", "|---|---|---|",
    ...stages.map((item) => "| " + item.step_id + " | " + item.status + " | " + item.evidence.join(", ") + " |"),
    "", "## Completion boundary", "",
    "A CI pass is not Flow D approval. The reviewing agent must supply the Impeccable critique (with an explicit degraded banner if assessments were not independent), Improve Animations audit, opportunity decisions, Interrupt UI interpretation, Review Animations verdict and Emil Design Engineering review.",
    "No manual approval or finalizer green status may be inferred from this artifact alone.", "",
  ].join("\n") + "\n", "utf8");

  console.log("FLOW_D_STATUS " + report.status);
  console.log("FLOW_D_STAGES " + stages.length);
  console.log("FLOW_D_DIST_SHA256 " + dist.sha256);
  console.log("FLOW_D_ERRORS " + errors.length);
  if (errors.length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error("FLOW_D_FATAL " + error.message);
    process.exitCode = 1;
  });
}
