#!/usr/bin/env node
// Applies paginas/NOMBRE/cambio.json to paginas/NOMBRE/index.html, so ChatGPT changes a price without rewriting the whole page.
// Everything in the request is applied, or nothing. The answer goes to paginas/NOMBRE/cambio-resultado.md.
//   node apply-change.mjs       answers pending requests and refreshes the maps
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { SHARED, facts, lineOf, pageParts, parse, ranges, where, writeMaps } from "./page-map.mjs";

const WAITING = "GitHub está haciendo las fotos del antes y el después. Vuelve a leer este archivo en unos dos minutos: aquí saldrá la revisión. Antes de eso no digas que está listo.";
const NAME = /^[a-z0-9][a-z0-9-]{0,50}$/, MAX = 12;
const line = (text, size = 90) => String(text).replace(/\s+/g, " ").trim().slice(0, size);
const git = (...args) => { const run = spawnSync("git", args, { encoding: "utf8", maxBuffer: 1 << 26 }); return run.status === 0 ? run.stdout : null; };

export function parseChange(text) {
  let data;
  try { data = JSON.parse(text); } catch (error) { return { error: "cambio.json no es JSON válido: " + line(error.message) + ". Dentro de un texto, las comillas dobles se escriben \\\"." }; }
  if (typeof data?.pedido !== "string" || data.pedido.trim().length < 3) return { error: 'Falta "pedido": lo que dijo la persona, con sus palabras.' };
  const back = data.deshacer ?? false, edits = data.cambios ?? [], parts = data.partes ?? [];
  if (back !== false && back !== true && !/^[0-9a-f]{7,40}$/.test(back)) return { error: '"deshacer" es true o el código de una versión del historial.' };
  if (!Array.isArray(parts) || parts.some(part => typeof part !== "string")) return { error: '"partes" es una lista de nombres del mapa, por ejemplo ["carta"].' };
  if (!back && !parts.length) return { error: 'Falta "partes": dónde debe notarse el cambio, con los nombres de mapa.md. Si es en toda la página, ["toda"].' };
  if (!Array.isArray(edits)) return { error: '"cambios" es una lista.' };
  if (edits.length > MAX) return { error: `Son ${edits.length} cambios y el máximo es ${MAX}. Divide el pedido o guarda index.html completo.` };
  for (const [i, edit] of edits.entries()) {
    if (typeof edit?.pon !== "string") return { error: `Al cambio ${i + 1} le falta "pon".` };
    if (edit.despues_de !== undefined ? typeof edit.despues_de !== "string" : typeof edit.en !== "string" || typeof edit.busca !== "string" || !edit.busca.trim()) return { error: `El cambio ${i + 1} necesita "en" y "busca", o "despues_de".` };
  }
  return { pedido: data.pedido.trim(), partes: parts, cambios: edits, deshacer: back };
}

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function matches(html, text, areas) {
  const exact = new RegExp(escape(text), "g"), loose = new RegExp(text.trim().split(/\s+/).map(escape).join("\\s+"), "g");
  for (const pattern of [exact, loose]) {
    const found = [...html.matchAll(pattern)].map(m => ({ start: m.index, end: m.index + m[0].length })).filter(m => areas.some(area => m.start >= area.start && m.end <= area.end));
    if (found.length) return found;
  }
  return [];
}

