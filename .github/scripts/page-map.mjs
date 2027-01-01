#!/usr/bin/env node
// Describes each page so a chat with little memory knows it without reading it all: parts with their lines, and every place a
// price, schedule or phone number appears. Reads the source only; it never opens the page.
//   node page-map.mjs        writes paginas/NOMBRE/mapa.md for every page
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
const HIDDEN = new Set("script style noscript template link meta title".split(" "));
const NAMES = { header: "encabezado", nav: "menu", footer: "pie", aside: "lateral", form: "formulario" };
export const SHARED = ["cabeza", "estilos", "codigo"];

export const slug = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 4).join("-");
const readable = html => html.replace(/<!--[\s\S]*?-->|<(script|style|svg)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

// A small tree of tags with their positions. "broken" counts tags that were closed without opening or never closed.
export function parse(html) {
  const root = { tag: "#", attrs: "", start: 0, end: html.length, children: [] }, stack = [root];
  let broken = 0;
  const token = /<!--[\s\S]*?-->|<(script|style|title|textarea)\b((?:"[^"]*"|'[^']*'|[^'">])*)>[\s\S]*?<\/\1\s*>|<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  for (const found of html.matchAll(token)) {
    const start = found.index, end = start + found[0].length, top = stack.at(-1);
    if (found[1]) { top.children.push({ tag: found[1].toLowerCase(), attrs: found[2], start, end, children: [] }); continue; }
    if (!found[4]) continue;
    const tag = found[4].toLowerCase();
    if (found[3]) {
      const at = stack.findLastIndex(node => node.tag === tag);
      if (at < 1) { broken++; continue; }
      broken += stack.slice(at + 1).filter(node => !/^(p|li|dt|dd|tr|td|th|option)$/.test(node.tag)).length;
      for (const node of stack.splice(at)) node.end = end;
      continue;
    }
    const node = { tag, attrs: found[5], start, end, children: [] };
    top.children.push(node);
    if (!VOID.has(tag) && !/\/$/.test(found[5])) { node.end = html.length; stack.push(node); }
  }
  return { root, broken: broken + stack.length - 1 };
}

