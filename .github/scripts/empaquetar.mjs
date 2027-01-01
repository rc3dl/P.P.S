#!/usr/bin/env node
// Builds sistema-web.zip: only what someone needs to make pages with ChatGPT, ready to unzip at the root of any project.
//   node .github/scripts/empaquetar.mjs [salida.zip]
// Everything lives in chatgpt-gratis/ and paginas/, plus workflows with their own names, so it never replaces a project's
// package.json, README or agent files. memoria/ (what ChatGPT knows about its owner) is never packed. Needs the zip command.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const out = path.resolve(process.argv[2] ?? "artifacts/sistema-web.zip");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sistema-web-"));
const copy = (from, to) => { fs.mkdirSync(path.dirname(path.join(dir, to)), { recursive: true }); fs.cpSync(from, path.join(dir, to), { recursive: true }); };
const walk = at => fs.readdirSync(at, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(at, e.name)) : [path.join(at, e.name)]);
const TOOLS = "chatgpt-gratis/herramientas";

copy("chatgpt-gratis", "chatgpt-gratis");
const docs = walk(path.join(dir, "chatgpt-gratis")).filter(f => f.endsWith(".md")).map(f => fs.readFileSync(f, "utf8")).join("\n");
for (const skill of new Set([...docs.matchAll(/\.agents\/skills\/([\w-]+)/g)].map(m => m[1]))) copy(".agents/skills/" + skill, "chatgpt-gratis/skills/" + skill);
copy(".agents/licenses", "chatgpt-gratis/skills/licencias");
copy(".agents/THIRD_PARTY.md", "chatgpt-gratis/skills/CREDITOS.md");
for (const shared of ["paginas/licencias", "paginas/librerias"]) if (fs.existsSync(shared)) copy(shared, shared);
const registry = fs.readFileSync("paginas/REGISTRO.md", "utf8");
fs.mkdirSync(path.join(dir, "paginas"), { recursive: true });
fs.writeFileSync(path.join(dir, "paginas/REGISTRO.md"), registry.slice(0, registry.indexOf("\n", registry.indexOf("|---")) + 1));

// Scripts named by the workflows, and everything those scripts import.
const flows = ["revisar-paginas.yml", "investigar.yml", "publicar.yml", "memoria.yml"].filter(name => fs.existsSync(".github/workflows/" + name));
const scripts = new Set(), queue = flows.flatMap(name => [...fs.readFileSync(".github/workflows/" + name, "utf8").matchAll(/\.github\/scripts\/([\w-]+\.mjs)/g)].map(m => m[1]));
while (queue.length) {
  const name = queue.pop(); if (scripts.has(name)) continue;
  scripts.add(name); copy(".github/scripts/" + name, TOOLS + "/" + name);
  queue.push(...[...fs.readFileSync(".github/scripts/" + name, "utf8").matchAll(/["']\.\/([\w-]+\.mjs)["']/g)].map(m => m[1]));
}
for (const name of flows) copy(".github/workflows/" + name, ".github/workflows/web-" + name);

fs.writeFileSync(path.join(dir, TOOLS, ".gitignore"), "node_modules/\n");
// The tools keep their own dependencies, at the exact version and integrity tested here.
const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8")), version = lock.packages["node_modules/@playwright/test"].version;
const own = { name: "herramientas-web", private: true, type: "module", dependencies: { "@playwright/test": version } }, packages = { "": own };
const add = name => { const at = "node_modules/" + name, found = lock.packages[at]; if (!found || packages[at]) return; const { dev, devOptional, ...rest } = found; packages[at] = rest; Object.keys({ ...found.dependencies, ...found.optionalDependencies }).forEach(add); };
add("@playwright/test");
fs.writeFileSync(path.join(dir, TOOLS, "package.json"), JSON.stringify(own, null, 2) + "\n");
fs.writeFileSync(path.join(dir, TOOLS, "package-lock.json"), JSON.stringify({ name: own.name, lockfileVersion: 3, requires: true, packages }, null, 2) + "\n");

for (const file of walk(dir).filter(f => /\.(md|txt|ya?ml|mjs)$/.test(f) && !f.includes(path.join("chatgpt-gratis", "skills")))) {
  const text = fs.readFileSync(file, "utf8");
  const next = text.replaceAll(".github/scripts/", TOOLS + "/").replaceAll(".agents/skills/", "chatgpt-gratis/skills/").replaceAll("../../.agents/licenses/", "../skills/licencias/")
    .replaceAll("rc3dl/P.P.S", "[TU USUARIO/TU REPOSITORIO]").replaceAll("claude/project-thread-tsiwd5", "[TU RAMA]")
    .replace(/(\.github\/workflows\/)(revisar-paginas|investigar|publicar|memoria)\.yml/g, "$1web-$2.yml")
    .replace(/^( *)cache: npm$/gm, "$1cache: npm\n$1cache-dependency-path: " + TOOLS + "/package-lock.json")
    .replaceAll("npm ci ", "npm ci --prefix " + TOOLS + " ").replaceAll("npx playwright", "npx --prefix " + TOOLS + " playwright");
  if (next !== text) fs.writeFileSync(file, next);
}
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.rmSync(out, { force: true });
execFileSync("zip", ["-qr", "-X", out, "."], { cwd: dir });
console.log(out + ": " + walk(dir).length + " archivos, " + Math.round(fs.statSync(out).size / 1000) + " KB");
fs.rmSync(dir, { recursive: true });