export function applyEdits(html, { partes, cambios }) {
  const problems = [], done = [], start = parse(html).broken, known = pageParts(html).map(part => part.key), fresh = cambios.some(edit => edit.despues_de !== undefined);
  if (partes.includes("estilos")) problems.push('"partes" dice dónde se nota el cambio, y "estilos" no se ve. Pon la parte de la página que cambia de aspecto: ' + known.join(", ") + '. En "en" sí va "estilos".');
  for (const part of partes) if (part !== "toda" && !SHARED.includes(part) && !known.includes(part) && !fresh) problems.push(`"partes" nombra "${line(part, 40)}", que no existe. Hay: ${known.join(", ")}.`);
  let next = html;
  for (const [i, edit] of cambios.entries()) {
    const label = "Cambio " + (i + 1) + ": ", key = edit.despues_de ?? edit.en, areas = ranges(next, key), names = pageParts(next).map(part => part.key);
    if (!areas.length) { problems.push(label + `no existe la parte "${line(key, 40)}". Hay: ${[...SHARED, ...names].join(", ")}.`); continue; }
    if (edit.despues_de !== undefined) {
      if (SHARED.includes(key)) { problems.push(label + '"despues_de" es para partes que se ven.'); continue; }
      const before = new Set(names), at = areas[0].end;
      next = next.slice(0, at) + "\n" + edit.pon + next.slice(at);
      const added = pageParts(next).map(part => part.key).filter(name => !before.has(name));
      const hidden = partes.includes("toda") ? [] : added.filter(name => !partes.includes(name));
      if (hidden.length) problems.push(label + `añade la parte "${hidden.join('", "')}". Ponla también en "partes".`);
      done.push(`Nuevo después de ${key}: "${line(edit.pon.replace(/<[^>]*>/g, " "))}"`);
      continue;
    }
    if (!SHARED.includes(key) && !partes.includes("toda") && !partes.includes(key)) { problems.push(label + `toca "${key}", que no está en "partes".`); continue; }
    const found = matches(next, edit.busca, areas);
    if (!found.length) {
      const elsewhere = matches(next, edit.busca, [{ start: 0, end: next.length }]);
      problems.push(label + `no encuentro "${line(edit.busca)}" en ${key}.` + (elsewhere.length ? " Está en la línea " + elsewhere.slice(0, 3).map(m => lineOf(next, m.start)).join(", ") + "." : " Cópialo tal como está en index.html."));
      continue;
    }
    if (found.length > 1 && edit.todas !== true) { problems.push(label + `"${line(edit.busca)}" aparece ${found.length} veces en ${key} (líneas ${[...new Set(found.map(m => lineOf(next, m.start)))].slice(0, 6).join(", ")}). Copia un trozo más largo, o pon "todas": true.`); continue; }
    for (const match of found.toReversed()) next = next.slice(0, match.start) + edit.pon + next.slice(match.end);
    done.push(`${key}: "${line(edit.busca)}" → "${line(edit.pon)}"`);
  }
  if (!problems.length && parse(next).broken > start) problems.push("Con estos cambios queda una etiqueta sin abrir o sin cerrar. Revisa que cada \"pon\" cierre lo que abre.");
  return problems.length ? { problems, html, done: [] } : { problems, html: next, done };
}

// A value that changed in one place and stayed the same in another, like the price in the menu and the one in the headline.
export function leftovers(before, after) {
  const now = new Map(facts(after).map(fact => [fact.kind + fact.value, fact])), old = facts(before), had = new Set(old.map(fact => fact.kind + fact.value));
  return old.flatMap(fact => {
    const left = now.get(fact.kind + fact.value);
    if (!left || left.places.length >= fact.places.length) return [];
    const replaced = [...now.values()].filter(other => other.kind === fact.kind && (!had.has(other.kind + other.value) || other.places.length > (old.find(o => o.kind === other.kind && o.value === other.value)?.places.length ?? 0)));
    return replaced.length ? [`Cambió ${fact.kind} ${fact.label}, pero sigue en ${where(left.places)}. Si es el mismo dato, cámbialo también.`] : [];
  });
}
export function strangers(before, after, request) {
  const had = new Set(facts(before).map(fact => fact.kind + fact.value)), said = (request.match(/\d+(?:[.,:]\d+)*/g) ?? []).join(" ").replace(/\D/g, " ").split(" ");
  // "Cerramos a las 5" is 17:00.
  said.push(...said.filter(text => text && Number(text) < 12).map(text => String(Number(text) + 12)));
  return facts(after).filter(fact => !had.has(fact.kind + fact.value) && !fact.value.split(/\D+/).filter(part => part && part !== "00").every(part => said.includes(part)) && !request.replace(/\D/g, "").includes(fact.value.replace(/\D/g, "")))
    .map(fact => `${fact.kind} ${fact.label} es nuevo y no está en el pedido. Comprueba que te lo dio la persona.`);
}

// Past requests, newest first. "base" is the page as it was just before each one. Saving the same words again is the same request.
export function history(folder) {
  const file = path.posix.join(folder.split(path.sep).join("/"), "cambio.json"), list = [];
  for (const commit of (git("log", "--format=%H", "--", file) ?? "").split("\n").filter(Boolean)) {
    const text = git("show", commit + ":" + file);
    if (text === null) continue;
    const data = parseChange(text), pedido = data.pedido ?? (() => { try { return String(JSON.parse(text).pedido ?? "").trim(); } catch { return null; } })();
    const parent = git("rev-parse", "--short=7", "--verify", "-q", commit + "^")?.trim() ?? null;
    if (pedido === null) { if (list.length) list.at(-1).base = parent; continue; }
    if (list.at(-1)?.pedido === pedido) { list.at(-1).base = parent; continue; }
    list.push({ pedido, base: parent, deshacer: data.deshacer ?? false });
  }
  return list;
}
export const pageAt = (folder, commit) => commit ? git("show", commit + ":" + path.posix.join(folder.split(path.sep).join("/"), "index.html")) : null;

// The version to go back to. Going back twice goes two requests back, not back and forth.
export function undoTarget(past) {
  let skip = 0;
  for (const item of past.slice(past[0]?.deshacer ? 1 : 0)) {
    if (item.deshacer === true) { skip++; continue; }
    if (skip) { skip--; continue; }
    return item.base;
  }
  return null;
}

