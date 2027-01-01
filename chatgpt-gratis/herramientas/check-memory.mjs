#!/usr/bin/env node
// Checks memoria/: nothing was lost when a file was rewritten, newer facts replaced older ones properly,
// nothing private is in a public repository, and no page still shows an old value.
//   node chatgpt-gratis/herramientas/check-memory.mjs     (REPO_PRIVADO=true|false, HOY=AAAA-MM-DD)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SECTIONS = ["ahora", "temporal", "pendiente", "antes", "olvidado"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const plain = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const numbers = text => [...new Set((text.match(/\d(?:[\d.,:]*\d)?/g) || []))];
const validDay = day => DAY.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);

export function parseMemory(text) {
  const entries = [], broken = []; let section = "";
  text.split(/\r?\n/).forEach((line, i) => {
    const title = line.match(/^##\s+(.+?)\s*$/);
    if (title) { section = plain(title[1]); if (!SECTIONS.includes(section)) broken.push({ line: i + 1, why: `la sección "${title[1]}" no existe; usa Ahora, Temporal, Pendiente, Antes u Olvidado` }); return; }
    if (!/^\s*[-*]\s/.test(line)) { if (section && line.trim() && !line.startsWith("<!--")) broken.push({ line: i + 1, why: "cada dato va en una sola línea que empieza con guion" }); return; }
    const parts = line.replace(/^\s*[-*]\s+/, "").split(/\s+·\s+/), head = parts[0];
    if (section === "olvidado") {
      if (parts.length !== 2 || head.includes(":") || !validDay(parts[1])) broken.push({ line: i + 1, why: "en Olvidado va solo la clave y la fecha, sin el valor" });
      entries.push({ section, key: plain(head.split(":")[0]), value: "", when: parts[1] || "", source: "", line: i + 1 }); return;
    }
    const cut = head.indexOf(":");
    if (!SECTIONS.includes(section) || cut < 1 || parts.length < 3) { broken.push({ line: i + 1, why: "falta algo; el formato es `- clave: valor · fecha · quién lo dijo`, dentro de una sección" }); if (cut < 1) return; }
    const source = parts.length > 2 ? parts.pop().trim() : "", when = parts.length > 1 ? parts.pop().trim() : "";
    entries.push({ section, key: plain(head.slice(0, cut)), value: [parts.length ? parts.join(" · ") : head].join("").slice(cut + 1).trim(), when, source, line: i + 1 });
  });
  return { entries, broken };
}

const fromPerson = entry => /^persona\b/i.test(entry.source);
// Older versions, newest first: [{ commit, text }]
export function checkFile({ name, text, history = [], today, isPublic, page = "" }) {
  const fails = [], notes = [], { entries, broken } = parseMemory(text);
  const at = entry => `memoria/${name}.md línea ${entry.line}`, inside = (section, key) => entries.filter(e => e.section === section && (!key || e.key === key));
  for (const b of broken) fails.push(`${at(b)}: ${b.why}.`);
  if (text.length > 6000) notes.push(`memoria/${name}.md tiene ${text.length} letras y el máximo es 6000. Parte el tema en dos archivos.`);

  const seen = new Set();
  for (const e of inside("ahora")) {
    if (seen.has(e.key)) fails.push(`${at(e)}: "${e.key}" está dos veces en Ahora. Deja el valor vigente y baja el otro a Antes.`);
    seen.add(e.key);
    if (e.when && !validDay(e.when)) fails.push(`${at(e)}: la fecha de "${e.key}" debe ser AAAA-MM-DD.`);
    if (e.source && !/^(persona|supuesto|https:\/\/)/i.test(e.source)) fails.push(`${at(e)}: di de quién viene "${e.key}": persona, supuesto o un enlace https.`);
  }
  for (const e of inside("temporal")) {
    const [from, to, ...rest] = e.when.split(/\s+a\s+/);
    if (rest.length || !validDay(from) || !(to === "siempre" || validDay(to ?? "")) || (to !== "siempre" && to < from)) { if (e.when) fails.push(`${at(e)}: "${e.key}" necesita dos fechas: \`AAAA-MM-DD a AAAA-MM-DD\`, o \`AAAA-MM-DD a siempre\`.`); continue; }
    if (to === "siempre" && from <= today) notes.push(`"${e.key}" ya empezó (${from}): pásalo a Ahora y baja el valor anterior a Antes.`);
    else if (to < today) notes.push(`"${e.key}" caducó el ${to}: bájalo a Antes y quítalo de la página si aparece.`);
    else if (from <= today) notes.push(`Hoy rige "${e.key}" hasta el ${to}. Comprueba que la página lo diga.`);
  }
  for (const e of inside("pendiente")) {
    const due = e.when.replace(/^para\s+/, "");
    if (validDay(due)) { if (due <= today) notes.push(`Pendiente "${e.key}": tocaba el ${due}. Recuérdaselo a la persona.`); }
    else if (e.when && e.when !== "sin fecha") fails.push(`${at(e)}: la fecha de "${e.key}" debe ser \`para AAAA-MM-DD\` o \`sin fecha\`.`);
  }
  const forgotten = new Set(inside("olvidado").map(e => e.key));
  for (const e of entries) if (e.section !== "olvidado" && forgotten.has(e.key)) fails.push(`${at(e)}: "${e.key}" está en Olvidado, pero sigue escrito aquí.`);
  for (const e of entries) for (const why of privacyProblems(e, isPublic)) fails.push(`${at(e)}: ${why}`);

  // What earlier versions knew must still be here somewhere.
  const now = new Set(entries.map(e => e.key)), lost = new Map(), replaced = new Map();
  for (const version of history) for (const e of parseMemory(version.text).entries) {
    if (e.section !== "olvidado" && !now.has(e.key) && !lost.has(e.key)) lost.set(e.key, version.commit);
    if (e.section !== "ahora" || forgotten.has(e.key) || replaced.has(e.key)) continue;
    const current = inside("ahora", e.key)[0];
    if (current && plain(current.value) !== plain(e.value)) replaced.set(e.key, { old: e, current, commit: version.commit });
  }
  for (const [key, commit] of lost) fails.push(`memoria/${name}.md: se perdió "${key}". Recupéralo de la versión ${commit.slice(0, 7)}, o ponlo en Olvidado si la persona pidió borrarlo.`);
  for (const [key, { old, current, commit }] of replaced) {
    if (!inside("antes", key).some(e => plain(e.value) === plain(old.value))) fails.push(`${at(current)}: "${key}" cambió y su valor anterior no está en Antes. Está en la versión ${commit.slice(0, 7)}.`);
    if (fromPerson(old) && !fromPerson(current)) fails.push(`${at(current)}: "${key}" lo había dicho la persona y ahora viene de "${current.source}". Vuelve al valor de la persona o pregúntale.`);
  }
  if (page) notes.push(...stalePage({ name, entries, page, today }));
  return { fails, notes };
}

export function privacyProblems({ key, value, source }, isPublic) {
  const all = `${key}: ${value}`, found = [], digits = value.replace(/[ -]/g, "").match(/\d{13,19}/)?.[0];
  const luhn = d => [...d].reverse().reduce((sum, c, i) => { const n = +c * (i % 2 ? 2 : 1); return sum + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
  if (/\b(contrasena|password|pin|token|api[ -]?key|clave (secreta|privada|de acceso))\b/.test(plain(key)) || /\b(contraseña|password|token)\s*(es|:|=)\s*\S/i.test(all) || /\b(sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA[A-Z0-9]{16})/.test(value)) found.push("parece una contraseña o una clave");
  if (digits && luhn(digits)) found.push("parece el número de una tarjeta");
  if (/\b(dni|pasaporte|cedula|documento de identidad)\b/.test(plain(all)) && /\d{6,}/.test(value.replace(/[ .-]/g, ""))) found.push("parece un documento de identidad");
  if (found.length) return found.map(what => `"${key}" ${what}. Eso no se guarda nunca: bórralo y avisa a la persona de que queda en el historial y debe cambiarlo.`);
  if (!isPublic || /p[uú]blico/i.test(source)) return [];
  const personal = /[\w.+-]+@[\w-]+\.\w+/.test(value) || (value.match(/\+?\d[\d ()-]{7,}\d/g) || []).some(n => !/^\d{4}-\d{2}-\d{2}/.test(n) && n.replace(/\D/g, "").length >= 9) || (/^(direccion|domicilio)/.test(key) && /\d/.test(value));
  return personal ? [`"${key}" es un dato de contacto en un repositorio público. Si la persona lo quiere en su página, termina la línea en \`persona, público\`; si no, bórralo.`] : [];
}

export const pageText = html => html.replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]*?\bhref\s*=\s*"((?:tel:|mailto:|https:\/\/(?:wa\.me|api\.whatsapp))[^"]*)"[^>]*>/gi, " $1 ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;|&#\d+;/gi, " ").replace(/\s+/g, " ");
function stalePage({ name, entries, page, today }) {
  const text = pageText(page), flat = plain(text), notes = [], has = n => new RegExp(`(?<![\\d.,:])${n.replace(/[.]/g, "\\.")}(?![\\d]|[.,:]\\d)`).exec(text);
  for (const now of entries.filter(e => e.section === "ahora")) {
    const old = entries.filter(e => e.section === "antes" && e.key === now.key && plain(e.value) !== plain(now.value)).at(0); if (!old) continue;
    const gone = numbers(old.value).filter(n => !numbers(now.value).includes(n)), fresh = numbers(now.value).filter(n => !numbers(old.value).includes(n));
    const shared = n => entries.some(e => e !== now && ["ahora", "temporal"].includes(e.section) && numbers(e.value).includes(n));
    const updated = flat.includes(plain(now.value)) || (fresh.length > 0 && fresh.every(has));
    const hit = gone.map(n => ({ n, m: has(n) })).find(({ n, m }) => m && !(shared(n) && updated));
    const where = hit ? hit.m.index : !flat.includes(plain(now.value)) && plain(old.value).length > 3 ? flat.indexOf(plain(old.value)) : -1;
    if (where >= 0) notes.push(`paginas/${name}/index.html puede mostrar el "${now.key}" viejo: "…${(hit ? text : flat).slice(Math.max(0, where - 30), where + 40).trim()}…". Ahora es "${now.value}".`);
    else if (!updated && validDay(now.when) && Date.parse(today) - Date.parse(now.when) < 7 * 864e5) notes.push(`"${now.key}" cambió hace poco y no encuentro el valor nuevo en paginas/${name}/index.html. Míralo.`);
  }
  return notes;
}

