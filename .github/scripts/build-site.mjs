#!/usr/bin/env node
// Builds a whole website from paginas/NOMBRE/fuente/: one frame, one file per page, one template per collection and the facts in
// datos.json. ChatGPT writes each thing once; every page is written here, so headers, footers and prices can never disagree.
//   node build-site.mjs            builds every paginas/*/fuente and writes paginas/NOMBRE/sitio.md with what is wrong
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const escape = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Width and height of a WebP, read from its first bytes.
export function webpSize(file) {
  const b = fs.readFileSync(file).subarray(0, 32), kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
// {{foto nombre | qué se ve | 50vw}}: the whole <img>, with its sizes. Each word can be a field of the data or plain text.
function photo(folder, name, alt, sizes = "100vw", first) {
  const file = path.join(folder, "fotos", name + ".webp");
  if (!fs.existsSync(file)) throw new Error(`no existe fotos/${name}.webp; pídela en investigacion/ (FOTOS.md)`);
  const [width, height] = webpSize(file), small = path.join(folder, "fotos", name + "-800.webp"), half = fs.existsSync(small) ? webpSize(small)[0] : 0;
  return `<img src="fotos/${name}.webp"${half ? ` srcset="fotos/${name}-800.webp ${half}w, fotos/${name}.webp ${width}w" sizes="${escape(sizes)}"` : ""} width="${width}" height="${height}" alt="${escape(alt)}"${first ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
}
// Every photo credit, ready for creditos.html.
function credits(folder) {
  const file = path.join(folder, "fotos", "CREDITOS.md"); if (!fs.existsSync(file)) return "";
  return "<ul>" + fs.readFileSync(file, "utf8").split("\n").filter(line => line.startsWith("- ")).map(line => { const [name, who, license, source = ""] = line.slice(2).split(" | "), url = source.match(/^https?:\S+/)?.[0]; return `<li>${url ? `<a href="${escape(url)}">${escape(who)}</a>` : escape(who)}${url ? ", " + escape(license) + ", recortada" : ""}</li>`; }).join("") + "</ul>";
}
const PAGE = /^[a-z0-9][a-z0-9-]{0,60}\.html$/;

// {{x}} text, {{{x}}} html, {{#each x}} {{#if x}} {{else}} {{/each}} {{/if}}, {{> parte}}, {{json x}}. Inside each, the item's own
// fields come first and the rest of the data stays visible. {{numero}} is the position, from 1.
export function render(template, data, parts = {}, missing = new Set(), depth = 0, folder = ".") {
  if (depth > 12) throw new Error("una parte se llama a sí misma");
  const tokens = template.split(/(\{\{\{[^{}]+\}\}\}|\{\{[^{}]+\}\})/), at = { i: 0 };
  const find = (name, scopes) => {
    if (name === "this" || name === ".") return scopes[0].this;
    const [first, ...rest] = name.split("."), scope = scopes.find(item => item && typeof item === "object" && first in item);
    return rest.reduce((value, key) => value?.[key], scope?.[first]);
  };
  const block = (scopes, live) => {
    let out = "", stop = null;
    for (; at.i < tokens.length; at.i++) {
      const token = tokens[at.i];
      if (!token.startsWith("{{")) { if (live) out += token; continue; }
      const raw = token.startsWith("{{{"), body = token.replace(/^\{+|\}+$/g, "").trim();
      if (/^(else|\/(each|if))$/.test(body)) { stop = body; break; }
      const open = body.match(/^#(each|if)\s+([\w.-]+)$/);
      if (open) {
        const [, kind, name] = open, value = live ? find(name, scopes) : undefined, start = ++at.i;
        const list = Array.isArray(value) ? value : value && typeof value === "object" ? Object.values(value) : [];
        const yes = kind === "if" ? (Array.isArray(value) ? value.length > 0 : Boolean(value)) : list.length > 0;
        if (live && kind === "each" && value === undefined) missing.add(name);
        let inside = "", end;
        for (const [n, item] of (kind === "each" && list.length ? list : [null]).entries()) {
          at.i = start;
          const inner = block(kind === "each" && yes ? [{ ...(item && typeof item === "object" && !Array.isArray(item) ? item : {}), this: item, numero: n + 1, primero: n === 0 }, ...scopes] : scopes, live && yes);
          inside += inner.out; end = inner.stop;
        }
        if (end === "else") { at.i++; const other = block(scopes, live && !yes); inside += other.out; end = other.stop; }
        if (end !== "/" + kind) throw new Error(`falta {{/${kind}}} para {{#${kind} ${name}}}`);
        out += inside; continue;
      }
      if (!live) continue;
      const part = body.match(/^>\s*([\w-]+)$/), json = body.match(/^json\s+([\w.-]+)$/);
      if (part) { if (!(part[1] in parts)) throw new Error(`no existe fuente/partes/${part[1]}.html`); out += render(parts[part[1]], Object.assign({}, ...[...scopes].reverse()), parts, missing, depth + 1, folder); continue; }
      if (/^foto\s/.test(body)) {
        const [name, alt = "", sizes, first] = body.slice(5).split("|").map(word => word.trim()).map(word => { const value = /^[\w.]+$/.test(word) ? find(word, scopes) : undefined; return value ?? word; });
        if (!alt) throw new Error(`a {{${body}}} le falta decir qué se ve`);
        out += photo(folder, String(name), String(alt), sizes || undefined, first === "portada"); continue;
      }
      if (json) { out += JSON.stringify(find(json[1], scopes) ?? null).replace(/</g, "\\u003c"); continue; }
      if (!/^[\w.-]+$/.test(body)) throw new Error(`no entiendo {{${body}}}`);
      const value = find(body, scopes);
      if (value === undefined || value === null) { missing.add(body); continue; }
      out += raw ? value : escape(value);
    }
    return { out, stop };
  };
  const done = block([data], true);
  if (done.stop) throw new Error(`sobra {{${done.stop}}}`);
  return done.out;
}