export function pending(pages = "paginas") {
  if (!fs.existsSync(pages)) return [];
  return fs.readdirSync(pages, { withFileTypes: true }).filter(item => item.isDirectory() && NAME.test(item.name)).flatMap(item => {
    const folder = path.join(pages, item.name), file = path.join(folder, "cambio.json"), answer = path.join(folder, "cambio-resultado.md");
    if (!fs.existsSync(file) || !fs.existsSync(path.join(folder, "index.html"))) return [];
    const text = fs.readFileSync(file, "utf8"), id = createHash("sha256").update(text).digest("hex").slice(0, 10);
    return fs.existsSync(answer) && fs.readFileSync(answer, "utf8").includes("Pedido " + id) ? [] : [{ folder, name: item.name, text, id, answer }];
  });
}

export function answer({ folder, name, text, id, answer: out }) {
  const page = path.join(folder, "index.html"), before = fs.readFileSync(page, "utf8"), change = parseChange(text), past = history(folder);
  let result = { problems: change.error ? [change.error] : [], html: before, done: [] };
  if (!change.error && change.deshacer) {
    const target = change.deshacer === true ? undoTarget(past) : git("merge-base", "--is-ancestor", change.deshacer, "HEAD") !== null ? change.deshacer : null;
    const old = pageAt(folder, target);
    // Edits sent with "deshacer" are the part of that request the person wants to keep.
    const kept = old === null ? null : applyEdits(old, { partes: ["toda"], cambios: change.cambios });
    result = old === null ? { ...result, problems: ["No encuentro una versión anterior a la que volver."] } : kept.problems.length ? { ...result, problems: kept.problems } : { problems: [], html: kept.html, done: ["La página vuelve a la versión " + target, ...kept.done.map(text => "Se conserva " + text)] };
  } else if (!change.error) result = applyEdits(before, change);
  const ok = !result.problems.length, changed = result.html !== before;
  if (ok && changed) fs.writeFileSync(page, result.html);
  const original = change.deshacer ? before : pageAt(folder, past[0]?.base) ?? before, notes = ok && !change.deshacer ? [...leftovers(original, result.html), ...strangers(original, result.html, change.pedido)] : [];
  // A correction of the same request may only fix "partes": the page is already changed, and has to be reviewed again.
  const review = ok && result.html !== original, base = past[0]?.base ?? null;
  const report = ["# Último cambio en " + name, "", "Pedido " + id + (change.pedido ? ": " + line(change.pedido, 300) : ""), "",
    ok ? (review ? (changed ? "**APLICADO.**" : "**CORREGIDO.** La página ya tenía los cambios.") + " " + WAITING : change.cambios.length ? "**SIN CAMBIOS:** la página ya estaba así." : "**SIN EDICIONES:** guarda tú index.html; la revisión comparará el antes y el después.") : "**NO SE APLICÓ NADA.** Corrige cambio.json y guárdalo otra vez:", "",
    ...(ok ? result.done : result.problems).map(text => "- " + text),
    ...(notes.length ? ["", "Revisa esto antes de responder:", ...notes.map(text => "- " + text)] : []),
    ...(past.length ? ["", "## Historial", "", "Para volver a como estaba antes de uno de estos pedidos, usa su código en \"deshacer\".", "", ...past.slice(0, 8).map(item => `- antes de "${line(item.pedido)}": ${item.base ?? "no hay versión anterior"}`)] : []), ""].join("\n");
  fs.writeFileSync(out, report);
  return { name, ok, changed, review, base, report };
}

// Adds what the review found to the same file, if it still talks about that request.
export function note(reports, run, pages = "paginas") {
  for (const name of fs.existsSync(reports) ? fs.readdirSync(reports, { recursive: true }) : []) {
    const page = path.basename(name).match(/^cambio-([a-z0-9][a-z0-9-]{0,50})\.md$/)?.[1], file = page && path.join(pages, page, "cambio-resultado.md");
    if (!file || !fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8"), at = text.indexOf("\n## Historial");
    if (!text.includes(WAITING)) continue;
    const found = "## Revisión\n\n" + fs.readFileSync(path.join(reports, name), "utf8").trim() + `\n\nFotos: \`paginas-${page}-antes-despues.png\`, en el paquete "capturas" de ${run}\n`;
    fs.writeFileSync(file, (at < 0 ? text + "\n" + found : text.slice(0, at) + "\n" + found + text.slice(at)).replace(WAITING, "La revisión terminó: está abajo."));
  }
}

if (process.argv[2] === "--anotar") note(process.argv[3], process.argv[4]);
else if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const answers = pending().map(answer);
  for (const { report } of answers) console.log(report);
  const maps = writeMaps();
  if (!answers.length) console.log(maps.length ? "Mapas nuevos: " + maps.join(", ") : "Nada pendiente.");
  const ready = answers.filter(item => item.review);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "cambiada=" + (ready.length ? "si" : "no") + "\nantes=" + (ready.length === 1 && ready[0].base ? ready[0].base : "") + "\n");
}
