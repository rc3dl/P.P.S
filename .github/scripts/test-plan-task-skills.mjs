import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { normalizeSkillText } from "./skill-text-normalization.mjs";

const root = process.cwd();
const script = path.join(root, ".github/scripts/plan-task-skills.mjs");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pps-skill-plan-"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, ".github/skills/manifest.json"), "utf8"));
const routing = JSON.parse(fs.readFileSync(path.join(root, ".github/skills/task-routing.json"), "utf8"));
const skillsRoot = path.join(temp, "skills");
for (const skill of manifest.skills) {
  const base = path.join(skillsRoot, skill.id);
  for (const relative of skill.required_paths) {
    const target = path.join(base, relative);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    if (relative === "rules") fs.mkdirSync(target, {recursive:true});
    else fs.writeFileSync(target, "fixture");
  }
}
function run(task, extra = []) {
  return spawnSync(process.execPath, [script, "--task", task, "--skills-root", skillsRoot, ...extra], {encoding:"utf8"});
}
test("routing maps every pinned Skill exactly once", () => {
  assert.equal(routing.skills.length, manifest.skills.length);
  assert.deepEqual(new Set(routing.skills.map(skill => skill.id)), new Set(manifest.skills.map(skill => skill.id)));
  assert.ok(routing.skills.every(skill => Array.isArray(skill.triggers) && skill.triggers.length > 0));
  for (const skill of routing.skills) {
    const normalized = skill.triggers.map(normalizeSkillText);
    assert.equal(new Set(normalized).size, normalized.length, `Duplicate normalized triggers in ${skill.id}`);
  }
});
test("React task selects React best practices and emits resource hashes", () => {
  const result = run("Improve React component rendering performance");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /vercel-react-best-practices/);
});
test("animation review selects the review and improvement Skills", () => {
  const result = run("Review animation quality and improve motion transitions");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /review-animations/);
  assert.match(result.stdout, /improve-animations/);
  assert.match(result.stdout, /animate/);
});
test("explicit full audit selects all fourteen Skills", () => {
  const result = run("Complete engineering audit", ["--all"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Selected:\*\* 14\/14/);
  assert.match(result.stdout, /Force all:\*\* true/);
});
test("unmatched tasks fail open to the complete Skill set", () => {
  const result = run("Investigate an unusual repository maintenance request");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Selected:\*\* 14\/14/);
  assert.match(result.stdout, /Fallback to all:\*\* true/);
});
test("missing required resources block the plan", () => {
  const brokenRoot = path.join(temp, "broken");
  fs.mkdirSync(brokenRoot, {recursive:true});
  const result = spawnSync(process.execPath, [script, "--task", "React component", "--skills-root", brokenRoot], {encoding:"utf8"});
  assert.equal(result.status, 1);
  assert.match(result.stdout, /blocked-missing-resources/);
});

test("planner writes SHA-256 for required files and directories", () => {
  const out = path.join(temp, "plan.json");
  const result = run("React component", ["--out", out]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(fs.readFileSync(out, "utf8"));
  const skill = report.skills.find(item => item.id === "vercel-react-best-practices");
  assert.ok(skill);
  assert.ok(skill.required_resources.every(item => item.exists && /^[a-f0-9]{64}$/.test(item.sha256)));
  assert.equal(skill.required_resources.find(item => item.path === "rules").type, "directory");
});

test("short UI trigger matches a token, not the middle of build", () => {
  const result = run("Build a React application and run tests");
  assert.equal(result.status, 0, result.stderr);
  const out = path.join(temp, "build-plan.json");
  const planned = run("Build a React application and run tests", ["--out", out]);
  assert.equal(planned.status, 0, planned.stderr);
  const report = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.equal(report.skills.some(item => item.id === "frontend-design"), false);
});

test("Spanish accents normalize to the same Skill route", () => {
  const out = path.join(temp, "spanish-plan.json");
  const result = run("Revisar la animación de la interfaz", ["--out", out]);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.ok(report.skills.some(item => item.id === "animate"));
});

test("planner and routing tests share NFC/NFD Unicode normalization", () => {
  assert.equal(normalizeSkillText("diseño"), normalizeSkillText("disen\u0303o"));
  assert.equal(normalizeSkillText("a\u1AB0"), "a");

  const nfcPath = path.join(temp, "unicode-nfc-plan.json");
  const nfdPath = path.join(temp, "unicode-nfd-plan.json");
  const nfc = run("Mejorar el diseño visual de la interfaz", ["--out", nfcPath]);
  const nfd = run("Mejorar el disen\u0303o visual de la interfaz", ["--out", nfdPath]);
  assert.equal(nfc.status, 0, nfc.stderr);
  assert.equal(nfd.status, 0, nfd.stderr);

  const nfcReport = JSON.parse(fs.readFileSync(nfcPath, "utf8"));
  const nfdReport = JSON.parse(fs.readFileSync(nfdPath, "utf8"));
  const nfcIds = nfcReport.skills.map(skill => skill.id).sort();
  const nfdIds = nfdReport.skills.map(skill => skill.id).sort();
  assert.deepEqual(nfcIds, nfdIds);
});
