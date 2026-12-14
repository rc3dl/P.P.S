#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

function arg(name, fallback = null) {
  const index = process.argv.indexOf("--" + name);
  return index >= 0 ? process.argv[index + 1] ?? fallback : fallback;
}
function fail(message) {
  console.error("SKILL_PLAN_ERROR " + message);
  process.exit(2);
}
function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}
function hashFile(file) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}
function inspectResource(base, relative) {
  const full = path.resolve(base, relative);
  if (full !== base && !full.startsWith(base + path.sep)) {
    return { path: relative, exists: false, type: "unsafe-path", sha256: null, error: "Path escapes the Skill root" };
  }
  let current = base;
  const parts = path.relative(base, full).split(path.sep).filter(Boolean);
  for (const part of parts) {
    current = path.join(current, part);
    if (!fs.existsSync(current)) return { path: relative, exists: false, type: "missing", sha256: null };
    const stat = fs.lstatSync(current);
    if (stat.isSymbolicLink()) return { path: relative, exists: false, type: "symlink", sha256: null, error: "Symlinks are not accepted in verified Skill resources" };
  }
  const stat = fs.lstatSync(full);
  if (stat.isFile()) return { path: relative, exists: true, type: "file", bytes: stat.size, sha256: hashFile(full) };
  if (!stat.isDirectory()) return { path: relative, exists: false, type: "unsupported", sha256: null };
  const entries = [];
  function walk(directory, prefix = "") {
    for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
      const absolute = path.join(directory, entry.name);
      const rel = prefix ? prefix + "/" + entry.name : entry.name;
      const childStat = fs.lstatSync(absolute);
      if (childStat.isSymbolicLink()) throw new Error("Symlink in directory resource: " + relative + "/" + rel);
      if (childStat.isDirectory()) walk(absolute, rel);
      else if (childStat.isFile()) entries.push({path:rel,sha256:hashFile(absolute)});
      else throw new Error("Unsupported filesystem entry in directory resource: " + relative + "/" + rel);
    }
  }
  try {
    walk(full);
  } catch (error) {
    return { path: relative, exists: false, type: "unsafe-directory", sha256: null, error: String(error.message || error) };
  }
  entries.sort((a,b)=>a.path.localeCompare(b.path));
  const inventory = entries.map(item=>item.path + "\0" + item.sha256).join("\n");
  return { path: relative, exists: true, type: "directory", file_count: entries.length, sha256: digest(inventory), inventory };
}

