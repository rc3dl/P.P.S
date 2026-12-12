#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = process.cwd();
const manifestPath = path.resolve(process.argv[2] || ".github/skills/manifest.json");
const dest = path.resolve(process.argv[3] || process.env.SKILLS_ROOT || path.join(os.tmpdir(), "pps-skills"));
const inventoryPath = path.resolve(process.argv[4] || "artifacts/skills-audit/skills-install.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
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
function safeJoin(base, relative) {
  const resolved = path.resolve(base, relative);
  if (!resolved.startsWith(path.resolve(base) + path.sep)) throw new Error("Unsafe path: " + relative);
  return resolved;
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
    let repoDir = repos.get(skill.repo);
    if (!repoDir) {
      repoDir = path.join(scratch, skill.repo.replaceAll("/", "__"));
      fs.mkdirSync(repoDir, { recursive: true });
      run("git", ["init", "-q", repoDir]);
      run("git", ["-C", repoDir, "remote", "add", "origin", "https://github.com/" + skill.repo + ".git"]);
      run("git", ["-C", repoDir, "config", "remote.origin.promisor", "true"]);
      run("git", ["-C", repoDir, "config", "remote.origin.partialclonefilter", "blob:none"]);
      run("git", ["-C", repoDir, "fetch", "--quiet", "--filter=blob:none", "--depth=1", "origin", skill.ref]);
      console.log("FETCHED " + skill.repo + " with Git partial clone filter=blob:none; only selected Skill/resource blobs are hydrated by git archive.");
      const fetched = run("git", ["-C", repoDir, "rev-parse", "FETCH_HEAD"]);
      if (fetched !== skill.ref) throw new Error("Upstream SHA mismatch for " + skill.repo + ": " + fetched);
      repos.set(skill.repo, repoDir);
    }
    const target = safeJoin(dest, skill.id);
    const extraction = fs.mkdtempSync(path.join(scratch, "extract-"));
    archivePath(repoDir, "FETCH_HEAD", skill.source_path, extraction);
    const source = path.join(extraction, "payload", skill.source_path);
    if (!fs.existsSync(path.join(source, "SKILL.md"))) throw new Error("Missing SKILL.md: " + skill.repo + "/" + skill.source_path);
    fs.cpSync(source, target, { recursive: true, preserveTimestamps: true, verbatimSymlinks: true });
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
    const repoDir = repos.get(repo);
    if (!repoDir) {
      const firstSkill = manifest.skills.find(s => s.repo === repo);
      if (!firstSkill) throw new Error("No pinned commit for " + repo);
    }
    const skill = manifest.skills.find(s => s.repo === repo);
    const extraction = fs.mkdtempSync(path.join(scratch, "root-docs-"));
    const tar = execFileSync("git", ["-C", repos.get(repo), "archive", "--format=tar", "--prefix=payload/", "FETCH_HEAD", ...files], { maxBuffer: 40 * 1024 * 1024 });
    execFileSync("tar", ["-xf", "-", "-C", extraction], { input: tar, maxBuffer: 40 * 1024 * 1024 });
    const output = path.join(sourceDocs, repo.replaceAll("/", "__"));
    fs.mkdirSync(output, { recursive: true });
    for (const file of files) {
      const source = path.join(extraction, "payload", file);
      if (fs.existsSync(source)) fs.copyFileSync(source, path.join(output, file));
    }
    fs.rmSync(extraction, { recursive: true, force: true });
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