// The first comment of each page: <!-- titulo: ... | descripcion: ... | archivo: ruta-{{slug}}.html | seccion: rutas.html -->
export function readHead(text) {
  const found = text.match(/^\s*<!--([\s\S]*?)-->/), head = {};
  for (const item of found?.[1].split("|") ?? []) { const cut = item.indexOf(":"); if (cut > 0) head[item.slice(0, cut).trim()] = item.slice(cut + 1).trim().replace(/\s+/g, " "); }
  return { head, body: found ? text.slice(found[0].length) : text };
}

const plain = html => html.replace(/<!--[\s\S]*?-->|<(script|style|svg|noscript)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const attrs = (html, name) => [...html.matchAll(new RegExp(`\\s${name}\\s*=\\s*(["'])(.*?)\\1`, "gi"))].map(match => match[2]);

// Doubts and working notes written for the owner that ended up in front of the customer.
const NOTES = /[^.!?]*\b(?:la informaci[oó]n (?:recibida|facilitada|proporcionada)|no (?:se )?(?:ha|han|haya|hayan) (?:sido )?(?:confirmado|proporcionado|facilitado|recibido)|(?:est[aá]|queda) pendiente de confirma|esta (?:p[aá]gina|web) no (?:publica|a[nñ]ade|muestra|confirma|inventa)|no (?:confirma(?! (?:la|tu|una) (?:fecha|reserva|plaza))|especifica|aclara)\b|sin aclarar|no se publica|dato pendiente|otro operador|(?:la|una) variante (?:comercial|publicada)|finja)[^.!?]*/gi;

// What a visitor would trip over, read from the built files. No browser needed, so the answer comes back in seconds.
export function checkSite(folder, pages) {
  const problems = [], warnings = [], names = Object.keys(pages), ids = {}, reached = new Set(["index.html"]);
  for (const name of names) ids[name] = new Set(attrs(pages[name], "id"));
  const titles = {}, texts = {};
  for (const name of names) {
    const html = pages[name], main = html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? "", say = text => problems.push(`${name}: ${text}`);
    if (!main) say("no tiene <main>.");
    if (/<script\b(?=[^>]*type=["']module["'])(?=[^>]*\ssrc=["'](?!https?:))/i.test(html)) say('carga su guion con type="module": al abrir la página con doble clic no funciona nada. Usa <script defer src="sitio.js"></script>.');
    if (/<svg\b[^>]*preserveAspectRatio=["']none["'][^>]*>(?:(?!<\/svg>)[\s\S])*<(?:circle|text)\b/i.test(html)) say('un dibujo se estira (preserveAspectRatio="none") y deforma sus círculos y letras: ponlos fuera del svg, colocados en %.');
    const count = (html.match(/<h1\b/gi) ?? []).length; if (count !== 1) say(`tiene ${count} títulos <h1>; debe ser uno.`);
    const title = plain(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? ""), about = html.match(/<meta\s+name=["']description["']\s+content=(["'])(.*?)\1/i)?.[2] ?? "";
    if (!title) say("no tiene título."); else if (titles[title]) say(`repite el título de ${titles[title]}.`); else titles[title] = name;
    if (about.length < 50) say("le falta la descripción (50 a 160 letras) en su primera línea.");
    const words = plain(main).split(" ").length;
    if (words < 120 && !/^(404|gracias|creditos)\.html$/.test(name)) say(`solo tiene ${words} palabras: está vacía. Una página que no informa se junta con otra.`);
    for (const row of plain(main).split(/(?<=[.?!])\s+/)) if (row.split(" ").length > 14) (texts[row] ??= []).push(name);
    for (const link of new Set(attrs(html, "href"))) {
      if (!link || link === "#") { say('tiene un enlace que no lleva a ninguna parte (href vacío o "#").'); continue; }
      if (/^(\/\/|[a-z][a-z0-9+.-]*:)/i.test(link)) continue;
      if (link.startsWith("/")) { say(`usa "${link}": quita la barra inicial.`); continue; }
      const [file, anchor] = link.split("#"), target = (file || name).split("?")[0];
      if (target in pages) { reached.add(target); if (anchor && !ids[target].has(decodeURIComponent(anchor))) say(`enlaza a ${link} y ese sitio no existe.`); }
      else if (!fs.existsSync(path.join(folder, target))) say(`enlaza a ${target}, que no existe.`);
    }
    for (const source of new Set([...attrs(html, "src"), ...attrs(html, "poster")])) if (!/^([a-z]+:|\/\/|\[)/i.test(source) && !fs.existsSync(path.join(folder, source.split(/[?#]/)[0]))) say(`no existe el archivo ${source}.`);
    for (const image of html.match(/<img\b[^>]*>/gi) ?? []) { if (!/\salt\s*=/.test(image)) say("hay una imagen sin alt."); if (!/\swidth\s*=/.test(image) || !/\sheight\s*=/.test(image)) say("hay una imagen sin width y height: la página saltará al cargar."); }
  }
  const leads = {}, bare = [];
  for (const name of names) {
    const main = pages[name].match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? "", text = plain(main), exempt = /^(404|gracias|creditos)\.html$/.test(name);
    if (exempt) continue;
    const notes = [...new Set([...text.matchAll(NOTES)].map(match => match[0].trim()))];
    if (notes.length) problems.push(`${name}: habla como un informe, no como la empresa (${notes.length}): "${notes[0].slice(0, 110)}". Las dudas van al diario; aquí, el dato o [CORCHETES].`);
    if (/[^.]\.\.(?!\.)/.test(text)) problems.push(`${name}: hay dos puntos seguidos ("..").`);
    const photos = attrs(main, "src").filter(source => source.startsWith("fotos/"));
    if (!photos.length) bare.push(name); else if (leads[photos[0]]) warnings.push(`${name} abre con la misma foto que ${leads[photos[0]]}: pide otra.`); else leads[photos[0]] = name;
  }
  if (bare.length > 2) warnings.push(`${bare.length} páginas sin ninguna foto: ${bare.join(", ")}.`);
  for (const name of names) if (!reached.has(name) && name !== "404.html") problems.push(`${name}: ningún enlace lleva hasta ella.`);
  const repeated = Object.entries(texts).filter(([, where]) => new Set(where).size > 2);
  if (repeated.length > 2) warnings.push(`${repeated.length} frases largas se repiten igual en tres páginas o más, por ejemplo "${repeated[0][0].slice(0, 70)}…". Cada página dice algo suyo.`);
  const phones = new Set(names.flatMap(name => [...pages[name].matchAll(/(?:wa\.me\/|tel:)([+\d]{6,})/g)].map(match => match[1].replace(/\D/g, ""))));
  if (phones.size > 2) warnings.push(`Hay ${phones.size} teléfonos distintos: ${[...phones].join(", ")}.`);
  const gaps = [...new Set(names.flatMap(name => pages[name].replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").match(/\[[A-ZÁÉÍÓÚÑ][^\[\]<>\n]{2,60}\]/g) ?? []))];
  for (const gap of gaps) { const where = names.filter(name => pages[name].includes(gap)); if (where.length > 3) warnings.push(`${gap} se ve en ${where.length} páginas: déjalo en una y en las demás quita la frase.`); }
  return { problems: [...new Set(problems)], warnings, gaps };
}

export function buildSite(folder) {
  const source = path.join(folder, "fuente"), read = name => fs.readFileSync(path.join(source, name), "utf8"), problems = [], pages = {}, from = {};
  const fail = (file, error) => problems.push(`fuente/${file}: ${error.message ?? error}.`);
  const parts = {}; let data = {};
  const fill = (text, scope, missing) => render(text, scope, parts, missing, 0, folder);
  try { data = JSON.parse(read("datos.json")); } catch (error) { fail("datos.json", error.code === "ENOENT" ? "no existe" : "no es JSON válido: " + error.message); }
  if (!fs.existsSync(path.join(source, "marco.html"))) return { problems: [...problems, "fuente/marco.html: no existe. Es la cabecera, el menú y el pie de todas las páginas, con {{{contenido}}} en medio."], warnings: [], gaps: [], pages, from };
  data.creditos_fotos ??= credits(folder);
  const frame = read("marco.html"), kit = path.join(source, "partes");
  if (!frame.includes("{{{contenido}}}")) fail("marco.html", "le falta {{{contenido}}}, el sitio donde entra cada página");
  for (const name of fs.existsSync(kit) ? fs.readdirSync(kit).filter(file => file.endsWith(".html")) : []) parts[name.slice(0, -5)] = fs.readFileSync(path.join(kit, name), "utf8");
  for (const file of fs.readdirSync(source).filter(name => name.endsWith(".html") && name !== "marco.html").sort()) {
    const { head, body } = readHead(read(file)), group = file.match(/^cada-([\w-]+)\.html$/)?.[1], items = group ? data[group] : [null];
    if (group && !Array.isArray(items)) { fail(file, `datos.json no tiene la lista "${group}"`); continue; }
    if (group && !head.archivo?.includes("{{")) { fail(file, `su primera línea necesita archivo: algo-{{slug}}.html`); continue; }
    for (const [index, item] of items.entries()) {
      const missing = new Set(), scope = { ...data, ...item, este: item, anterior: items[index - 1], siguiente: items[index + 1] };
      try {
        const name = group ? fill(head.archivo, scope, missing) : file;
        if (!PAGE.test(name)) throw new Error(`"${name}" no vale como nombre: minúsculas, sin tildes, números y guiones`);
        if (name in pages) throw new Error(`${name} saldría dos veces`);
        const info = { titulo: fill(head.titulo ?? "", scope, missing).replace(/&amp;/g, "&").replace(/&quot;/g, '"'), descripcion: fill(head.descripcion ?? "", scope, missing).replace(/&amp;/g, "&").replace(/&quot;/g, '"'), archivo: name };
        const content = fill(body, { ...scope, ...info }, missing);
        let html = fill(frame, { ...data, ...info, este: item, contenido: content }, missing);
        // The menu marks where you are by itself.
        const here = head.seccion || name;
        html = html.replace(/<nav\b[\s\S]*?<\/nav>/gi, nav => nav.replace(/<a\b(?![^>]*aria-current)([^>]*\shref=(["'])(.*?)\2)/gi, (all, rest, quote, link) => link === here ? `<a aria-current="page"${rest}` : all));
        pages[name] = html; from[name] = file;
        if (missing.size) fail(file, `en ${name} faltan estos datos: ${[...missing].join(", ")}`);
      } catch (error) { fail(file, error); break; }
    }
  }
  if (!("index.html" in pages)) fail("index.html", "falta la página de inicio");
  // Only files this script wrote may be removed.
  const ledger = path.join(folder, "sitio.md"), old = fs.existsSync(ledger) ? [...fs.readFileSync(ledger, "utf8").matchAll(/^- `([\w-]+\.html)` ·/gm)].map(match => match[1]) : [];
  for (const name of old) if (!(name in pages) && PAGE.test(name)) fs.rmSync(path.join(folder, name), { force: true });
  for (const [name, html] of Object.entries(pages)) fs.writeFileSync(path.join(folder, name), html);
  const seen = checkSite(folder, pages), all = [...new Set([...problems, ...seen.problems])];
  const list = texts => texts.slice(0, 40).map((text, i) => `${i + 1}. ${text}`);
  fs.writeFileSync(ledger, [`# Sitio ${path.basename(folder)}`, "", "Lo escribe GitHub cada vez que guardas algo en `fuente/`. Las páginas `.html` también: no las edites, se pierden.", "",
    all.length ? "**FALLOS**, corrígelos en `fuente/`:" : "**Sin fallos.** Todos los enlaces llevan a su sitio.", "", ...list(all), ...(seen.warnings.length ? ["", "Avisos:", "", ...list(seen.warnings)] : []),
    "", `## Páginas (${Object.keys(pages).length})`, "", ...Object.keys(pages).map(name => `- \`${name}\` · de \`fuente/${from[name]}\` · ${plain(pages[name].match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? "").split(" ").length} palabras`),
    ...(seen.gaps.length ? ["", "## Datos que faltan", "", ...seen.gaps.map(gap => "- " + gap)] : []), ""].join("\n"));
  return { ...seen, problems: all, pages, from };
}

export function sites(root = "paginas") {
  return fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter(item => item.isDirectory() && fs.existsSync(path.join(root, item.name, "fuente"))).map(item => path.join(root, item.name)) : [];
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  for (const folder of sites()) { const result = buildSite(folder); console.log(`## ${folder}: ${Object.keys(result.pages).length} páginas, ${result.problems.length} fallos\n${result.problems.map(text => "- " + text).join("\n")}`); }
}