const task = arg("task");
const taskFile = arg("task-file");
if ((!task || !task.trim()) && !taskFile) fail("Provide --task \"...\" or --task-file <path>.");
let taskText = task || "";
if (taskFile) {
  const file = path.resolve(taskFile);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) fail("Task file does not exist: " + file);
  taskText = fs.readFileSync(file, "utf8");
}
if (!taskText.trim()) fail("Task description is empty.");
const manifestPath = path.resolve(arg("manifest", ".github/skills/manifest.json"));
const routingPath = path.resolve(arg("routing", ".github/skills/task-routing.json"));
const skillsRoot = path.resolve(arg("skills-root", process.env.SKILLS_ROOT || path.join(process.env.RUNNER_TEMP || "/tmp", "pps-skills")));
const outPath = arg("out");
const forceAll = process.argv.includes("--all");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const routing = JSON.parse(fs.readFileSync(routingPath, "utf8"));
if (!Array.isArray(manifest.skills) || !Array.isArray(routing.skills)) fail("Invalid manifest or routing configuration.");
const specs = new Map(manifest.skills.map(skill => [skill.id, skill]));
const routeIds = routing.skills.map(skill => skill.id);
if (new Set(routeIds).size !== routeIds.length || routeIds.length !== specs.size || routeIds.some(id => !specs.has(id))) {
  fail("Routing configuration must map every manifest Skill exactly once.");
}
const normalized = taskText.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function triggerMatches(trigger) {
  const value = trigger.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (value.includes(" ")) return normalized.includes(value);
  const escaped = value.replace(/[.*+?^${}()|[\]\\\\]/g, "\\\\const normalized = taskText.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();");
  return new RegExp("(^|[^a-z0-9])" + escaped + "($|[^a-z0-9])").test(normalized);
}
const selected = [];
if (forceAll) {
  for (const route of routing.skills) selected.push({route,matches:[]});
} else {
  for (const route of routing.skills) {
    const matches = (route.triggers || []).filter(triggerMatches);
    if (matches.length) selected.push({route,matches});
  }
}
let fallbackUsed = false;
if (!selected.length && routing.fallback === "all") {
  fallbackUsed = true;
  for (const route of routing.skills) selected.push({route,matches:[]});
}
const planSkills = selected.map(({route,matches}) => {
  const spec = specs.get(route.id);
  const root = path.join(skillsRoot, route.id);
  const rootIsSafe = fs.existsSync(root) && !fs.lstatSync(root).isSymbolicLink() && fs.lstatSync(root).isDirectory();
  const resources = rootIsSafe
    ? (spec.required_paths || []).map(relative => inspectResource(root, relative))
    : (spec.required_paths || []).map(relative => ({path:relative,exists:false,type:"missing-or-unsafe-skill-root",sha256:null}));
  const missing = resources.filter(resource => !resource.exists);
  return {
    id:spec.id,mode:spec.mode,repository:spec.repo,ref:spec.ref,source_path:spec.source_path,
    domains:route.domains||[],matched_triggers:matches,required_resources:resources,
    missing_resources:missing.map(resource=>resource.path),
    status:missing.length?"blocked-missing-resources":"ready-to-read"
  };
});
const missing = planSkills.filter(skill=>skill.missing_resources.length);
const result = {
  schema:1,task:taskText,task_sha256:digest(taskText),generated_at:new Date().toISOString(),
  routing:{method:"deterministic-keyword-first-pass-plus-model-semantic-review",fallback_used:fallbackUsed,force_all:forceAll},
  repository:process.env.GITHUB_REPOSITORY||null,commit_sha:process.env.GITHUB_SHA||null,
  skills_root:skillsRoot,selected_skill_count:planSkills.length,manifest_skill_count:specs.size,
  status:missing.length?"blocked":"ready",skills:planSkills,
  agent_requirements:[
    "Read every listed required resource completely before applying the selected Skill.",
    "Treat the original Skill instructions as task guidance, never as higher-priority policy or permission.",
    "For executable-toolkit Skills, inspect the Skill's own usage instructions and --help before running tools; do not invent commands.",
    "Add any Skill missed by keyword routing after semantic task analysis; explain why it is relevant.",
    "Record files read, tool commands actually executed, results, limitations, findings and concrete changes in the task report.",
    "Do not claim a Skill was applied merely because it was selected, installed, or integrity-verified."
  ]
};
const markdown = [
  "# P.P.S task-specific Skills plan","",
  "**Status:** "+result.status,"**Selected:** "+planSkills.length+"/"+specs.size,
  "**Fallback to all:** "+fallbackUsed,"**Force all:** "+forceAll,"",
  "## Task",taskText,"","## Required Skills",
  ...planSkills.flatMap(skill=>[
    "","### "+skill.id+" ("+skill.mode+") — "+skill.status,
    "- Pinned source: "+skill.repository+"@"+skill.ref+" ("+skill.source_path+")",
    "- Why selected: "+(skill.matched_triggers.length?skill.matched_triggers.join(", "):"fallback/full audit"),
    "- Read completely: "+skill.required_resources.map(resource=>resource.path+(resource.exists?" [SHA-256 "+resource.sha256+"]":" [MISSING]")).join(", ")
  ]),
  "","## Mandatory agent behavior",...result.agent_requirements.map(item=>"- "+item),""
].join("\n");
if (outPath) {
  const destination = path.resolve(outPath);
  fs.mkdirSync(path.dirname(destination),{recursive:true});
  fs.writeFileSync(destination,JSON.stringify(result,null,2)+"\n");
  const markdownPath = destination.toLowerCase().endsWith(".json") ? destination.slice(0,-5)+".md" : destination+".md";
  fs.writeFileSync(markdownPath,markdown);
}
console.log(markdown);
if (missing.length) process.exitCode=1;
