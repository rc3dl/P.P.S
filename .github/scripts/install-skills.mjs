#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  assertSafeSkillDestination,
  repositoryCacheKey,
  safeJoin,
  validateSkillSpec
} from "./skill-installer-safety.mjs";


const root = fs.realpathSync(process.cwd());
const manifestPath = path.resolve(process.argv[2] || ".github/skills/manifest.json");
const runnerTemp = path.resolve(process.env.RUNNER_TEMP || os.tmpdir());
const requestedDest = path.resolve(process.argv[3] || process.env.SKILLS_ROOT || path.join(runnerTemp, "pps-skills"));
const dest = assertSafeSkillDestination(requestedDest, { workspace: root, tempRoot: runnerTemp });
const inventoryPath = path.resolve(process.argv[4] || "artifacts/skills-audit/skills-install.json");
const inventoryRelative = path.relative(root, inventoryPath);
if (!inventoryRelative || inventoryRelative === ".." || inventoryRelative.startsWith(".." + path.sep) || path.isAbsolute(inventoryRelative)) {
  throw new Error("Inventory output must remain inside the repository workspace");
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (!manifest || !Array.isArray(manifest.skills) || manifest.skills.length === 0) {
  throw new Error("Skill manifest must contain a non-empty skills array");
}
const ids = new Set();
for (const skill of manifest.skills) {
  validateSkillSpec(skill);
  if (ids.has(skill.id)) throw new Error("Duplicate Skill ID: " + skill.id);
  ids.add(skill.id);
}
for (const [repo, files] of Object.entries(manifest.repository_files || {})) {
  if (!/^[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+$/.test(repo) || !Array.isArray(files)) {
    throw new Error("Invalid repository_files entry: " + repo);
  }
  const filePaths = new Set();
  for (const file of files) {
    safeJoin("upstream-root-docs", file);
    if (filePaths.has(file)) throw new Error("Duplicate upstream documentation path: " + repo + "/" + file);
    filePaths.add(file);
  }
}
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
fs.mkdirSync(path.dirname(inventoryPath), { recursive: true });
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "pps-skill-fetch-"));

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024, ...options });
  if (result.status !== 0) {
    throw new Error(command + " " + args.join(" ") + " failed: " + (result.stderr || result.stdout || "exit " + result.status));
  }
  return (result.stdout || "").trim();
}
function sha256(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}
function assertNoSymlinks(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    const stat = fs.lstatSync(full);
    if (stat.isSymbolicLink()) throw new Error("Unexpected symlink in pinned archive: " + full);
    if (stat.isDirectory()) assertNoSymlinks(full);
    else if (!stat.isFile()) throw new Error("Unexpected non-regular entry in pinned archive: " + full);
  }
}
function archivePath(repoDir, ref, sourcePath, outputDir) {
  const tar = execFileSync("git", ["-C", repoDir, "archive", "--format=tar", "--prefix=payload/", ref, sourcePath], { maxBuffer: 180 * 1024 * 1024 });
  execFileSync("tar", ["-xf", "-", "-C", outputDir], { input: tar, maxBuffer: 180 * 1024 * 1024 });
}

