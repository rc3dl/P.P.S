import fs from "node:fs";
import path from "node:path";

export function isSafeRelativePath(value) {
  return typeof value === "string" &&
    value.length > 0 &&
    !value.includes("\\\\") &&
    !value.includes("\\0") &&
    !value.startsWith("/") &&
    !/^[A-Za-z]:/.test(value) &&
    !value.split("/").some(part => part === "" || part === "." || part === "..");
}

export function safeJoin(base, relative) {
  if (!isSafeRelativePath(relative)) throw new Error("Unsafe path: " + relative);
  const resolved = path.resolve(base, ...relative.split("/"));
  const rel = path.relative(path.resolve(base), resolved);
  if (!rel || rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) {
    throw new Error("Unsafe path: " + relative);
  }
  return resolved;
}

export function repositoryCacheKey(repository, ref) {
  return String(repository) + "@" + String(ref);
}

export function validateSkillSpec(skill) {
  if (!skill || typeof skill !== "object" || Array.isArray(skill)) throw new Error("Invalid Skill specification");
  if (typeof skill.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(skill.id)) throw new Error("Invalid Skill ID");
  if (typeof skill.repo !== "string" || !/^[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+$/.test(skill.repo)) throw new Error("Invalid upstream repository for " + skill.id);
  if (typeof skill.ref !== "string" || !/^[a-f0-9]{40}$/.test(skill.ref)) throw new Error("Unpinned upstream ref for " + skill.id);
  if (!isSafeRelativePath(skill.source_path)) throw new Error("Unsafe source path for " + skill.id);
  if (typeof skill.declared_name !== "string" || !skill.declared_name.trim()) throw new Error("Missing declared Skill name for " + skill.id);
  if (!Array.isArray(skill.required_paths) || !skill.required_paths.every(isSafeRelativePath)) throw new Error("Invalid required_paths for " + skill.id);
  if (new Set(skill.required_paths).size !== skill.required_paths.length) throw new Error("Duplicate required_paths for " + skill.id);
  return true;
}

export function assertSafeSkillDestination(candidate, { workspace = process.cwd(), tempRoot = process.env.RUNNER_TEMP || requireTempRoot() } = {}) {
  const tempPath = path.resolve(tempRoot);
  const tempReal = fs.realpathSync(tempPath);
  const destination = path.resolve(candidate);
  const parentReal = fs.realpathSync(path.dirname(destination));
  if (parentReal !== tempReal || path.basename(destination) !== "pps-skills") {
    throw new Error("Skill destination must be the dedicated runner-temp pps-skills directory");
  }
  const withinOrEqual = (parent, child) => {
    const relative = path.relative(parent, child);
    return relative === "" || (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative));
  };
  const workspaceReal = fs.realpathSync(path.resolve(workspace));
  if (withinOrEqual(destination, workspaceReal) || withinOrEqual(workspaceReal, destination)) {
    throw new Error("Skill destination must not overlap the repository workspace");
  }
  if (fs.existsSync(destination)) {
    const stat = fs.lstatSync(destination);
    if (stat.isSymbolicLink()) throw new Error("Skill destination must not be a symbolic link");
    if (!stat.isDirectory()) throw new Error("Skill destination exists and is not a directory");
    const destinationReal = fs.realpathSync(destination);
    if (path.dirname(destinationReal) !== tempReal || path.basename(destinationReal) !== "pps-skills") {
      throw new Error("Skill destination resolves outside runner temp");
    }
  }
  return destination;
}

function requireTempRoot() {
  return osTempDir();
}

function osTempDir() {
  return process.platform === "win32"
    ? process.env.TEMP || process.env.TMP || "C:\\\\Windows\\\\Temp"
    : "/tmp";
}
