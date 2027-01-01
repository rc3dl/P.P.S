#!/usr/bin/env node
// Puts approved pages on the "publicado" branch, which holds only what visitors may see. A hosting service serves its sitio/ folder.
//   node publish-pages.mjs              publish, push and check the links
//   node publish-pages.mjs --probar     only say what would happen
// A page is approved by paginas/NOMBRE/publicar.json: {"version": 1, "aprobado": "words of the owner"}.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { creditProblems, parseCredits } from "./check-credits.mjs";

const TARGET = "publicado";
const NAME = /^[a-z0-9][a-z0-9-]{0,50}$/;
const PUBLIC = /\.(html|css|js|mjs|svg|png|jpe?g|webp|avif|gif|ico|woff2?|mp4|webm|mp3|pdf)$/i;
// Shared libraries kept next to the pages. They are published once, whole, with their licenses.
const LIBRARY = /^\.\.[\\/]librerias[\\/][^\\/]+\.(?:js|css)$/;
const DRAFT = /^(?:portada-(?:[abc]|elegida)|dibujo)\.html$/;
const MAX_BYTES = 25 * 1024 * 1024;
const NOT_FOUND = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Página no encontrada</title><body style="font:18px/1.5 system-ui;margin:15vh auto;max-width:30rem;padding:0 1.5rem"><h1>Esta página no existe</h1><p>Revisa el enlace: puede faltar o sobrar una letra.</p></body></html>\n`;

export function parseApproval(text) {
  let data;
  try { data = JSON.parse(text); } catch { return { error: "publicar.json no es JSON válido." }; }
  if (!Number.isInteger(data?.version) || data.version < 1) return { error: 'publicar.json necesita "version": un número entero desde 1.' };
  if (typeof data.aprobado !== "string" || data.aprobado.trim().length < 2 || /^\[/.test(data.aprobado.trim())) return { error: 'publicar.json necesita "aprobado": las palabras con las que la persona pidió publicar.' };
  return { version: data.version };
}

export function publicFiles(folder) {
  return fs.readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter(item => item.isFile() && PUBLIC.test(item.name) && !DRAFT.test(item.name))
    .map(item => path.relative(folder, path.join(item.parentPath, item.name)))
    .filter(name => !name.split(path.sep).some(part => part.startsWith(".") || part === "fuente")).sort();
}

// Missing data shows up as [TELÉFONO] anywhere, including scripts, or as any other bracketed text a visitor would read.
export function placeholders(html) {
  const readable = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "");
  const found = [
    ...html.replace(/<!--[\s\S]*?-->/g, "").matchAll(/(?<![\w)\]])\[[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ0-9 _/-]{2,}\]/g),
    ...readable.matchAll(/\[[^\[\]<>\n]*\p{L}{2}[^\[\]<>\n]*\]/gu),
  ].map(match => match[0]);
  for (const match of readable.matchAll(/(?:wa\.me\/|tel:)(?![+\d(])([^"'?\s<]*)/g)) if (!match[1].startsWith("[")) found.push(match[0]);
  return [...new Set(found)];
}

export function pageProblems(folder) {
  if (!fs.existsSync(path.join(folder, "index.html"))) return ["No hay index.html en la carpeta."];
  const files = publicFiles(folder), problems = [];
  const pieces = path.join(folder, "piezas");
  for (const name of fs.existsSync(pieces) ? fs.readdirSync(pieces).filter(file => /\.[jt]sx$/.test(file)) : []) {
    for (const gap of new Set(fs.readFileSync(path.join(pieces, name), "utf8").match(/\[[A-ZÁÉÍÓÚÑ]{3,}(?:[ ,][^\]\n]*| ?\d*)\]/g))) problems.push(`Falta un dato real en piezas/${name}: ${gap}.`);
  }
  for (const name of files) {
    const full = path.join(folder, name);
    if (fs.statSync(full).size > MAX_BYTES) problems.push(`${name} pesa más de 25 MB.`);
    if (!/\.(html|css)$/i.test(name)) continue;
    const text = fs.readFileSync(full, "utf8");
    if (name.endsWith(".html")) {
      for (const gap of placeholders(text)) problems.push(`Falta un dato real: ${gap}.`);
      problems.push(...creditProblems(full));
    }
    const code = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, tag => tag.slice(0, tag.indexOf(">") + 1));
    const links = [...code.matchAll(/\s(?:src|href|poster)\s*=\s*(["'])(.*?)\1/gi), ...code.matchAll(/\burl\(\s*(["']?)(.*?)\1\s*\)/gi)].map(match => match[2].trim());
    for (const set of code.matchAll(/\ssrcset\s*=\s*(["'])(.*?)\1/gi)) if (!set[2].includes("data:")) links.push(...set[2].split(",").map(part => part.trim().split(/\s+/)[0]));
    for (const link of new Set(links)) {
      if (!link || /^(#|\/\/|[a-z][a-z0-9+.-]*:)/i.test(link) || link.startsWith("[")) continue;
      let local = link.split(/[?#]/)[0];
      try { local = decodeURIComponent(local); } catch { /* keep it as written */ }
      if (!local) continue;
      const wanted = local.startsWith("/") ? null : path.normalize(path.join(path.dirname(name), local.endsWith("/") ? local + "index.html" : local));
      if (wanted && LIBRARY.test(wanted) && fs.existsSync(path.join(folder, wanted))) continue;
      if (!wanted || !files.includes(wanted)) problems.push(`${name} usa "${link.slice(0, 80)}", que no se publicará: debe ser un archivo de esta misma carpeta o de ../librerias/, con el nombre exacto.`);
    }
  }
  return [...new Set(problems)];
}

// Updates a checkout of the published branch. Each page belongs to the branch that published it, so an old copy of the
// system cannot overwrite it. Publishing only happens when "version" changes: unfinished rounds never reach visitors.
export function applyPages({ pages, site, branch, commit, branchExists }) {
  const ledger = path.join(site, "publicado.json");
  const state = fs.existsSync(ledger) ? JSON.parse(fs.readFileSync(ledger, "utf8")) : {};
  const report = [];
  const names = fs.existsSync(pages) ? fs.readdirSync(pages, { withFileTypes: true }).filter(item => item.isDirectory()).map(item => item.name) : [];
  for (const name of names) {
    const folder = path.join(pages, name), request = path.join(folder, "publicar.json");
    if (!fs.existsSync(request)) continue;
    const say = (status, problems = []) => report.push({ name, status, problems });
    if (name === "librerias" || name === "licencias") { say("error", ["Ese nombre está reservado: cambia el de la carpeta."]); continue; }
    if (!NAME.test(name)) { say("error", ["El nombre de la carpeta solo puede tener minúsculas sin tilde, números y guiones."]); continue; }
    const { version, error } = parseApproval(fs.readFileSync(request, "utf8"));
    if (error) { say("error", [error]); continue; }
    const before = state[name];
    if (before && before.rama !== branch && branchExists(before.rama)) {
      if (before.version !== version) say("error", [`Esta página se publicó desde la rama ${before.rama}. Trabaja ahí.`]);
      continue;
    }
    if (before?.version === version) { if (before.estado === "publicada") say("igual"); continue; }
    const problems = pageProblems(folder);
    if (problems.length) { say("error", problems); continue; }
    const out = path.join(site, "sitio", name);
    fs.rmSync(out, { recursive: true, force: true });
    for (const file of publicFiles(folder)) {
      fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
      fs.copyFileSync(path.join(folder, file), path.join(out, file));
    }
    const shared = path.join(pages, "librerias");
    if (fs.existsSync(shared) && publicFiles(folder).some(file => file.endsWith(".html") && fs.readFileSync(path.join(folder, file), "utf8").includes("../librerias/"))) {
      for (const file of publicFiles(shared)) {
        const to = path.join(site, "sitio", "librerias", file);
        fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(shared, file), to);
      }
      if (fs.existsSync(path.join(shared, "LICENCIAS.md"))) fs.copyFileSync(path.join(shared, "LICENCIAS.md"), path.join(site, "sitio", "librerias", "licencias.txt"));
    }
    const credits = path.join(folder, "CREDITOS.md");
    if (fs.existsSync(credits)) {
      const text = fs.readFileSync(credits, "utf8");
      fs.writeFileSync(path.join(out, "creditos.txt"), text);
      for (const license of new Set(parseCredits(text).map(item => item.license))) {
        const source = path.join(pages, "licencias", license + ".txt");
        if (!/^[\w.-]+$/.test(license) || !fs.existsSync(source)) continue;
        fs.mkdirSync(path.join(out, "licencias"), { recursive: true });
        fs.copyFileSync(source, path.join(out, "licencias", license + ".txt"));
      }
    }
    const stamp = `${name} v${version} ${commit}`;
    fs.writeFileSync(path.join(out, "publicacion.txt"), stamp + "\n");
    state[name] = { estado: "publicada", version, rama: branch, sello: stamp };
    say("publicada");
  }
  for (const [name, entry] of Object.entries(state)) {
    if (entry.estado !== "publicada" || entry.rama !== branch || fs.existsSync(path.join(pages, name, "publicar.json"))) continue;
    fs.rmSync(path.join(site, "sitio", name), { recursive: true, force: true });
    state[name] = { ...entry, estado: "retirada" };
    report.push({ name, status: "retirada", problems: [] });
  }
  if (Object.keys(state).length) {
    fs.mkdirSync(path.join(site, "sitio"), { recursive: true });
    fs.writeFileSync(path.join(site, "sitio", "404.html"), NOT_FOUND);
    fs.writeFileSync(ledger, JSON.stringify(state, null, 2) + "\n");
  }
  return { report, state };
}

export function siteAddress(pages) {
  const file = path.join(pages, "sitio.json");
  if (!fs.existsSync(file)) return {};
  try {
    const url = new URL(JSON.parse(fs.readFileSync(file, "utf8")).direccion);
    if (url.protocol === "https:" && !url.username && !url.search && !url.hash) return { address: url.href.replace(/\/*$/, "/") };
  } catch { /* reported below */ }
  return { error: 'paginas/sitio.json debe ser {"direccion": "https://NOMBRE.pages.dev"}.' };
}

// The link counts as working only when the published copy itself answers, not just any page.
export async function waitForPage(url, stamp, { tries = 20, pause = 12000 } = {}) {
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise(resolve => setTimeout(resolve, pause));
    try {
      const answer = await fetch(`${url}publicacion.txt?r=${Date.now()}`, { signal: AbortSignal.timeout(10000) });
      if (answer.ok && (await answer.text()).trim() === stamp) return (await fetch(url, { signal: AbortSignal.timeout(10000) })).ok;
    } catch { /* not ready yet */ }
  }
  return false;
}

function git(cwd, ...args) {
  const run = spawnSync("git", args, { cwd, encoding: "utf8" });
  return { ok: run.status === 0, out: run.stdout.trim(), err: run.stderr.trim() };
}
function must(result, what) { if (!result.ok) throw new Error(`${what}: ${result.err}`); return result.out; }

export function publish({ root, branch, dry = false }) {
  const origin = must(git(root, "remote", "get-url", "origin"), "No encuentro el repositorio remoto");
  const commit = must(git(root, "rev-parse", "--short=12", "HEAD"), "No encuentro el commit");
  for (let attempt = 1; ; attempt++) {
    const heads = must(git(root, "ls-remote", "--heads", "origin"), "No pude leer las ramas").split("\n").map(line => line.split("refs/heads/")[1]);
    const site = fs.mkdtempSync(path.join(os.tmpdir(), "publicado-"));
    try {
      if (heads.includes(TARGET)) must(git(root, "clone", "-q", "--depth=1", "--branch", TARGET, origin, site), "No pude abrir la rama publicado");
      else { must(git(site, "init", "-q", "-b", TARGET), "No pude crear la rama"); must(git(site, "remote", "add", "origin", origin), "No pude enlazar la rama"); }
      const result = applyPages({ pages: path.join(root, "paginas"), site, branch, commit, branchExists: name => heads.includes(name) });
      must(git(site, "add", "-A"), "No pude preparar los archivos");
      const names = result.report.filter(item => ["publicada", "retirada"].includes(item.status)).map(item => `${item.name} ${item.status}`);
      if (dry || !names.length) return result;
      must(git(site, "-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com", "commit", "-q", "-m", "publicar: " + names.join(", ")), "No pude guardar");
      const push = git(site, "push", "-q", "origin", `HEAD:refs/heads/${TARGET}`);
      if (push.ok) return result;
      if (attempt === 3) throw new Error("No pude subir la rama publicado: " + push.err);
    } finally { fs.rmSync(site, { recursive: true, force: true }); }
  }
}

async function main() {
  const root = process.cwd(), dry = process.argv.includes("--probar");
  const branch = process.env.RAMA || must(git(root, "branch", "--show-current"), "No sé en qué rama estoy");
  const { report, state } = publish({ root, branch, dry });
  const { address, error } = siteAddress(path.join(root, "paginas"));
  const lines = ["## Publicar páginas", ""];
  let failed = Boolean(error);
  if (error) lines.push("- " + error);
  if (!report.length) lines.push("No hay ninguna página aprobada para publicar en esta rama.");
  for (const { name, status, problems } of report) {
    if (status === "error") {
      failed = true;
      lines.push(`### ${name}: NO se publicó`, ...problems.map((text, i) => `${i + 1}. ${text}`), state[name]?.estado === "publicada" ? "La versión anterior sigue en internet." : "", "");
    } else if (status === "retirada") lines.push(`- ${name}: ${dry ? "se retiraría" : "retirada"}. El enlace deja de funcionar en unos minutos.`);
    else if (dry) lines.push(`- ${name}: ${status === "igual" ? "sin cambios; para actualizarla sube el número de version" : "se publicaría"}.`);
    else if (!address) lines.push(`- ${name}: lista en la rama ${TARGET}, pero TODAVÍA SIN ENLACE. Falta conectar el alojamiento una sola vez: chatgpt-gratis/PUBLICAR.md.`);
    else {
      const url = `${address}${name}/`, works = await waitForPage(url, state[name].sello, status === "igual" ? { tries: 2 } : {});
      if (!works) failed = true;
      lines.push(works ? `- ${name}: EN INTERNET, comprobado: ${url}` : `- ${name}: guardada, pero ${url} todavía no muestra esta versión. Mira el estado en el panel del alojamiento.`);
    }
  }
  const text = lines.join("\n") + "\n";
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
