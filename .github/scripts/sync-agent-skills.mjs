#!/usr/bin/env node
// Vendors the lightweight pinned Skills into .agents/skills, where Codex discovers them natively.
//   node sync-agent-skills.mjs          copy from the verified install (run `npm run skills:install` first)
//   node sync-agent-skills.mjs --check  offline: every vendored file still matches its pinned hash
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { compareFileManifests } from "./skill-integrity.mjs";

const manifest = JSON.parse(fs.readFileSync(".github/skills/manifest.json", "utf8"));
const config = JSON.parse(fs.readFileSync(".github/skills/agent-skills.json", "utf8"));
const specs = new Map(manifest.skills.map(skill => [skill.id, skill]));
const target = path.resolve(".agents/skills");
const ADDED = new Set(["SOURCE.json", "agents/openai.yaml"]);
const hash = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

function walk(dir, prefix = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(item => {
    const full = path.join(dir, item.name), rel = prefix + item.name;
    if (item.isDirectory()) return walk(full, rel + "/");
    if (!item.isFile()) throw new Error("Unsupported entry: " + full);
    return [{ path: rel, bytes: fs.statSync(full).size, sha256: hash(full) }];
  });
}
function description(id) {
  const front = fs.readFileSync(path.join(target, id, "SKILL.md"), "utf8").match(/^---\s*\n([\s\S]*?)\n---/)[1];
  const lines = front.split("\n"), start = lines.findIndex(line => line.startsWith("description:"));
  let text = lines[start].slice("description:".length).trim().replace(/^[>|]-?$/, "");
  for (let i = start + 1; i < lines.length && /^\s/.test(lines[i]); i++) text += " " + lines[i].trim();
  text = text.trim().replace(/^["']|["']$/g, "");
  const sentence = text.match(/^.*?[.!?](?=\s|$)/)?.[0] || text;
  return (sentence.length > 180 ? sentence.slice(0, 177) + "..." : sentence).replaceAll("|", "\\|");
}
function renderIndex() {
  return ["# Skills incluidas", "",
    "Generado por `npm run skills:sync`; no editar a mano. Abre solo las que necesite la tarea.", "",
    "| Skill | Para qué sirve | Se activa sola en Codex |", "|---|---|---|",
    ...config.vendored.map(id => `| [${id}](skills/${id}/SKILL.md) | ${description(id)} | ${config.explicit_only.includes(id) ? "no, pídela con $" + id : "sí"} |`),
    "", "Bajo demanda, por tamaño o porque dependen de otra tecnología (`npm run skills:install`): " +
      manifest.skills.map(s => s.id).filter(id => !config.vendored.includes(id)).join(", ") + ".", ""].join("\n");
}
for (const id of [...config.vendored, ...config.explicit_only]) if (!specs.has(id)) throw new Error("Not in manifest: " + id);

if (!process.argv.includes("--check")) {
  const source = path.resolve(process.env.SKILLS_ROOT || path.join(process.env.RUNNER_TEMP || os.tmpdir(), "pps-skills"));
  for (const id of config.vendored) if (!fs.existsSync(path.join(source, id, "SOURCE.json"))) throw new Error("Missing " + id + " in " + source + "; run npm run skills:install first");
  fs.rmSync(target, { recursive: true, force: true });
  const licenses = path.resolve(".agents/licenses");
  fs.rmSync(licenses, { recursive: true, force: true });
  fs.mkdirSync(licenses, { recursive: true });
  for (const id of config.vendored) {
    const to = path.join(target, id), record = JSON.parse(fs.readFileSync(path.join(source, id, "SOURCE.json"), "utf8"));
    fs.cpSync(path.join(source, id), to, { recursive: true });
    fs.writeFileSync(path.join(to, "SOURCE.json"), JSON.stringify({
      id, repository: record.repository, commit: record.commit, source_path: record.source_path, file_manifest: record.file_manifest
    }, null, 2) + "\n");
    if (config.explicit_only.includes(id)) {
      fs.mkdirSync(path.join(to, "agents"), { recursive: true });
      fs.writeFileSync(path.join(to, "agents/openai.yaml"), "policy:\n  allow_implicit_invocation: false\n");
    }
    const slug = record.repository.replace("/", "__"), license = path.join(source, "_upstream", slug, "LICENSE");
    if (fs.existsSync(license)) fs.copyFileSync(license, path.join(licenses, slug + ".txt"));
  }
  fs.writeFileSync(".agents/INDEX.md", renderIndex());
}

const errors = [];
const present = fs.existsSync(target) ? fs.readdirSync(target).sort() : [];
if (JSON.stringify(present) !== JSON.stringify([...config.vendored].sort())) errors.push("Skill folders differ from agent-skills.json");
for (const id of config.vendored.filter(id => present.includes(id))) {
  const base = path.join(target, id), spec = specs.get(id);
  const record = JSON.parse(fs.readFileSync(path.join(base, "SOURCE.json"), "utf8"));
  if (record.repository !== spec.repo || record.commit !== spec.ref || record.source_path !== spec.source_path) errors.push(id + ": pin differs from manifest");
  const result = compareFileManifests(record.file_manifest, walk(base).filter(file => !ADDED.has(file.path)));
  if (!result.ok) errors.push(id + ": " + result.errors.join("; "));
  if (config.explicit_only.includes(id) !== fs.existsSync(path.join(base, "agents/openai.yaml"))) errors.push(id + ": invocation policy differs");
}
if (!errors.length && fs.readFileSync(".agents/INDEX.md", "utf8") !== renderIndex()) errors.push(".agents/INDEX.md is stale");
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("OK " + config.vendored.length + " Skills en .agents/skills coinciden con sus versiones fijadas");