const repos = new Map();
const installed = [];
try {
  for (const skill of manifest.skills) {
    if (!/^[a-f0-9]{40}$/.test(skill.ref)) throw new Error("Unpinned upstream ref for " + skill.id);
    const cacheKey = repositoryCacheKey(skill.repo, skill.ref);
    let repoDir = repos.get(cacheKey);
    if (!repoDir) {
      repoDir = path.join(scratch, skill.repo.replaceAll("/", "__") + "__" + skill.ref);
      fs.mkdirSync(repoDir, { recursive: true });
      run("git", ["init", "-q", repoDir]);
      run("git", ["-C", repoDir, "remote", "add", "origin", "https://github.com/" + skill.repo + ".git"]);
      run("git", ["-C", repoDir, "config", "remote.origin.promisor", "true"]);
      run("git", ["-C", repoDir, "config", "remote.origin.partialclonefilter", "blob:none"]);
      run("git", ["-C", repoDir, "fetch", "--quiet", "--filter=blob:none", "--depth=1", "origin", skill.ref]);
      console.log("FETCHED " + skill.repo + " with Git partial clone filter=blob:none; only selected Skill/resource blobs are hydrated by git archive.");
      const fetched = run("git", ["-C", repoDir, "rev-parse", "FETCH_HEAD"]);
      if (fetched !== skill.ref) throw new Error("Upstream SHA mismatch for " + skill.repo + ": " + fetched);
      repos.set(cacheKey, repoDir);
    }
    const target = safeJoin(dest, skill.id);
    const extraction = fs.mkdtempSync(path.join(scratch, "extract-"));
    archivePath(repoDir, skill.ref, skill.source_path, extraction);
    const source = safeJoin(path.join(extraction, "payload"), skill.source_path);
    assertNoSymlinks(extraction);
    if (!fs.existsSync(path.join(source, "SKILL.md"))) throw new Error("Missing SKILL.md: " + skill.repo + "/" + skill.source_path);
    fs.cpSync(source, target, { recursive: true, preserveTimestamps: true, verbatimSymlinks: false });
    fs.rmSync(extraction, { recursive: true, force: true });

    const files = [];
    function walk(dir, prefix = "") {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const abs = path.join(dir, entry.name);
        const rel = prefix ? prefix + "/" + entry.name : entry.name;
        if (entry.isSymbolicLink()) throw new Error("Unexpected symlink in pinned skill: " + skill.id + "/" + rel);
        if (entry.isDirectory()) walk(abs, rel);
        else if (entry.isFile()) files.push({ path: rel, bytes: fs.statSync(abs).size, sha256: sha256(abs) });
      }
    }
    walk(target);
    const metadata = {
      id: skill.id,
      declared_name: skill.declared_name,
      repository: skill.repo,
      commit: skill.ref,
      source_path: skill.source_path,
      mode: skill.mode,
      dependencies: skill.dependencies || [],
      chatgpt_compatibility: skill.compatibility || "not assessed",
      agent_specific_notes: skill.agent_specific || "none recorded",
      installed_path: target,
      files: files.length,
      bytes: files.reduce((sum, f) => sum + f.bytes, 0),
      file_manifest: files
    };
    fs.writeFileSync(path.join(target, "SOURCE.json"), JSON.stringify(metadata, null, 2) + "\n");
    installed.push({ ...metadata, status: "installed" });
    console.log("INSTALLED " + skill.id + " " + skill.ref + " (" + files.length + " files)");
  }

  const sourceDocs = path.join(dest, "_upstream");
  fs.mkdirSync(sourceDocs, { recursive: true });
  for (const [repo, files] of Object.entries(manifest.repository_files || {})) {
    const pinnedSkill = manifest.skills.find(skill => skill.repo === repo);
    if (!pinnedSkill) throw new Error("No pinned Skill commit for repository_files entry " + repo);
    const repoDir = repos.get(repositoryCacheKey(repo, pinnedSkill.ref));
    if (!repoDir) throw new Error("Pinned upstream checkout unavailable: " + repo + "@" + pinnedSkill.ref);
    const extraction = fs.mkdtempSync(path.join(scratch, "root-docs-"));
    const tar = execFileSync("git", ["-C", repoDir, "archive", "--format=tar", "--prefix=payload/", pinnedSkill.ref, ...files], { maxBuffer: 40 * 1024 * 1024 });
    execFileSync("tar", ["-xf", "-", "-C", extraction], { input: tar, maxBuffer: 40 * 1024 * 1024 });
    assertNoSymlinks(extraction);
    const output = safeJoin(sourceDocs, repo.replaceAll("/", "__"));
    fs.mkdirSync(output, { recursive: true });
    for (const file of files) {
      const source = safeJoin(path.join(extraction, "payload"), file);
      const target = safeJoin(output, file);
      if (fs.existsSync(source)) {
        const stat = fs.lstatSync(source);
        if (!stat.isFile() || stat.isSymbolicLink()) throw new Error("Upstream documentation entry is not a regular file: " + repo + "/" + file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(source, target);
      }
    }
  }

  const inventory = {
    schema: 1,
    generated_at: new Date().toISOString(),
    runner: process.env.RUNNER_NAME || "local",
    destination: dest,
    source_manifest: path.relative(root, manifestPath),
    skills_installed: installed.length,
    skills: installed
  };
  fs.writeFileSync(inventoryPath, JSON.stringify(inventory, null, 2) + "\n");
  console.log("INVENTORY " + inventoryPath);
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