const find = (node, test) => { for (const child of node.children) { if (test(child)) return child; const deep = find(child, test); if (deep) return deep; } return null; };
const attribute = (node, name) => node.attrs.match(new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i"))?.slice(1).find(value => value !== undefined) ?? "";

// The blocks a person would name: header, each section of main, footer. Same rule as visibleParts, which runs in the browser.
export function pageParts(html) {
  const { root } = parse(html), body = find(root, node => node.tag === "body") ?? root;
  const blocks = node => node.children.filter(child => !HIDDEN.has(child.tag));
  let list = blocks(body);
  while (list.length === 1 && /^(div|main)$/.test(list[0].tag) && blocks(list[0]).length) list = blocks(list[0]);
  list = list.flatMap(node => node.tag === "main" ? blocks(node) : [node]);
  const used = new Set(SHARED);
  return list.map(node => {
    const heading = find(node, child => /^h[1-3]$/.test(child.tag)), title = heading ? readable(html.slice(heading.start, heading.end)) : "";
    const base = slug(attribute(node, "id")) || NAMES[node.tag] || slug(title) || slug(attribute(node, "aria-label")) || node.tag;
    let key = base;
    for (let i = 2; used.has(key); i++) key = base + "-" + i;
    used.add(key);
    return { key, title, start: node.start, end: node.end };
  });
}
export function visibleParts() {
  const blocks = node => [...node.children].filter(child => !/^(script|style|noscript|template|link|meta|title)$/i.test(child.tagName));
  let list = blocks(document.body);
  while (list.length === 1 && /^(div|main)$/i.test(list[0].tagName) && blocks(list[0]).length) list = blocks(list[0]);
  return list.flatMap(node => node.tagName === "MAIN" ? blocks(node) : [node]);
}

// Ranges of the shared pieces: everything in <head> except styles, every <style>, every <script> in the body.
export function sharedRanges(html) {
  const { root } = parse(html), head = find(root, node => node.tag === "head"), all = { cabeza: [], estilos: [], codigo: [] };
  const visit = node => node.children.forEach(child => {
    if (child.tag === "style") all.estilos.push(child);
    else if (child.tag === "script") all.codigo.push(child);
    visit(child);
  });
  visit(root);
  if (head) { let from = head.start; for (const style of all.estilos.filter(s => s.start > head.start && s.end <= head.end)) { all.cabeza.push({ start: from, end: style.start }); from = style.end; } all.cabeza.push({ start: from, end: head.end }); }
  return Object.fromEntries(Object.entries(all).map(([key, list]) => [key, list.map(({ start, end }) => ({ start, end }))]));
}
export const ranges = (html, key) => SHARED.includes(key) ? sharedRanges(html)[key] : pageParts(html).filter(part => part.key === key).map(({ start, end }) => ({ start, end }));
export const lineOf = (html, at) => html.slice(0, at).split("\n").length;

const number = text => text.replace(/[^\d.,]/g, "").replace(/[.,]00?$/, "").replace(/[.,](?=\d{3}(\D|$))/g, "").replace(/^[.,]+|[.,]+$/g, "");
// Every price, time, phone or email and all the places it appears, hidden copies included. Drawings and styles are ignored.
export function facts(html) {
  const code = html.replace(/<!--[\s\S]*?-->|<style\b[\s\S]*?<\/style\s*>|<svg\b[\s\S]*?<\/svg\s*>/gi, text => text.replace(/[^\n]/g, " "));
  const parts = [...pageParts(html), ...Object.entries(sharedRanges(html)).flatMap(([key, list]) => list.map(range => ({ key, ...range })))], found = new Map();
  const add = (kind, value, label, at) => {
    const key = kind + ":" + value;
    if (!value || value === "0") return;
    if (!found.has(key)) found.set(key, { kind, value, label, places: [] });
    const places = found.get(key).places;
    if (!places.some(place => place.at === at)) places.push({ at, line: lineOf(html, at), part: parts.filter(part => at >= part.start && at < part.end).sort((a, b) => (a.end - a.start) - (b.end - b.start))[0]?.key ?? "pagina" });
  };
  for (const m of code.matchAll(/(?:S\/\.?|US\$|\$|€)\s?\d[\d.,]*|\b\d[\d.,]*\s?(?:€|(?:soles|euros|pesos|d[oó]lares)\b)/g)) add("precio", number(m[0]), m[0].trim().replace(/[.,]$/, ""), m.index + m[0].search(/\d/));
  for (const m of code.matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)(?![\d.,])/g)) add("hora", Number(m[1]) + ":" + m[2], m[0], m.index);
  for (const m of code.matchAll(/\b([01]?\d|2[0-3]) (?:a|hasta las) ([01]?\d|2[0-3]) ?h(?:oras|rs)?\b/g)) { add("hora", Number(m[1]) + ":00", m[1] + ":00", m.index); add("hora", Number(m[2]) + ":00", m[2] + ":00", m.index + m[0].lastIndexOf(m[2])); }
  for (const m of code.matchAll(/(?:tel:|wa\.me\/|phone=)\s?(\+?[\d\s()-]{7,})|(?<![\w./#-])(\+?\d[\d\s()-]{6,}\d)(?![\w./-])/g)) { const digits = (m[1] ?? m[2]).replace(/\D/g, ""); if (digits.length >= 8 && digits.length <= 15) add("teléfono", digits.slice(-9), (m[1] ?? m[2]).trim(), m.index + m[0].search(/\d/)); }
  for (const m of code.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi)) add("correo", m[0].toLowerCase(), m[0], m.index);
  // The same price is often repeated for the code to add up, as in data-price="42".
  for (const m of code.matchAll(/\bdata-[\w-]*(?:price|precio|cost|tarifa)[\w-]*\s*=\s*["']?(\d[\d.,]*)|\b(?:price|precio|costo|tarifa)["']?\s*[:=]\s*["']?(\d[\d.,]*)/gi)) { const value = m[1] ?? m[2]; add("precio", number(value), value, m.index + m[0].length - value.length); }
  return [...found.values()].map(fact => ({ ...fact, places: fact.places.sort((a, b) => a.at - b.at) }));
}
export const where = places => [...Map.groupBy(places, place => place.part)].map(([part, list]) => part + " (" + (new Set(list.map(p => p.line)).size > 1 ? "líneas " : "línea ") + [...new Set(list.map(p => p.line))].join(", ") + ")").join(", ");

export function describe(name, html) {
  const line = ({ start, end }) => lineOf(html, start) + "-" + lineOf(html, end), shared = sharedRanges(html), cell = text => text.replace(/\|/g, "/").replace(/\s+/g, " ");
  const css = html.match(/<style\b[\s\S]*?<\/style\s*>/gi)?.join("\n") ?? "", known = facts(html);
  const colors = [...css.matchAll(/(--[\w-]+)\s*:\s*(#[\da-f]{3,8}|(?:rgb|hsl|oklch)a?\([^)]*\))/gi)].map(m => m[1] + " " + m[2]);
  const fonts = [...new Set([...css.matchAll(/["']([A-Z][\w ]+)["']/g)].map(m => m[1]))];
  const gaps = [...new Set(html.replace(/<!--[\s\S]*?-->/g, "").match(/(?<![\w)\]])\[[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ0-9 _/-]{2,}\]/g) ?? [])];
  const notes = { cabeza: "título y descripción para Google", estilos: "colores, letras y medidas; cambiarlos puede afectar a otras partes", codigo: "lo que hace funcionar los botones" };
  return ["# Mapa de " + name, "", "Lo escribe GitHub leyendo `index.html`. No lo edites.", "",
    `La página tiene ${html.split("\n").length} líneas, unos ${Math.round(html.length / 3.2 / 500) * 500 || 500} tokens.`, "", "| Parte | Líneas | Qué hay |", "|---|---|---|",
    ...Object.entries(shared).filter(([, list]) => list.length).map(([key, list]) => `| ${key} | ${list.map(line).join(", ")} | ${notes[key]} |`),
    ...pageParts(html).map(part => `| ${part.key} | ${line(part)} | ${cell((part.title ? part.title.replace(/\.$/, "") + ". " : "") + readable(html.slice(part.start, part.end)).replace(part.title, "").trim().slice(0, 90))} |`),
    "", "## Datos y dónde aparecen", "", "Si cambias uno, cámbialo en todos sus sitios.", "",
    ...(known.length ? known.map(fact => `- ${fact.kind} ${cell(fact.label)}: ${where(fact.places)}`) : ["Ninguno."]),
    "", "## Diseño", "", "- Colores: " + (colors.join(", ") || "sin nombres propios"), "- Letras: " + (fonts.join(", ") || "las del sistema"),
    ...(gaps.length ? ["", "## Datos que faltan", "", ...gaps.map(gap => "- " + gap)] : []), ""].join("\n");
}

export function writeMaps(pages = "paginas") {
  const written = [];
  for (const item of fs.existsSync(pages) ? fs.readdirSync(pages, { withFileTypes: true }) : []) {
    const file = path.join(pages, item.name, "index.html"), map = path.join(pages, item.name, "mapa.md");
    if (!item.isDirectory() || !fs.existsSync(file)) continue;
    const text = describe(item.name, fs.readFileSync(file, "utf8"));
    if (fs.existsSync(map) && fs.readFileSync(map, "utf8") === text) continue;
    fs.writeFileSync(map, text); written.push(map);
  }
  return written;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) console.log(writeMaps().join("\n") || "Mapas al día.");