export function checkIndex({ text, files, isPublic }) {
  const fails = [], notes = [], stated = text.match(/^Privacidad:\s*(p[uú]blica|privada)\s*$/im)?.[1];
  const links = [...text.matchAll(/\]\((?:\.\/)?([^)\/]+)\.md\)/g)].map(m => m[1]);
  if (!stated) fails.push("memoria/INDICE.md debe decir `Privacidad: pública` o `Privacidad: privada`.");
  else if (/privada/i.test(stated) && isPublic) fails.push("memoria/INDICE.md dice que es privada, pero este repositorio es PÚBLICO. Ponlo en pública, quita lo privado y avisa a la persona.");
  for (const name of files) if (!links.includes(name)) fails.push(`memoria/${name}.md no está en INDICE.md: en otro chat nadie lo encontrará.`);
  for (const name of links) if (!files.includes(name)) fails.push(`INDICE.md apunta a memoria/${name}.md, que no existe.`);
  if (text.length > 3000) notes.push(`INDICE.md tiene ${text.length} letras y el máximo es 3000. Deja una línea por archivo.`);
  return { fails, notes };
}

export function checkMemory({ root = ".", today = new Date().toISOString().slice(0, 10), isPublic = true } = {}) {
  const dir = path.join(root, "memoria"), fails = [], notes = [];
  const git = (...args) => { try { return execFileSync("git", ["-c", "core.quotepath=off", ...args], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; } };
  const read = file => fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".md") && f !== "INDICE.md").map(f => f.slice(0, -3)) : [];
  const known = [...new Set(git("log", "--format=", "--name-only", "--", "memoria").split("\n").filter(f => /^memoria\/[^/]+\.md$/.test(f)).map(f => f.slice(8, -3)))];
  if (!files.length && !known.length) return { fails, notes: ["Todavía no hay nada en memoria/."] };
  const add = result => { fails.push(...result.fails); notes.push(...result.notes); };
  for (const name of known) if (!fs.existsSync(path.join(dir, name + ".md"))) fails.push(`Se borró memoria/${name}.md entero. Recupéralo del historial; si la persona pidió olvidarlo, déjalo solo con sus claves en Olvidado.`);
  if (fs.existsSync(path.join(dir, "INDICE.md"))) add(checkIndex({ text: read(path.join(dir, "INDICE.md")), files, isPublic }));
  else if (!known.includes("INDICE")) fails.push("Falta memoria/INDICE.md: sin él, otro chat no sabe qué hay guardado.");
  for (const name of files) {
    const history = git("log", "-n", "200", "--format=%H", "--", `memoria/${name}.md`).split("\n").filter(Boolean).map(commit => ({ commit, text: git("show", `${commit}:memoria/${name}.md`) }));
    add(checkFile({ name, text: read(path.join(dir, name + ".md")), history, today, isPublic, page: read(path.join(root, "paginas", name, "index.html")) }));
  }
  return { fails, notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { fails, notes } = checkMemory({ isPublic: process.env.REPO_PRIVADO !== "true", today: process.env.HOY || undefined });
  const list = (title, items) => items.length ? `\n${title} (${items.length})\n` + items.map(i => "- " + i).join("\n") : "";
  console.log("MEMORIA: " + (fails.length ? "hay que arreglarla" : "en orden") + list("\nFALLOS", fails) + list("\nAVISOS", notes));
  process.exitCode = fails.length ? 1 : 0;
}
