#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { compareFileManifests } from "./skill-integrity.mjs";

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
    if (item.isSymbolicLink()) entries.push({ path: name, bytes: 0, sha256: "0".repeat(64), type: "symlink" });
    else if (item.isDirectory()) entries.push(...walk(full, name));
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
    const frontmatter = text.match(/^---\\s*\\n([\\s\\S]*?)\\n---/);
    declared = frontmatter?.[1]?.match(/^name:\\s*(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, "") || null;
    if (declared !== spec.declared_name) missing.push("SKILL.md frontmatter name mismatch: expected " + spec.declared_name + ", got " + declared);
    if (text.length < 100) missing.push("SKILL.md unexpectedly short");
  }
  const files = fs.existsSync(base) ? walk(base) : [];
  const actualSourceFiles = files.filter(file => file.path !== "SOURCE.json");
  const integrity = source
    ? compareFileManifests(source.file_manifest, actualSourceFiles)
    : { ok: false, errors: ["No installer inventory record"], expected_count: 0, actual_count: actualSourceFiles.length };
  if (source) {
    if (source.repository !== spec.repo || source.commit !== spec.ref || source.source_path !== spec.source_path) {
      missing.push("Installer inventory does not match the pinned upstream repository, commit and source path");
    }
    if (source.files !== source.file_manifest?.length) missing.push("Installer inventory file count does not match its file manifest");
  }
  if (!integrity.ok) missing.push("Pinned source file integrity mismatch: " + integrity.errors.join("; "));
  const sourceMetadataPath = path.join(base, "SOURCE.json");
  if (!fs.existsSync(sourceMetadataPath)) {
    missing.push("SOURCE.json metadata is missing");
  } else if (source) {
    try {
      const metadata = JSON.parse(fs.readFileSync(sourceMetadataPath, "utf8"));
      if (metadata.id !== spec.id || metadata.repository !== spec.repo || metadata.commit !== spec.ref || metadata.source_path !== spec.source_path || JSON.stringify(metadata.file_manifest) !== JSON.stringify(source.file_manifest)) {
        missing.push("SOURCE.json does not match the installer inventory and pinned source");
      }
    } catch {
      missing.push("SOURCE.json is malformed");
    }
  }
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
    integrity: { ok: integrity.ok, expected_file_count: integrity.expected_count, verified_file_count: integrity.actual_count, errors: integrity.errors },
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
fs.writeFileSync("artifacts/skills-audit/skills-verification.json", JSON.stringify(report, null, 2) + "\\n");
if (failures.length) process.exitCode = 1;
