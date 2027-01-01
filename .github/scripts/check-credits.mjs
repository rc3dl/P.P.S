#!/usr/bin/env node
// Verifies that reused code keeps its credit: every "Basado en:" comment in a page is complete and repeated in the
// CREDITOS.md next to it. creditProblems(file) returns messages for the page reviewer.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const FREE = ["MIT", "MIT-0", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "0BSD", "CC0-1.0", "Unlicense"];
const NO_TEXT = ["MIT-0", "0BSD", "CC0-1.0", "Unlicense"];

export function parseCredits(text) {
  return [...text.matchAll(/Basado en:\s*(\S+)([^\n]*)/g)].map(match => {
    const [holder = "", license = "", changes = ""] = match[2].replace(/(-->|\*\/|`).*$/, "").split("|").slice(1).map(part => part.trim());
    return { url: match[1], holder, license, changes };
  });
}

// Photos saved by photos.mjs carry their credit in fotos/CREDITOS.md; CC BY also has to be visible on the page.
export function photoProblems(file) {
  const html = fs.readFileSync(file, "utf8"), notes = path.join(path.dirname(file), "fotos", "CREDITOS.md");
  const lines = fs.existsSync(notes) ? fs.readFileSync(notes, "utf8").split("\n") : [], problems = [];
  for (const name of new Set([...html.matchAll(/(?:^|["'(\s,])(?:\.\/)?fotos\/([\w.-]+\.(?:webp|jpe?g|png|avif))/gi)].map(match => match[1].replace(/-800(?=\.webp$)/, "")))) {
    const line = lines.find(text => text.startsWith(`- ${name} |`));
    if (!line) { problems.push(`La foto fotos/${name} no tiene origen en fotos/CREDITOS.md. Tráela con la orden "usar".`); continue; }
    const source = /\| CC BY(-SA)? /.test(line) && line.match(/https?:\/\/[^\s|]+/)?.[0];
    // A whole website may gather them in creditos.html, linked from every page.
    const gathered = path.join(path.dirname(file), "creditos.html"), shown = html + (/href=["']creditos\.html/.test(html) && fs.existsSync(gathered) ? fs.readFileSync(gathered, "utf8") : "");
    if (source && !shown.replaceAll("&amp;", "&").includes(source)) problems.push(`La foto fotos/${name} es CC BY: falta su crédito visible en la página con enlace a ${source}.`);
  }
  return problems;
}

export function creditProblems(file) {
  const credits = parseCredits(fs.readFileSync(file, "utf8")), problems = photoProblems(file);
  if (!credits.length) return problems;
  const notes = path.join(path.dirname(file), "CREDITOS.md");
  const listed = fs.existsSync(notes) ? parseCredits(fs.readFileSync(notes, "utf8")) : [];
  for (const { url, holder, license, changes } of credits) {
    if (!/^https:\/\/\S+\.\S+/.test(url) || !holder || !/^Cambios: (?!\[)\S/.test(changes)) problems.push(`Crédito incompleto: ${url}. Formato: Basado en: ENLACE | AUTOR | LICENCIA | Cambios: QUÉ CAMBIASTE.`);
    if (!FREE.includes(license)) problems.push(`La licencia "${license}" de ${url} no permite copiar aquí. Quita ese código.`);
    else if (!NO_TEXT.includes(license) && !fs.existsSync(path.join(path.dirname(file), "..", "licencias", license + ".txt"))) problems.push(`Falta el texto de la licencia ${license} en paginas/licencias.`);
    if (!listed.some(item => item.url === url && item.holder === holder && item.license === license)) problems.push(`Falta en CREDITOS.md, junto a la página: ${url}.`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const files = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync("paginas", { recursive: true }).filter(name => name.endsWith(".html")).map(name => path.join("paginas", name));
  const problems = files.flatMap(file => creditProblems(file).map(text => `${file}: ${text}`));
  console.log(problems.join("\n") || "Créditos completos.");
  if (problems.length) process.exit(1);
}
