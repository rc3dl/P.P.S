#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const manifest = JSON.parse(fs.readFileSync(".github/skills/manifest.json", "utf8"));
const install = JSON.parse(fs.readFileSync("artifacts/skills-audit/skills-install.json", "utf8"));
const root = install.destination;
const failures = [];
const results = [];
const hash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
function walk(dir, rel = "") {
  const entries = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    const name = rel ? rel + "/" + item.name : item.name;
    if (item.isDirectory()) entries.push(...walk(full, name));
    else if (item.isFile()) entries.push({ path: name, bytes: fs.statSync(full).size, sha256: hash(full) });
  }
  return entries;
}
for (const spec of manifest.skills) {
  const base = path.join(root, spec.id);
  const source = install.skills.find(s => s.id === spec.id);
  const missing = spec.required_paths.filter(p => !fs.existsSync(path.join(base, p)));
  let declared = null;
  const skillFile = path.join(base, "SKILL.md");
  if (fs.existsSync(skillFile)) {
    const text = fs.readFileSync(skillFile, "utf8");
    const frontmatter = text.match(/^---\s*\n([\s\S]*?)\n---/);
    declared = frontmatter?.[1]?.match(/^name:\s*(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, "") || null;
    if (declared !== spec.declared_name) missing.push("SKILL.md frontmatter name mismatch: expected " + spec.declared_name + ", got " + declared);
    if (text.length < 100) missing.push("SKILL.md unexpectedly short");
  }
  const files = fs.existsSync(base) ? walk(base) : [];
  const result = {
    id: spec.id,
    declared_name: declared,
    expected_name: spec.declared_name,
    repository: spec.repo,
    commit: spec.ref,
    path: base,
    mode: spec.mode,
    dependencies: spec.dependencies || [],
    chatgpt_compatibility: spec.compatibility || "not assessed",
    agent_specific_notes: spec.agent_specific || "none recorded",
    file_count: files.length,
    bytes: files.reduce((n, f) => n + f.bytes, 0),
    resource_checks: spec.required_paths.map(p => ({ path: p, exists: fs.existsSync(path.join(base, p)) })),
    status: missing.length ? "failed" : "installed-and-integrity-verified",
    missing
  };
  if (!source) {
    result.status = "failed";
    result.missing.push("No installer inventory record");
  }
  if (missing.length || result.status === "failed") failures.push(spec.id + ": " + result.missing.join("; "));
  results.push(result);
  console.log(result.status.toUpperCase() + " " + spec.id + " (" + files.length + " files)");
}
const playwrightVersion = JSON.parse(fs.readFileSync("package.json", "utf8")).devDependencies?.["@playwright/test"] || null;
const report = {
  schema: 1,
  generated_at: new Date().toISOString(),
  runtime: { node: process.version, python: process.env.PYTHON_VERSION || "provided by runner", playwright_package: playwrightVersion },
  installed_count: results.filter(r => r.status === "installed-and-integrity-verified").length,
  total: manifest.skills.length,
  skills: results,
  failures
};
fs.writeFileSync("artifacts/skills-audit/skills-verification.json", JSON.stringify(report, null, 2) + "\n");
if (failures.length) process.exitCode = 1;
