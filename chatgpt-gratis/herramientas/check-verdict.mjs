#!/usr/bin/env node
// Works out the grade of a page from paginas/NOMBRE/veredicto.md, so the one who made it never adds up its own score.
// An honest "no" is fine; a "sí" without proof, a request left out or a page called finished too early is a failure.
//   node chatgpt-gratis/herramientas/check-verdict.mjs [carpeta ...]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const plain = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const DOUBT = /\b(casi|mas o menos|parcialmente|en parte|aproximad|no se puede|no permite|no es posible|por revisar|sin comprobar|deberia|supongo|se supone|provisional|simplificad|podria mejorar|aunque|pero)\b/;
const EMPTY = /\b(se ve bien|correcto|cumple|adecuad|funciona bien|todo bien|sin problemas)\b/;
const SHOT = /(celular|computadora|dibujo|dibujos|logica|movimiento|portadas)[\w-]*/;
const MUST = ["D1", "D2", "D6", "D8"], PAGE = ["Propia", "Clara", "Coherente", "Cuidada", "Honesta", "Profesional"];

export function requests(ficha) {
  const part = ficha.match(/^##\s+Lo pedido\s*$([\s\S]*?)(?=^##\s|$(?![\s\S]))/m)?.[1] ?? "";
  return [...part.matchAll(/^\s*[-*]\s*(P\d+)\s*·\s*(.+)$/gm)].map(m => ({ id: m[1], text: m[2].trim() }));
}
export const verdictRows = text => [...text.matchAll(/^\s*[-*]\s*(P\d+|D\d|Propia|Clara|Coherente|Cuidada|Honesta|Profesional)\s*·\s*([^·\n]+?)\s*·\s*([^·\n]+?)\s*·\s*(.+)$/gm)]
  .map(m => ({ id: m[1], answer: plain(m[2]), shot: plain(m[3]), seen: m[4].trim() }));

export function judge({ ficha, verdict, finished = false, drawing = true }) {
  const fails = [], asked = requests(ficha), rows = verdictRows(verdict), by = new Map(rows.map(r => [r.id, r]));
  if (asked.length < 5) fails.push("La ficha necesita \"## Lo pedido\" con al menos 5 líneas `- P1 · lo que pidió, con sus palabras`. Sin esa lista no se puede saber si la página cumple.");
  for (const { id, text } of asked) if (!by.has(id)) fails.push(id + " (" + text.slice(0, 60) + ") no está en el veredicto.");
  const drawn = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8"];
  if (drawing) for (const id of drawn) if (!by.has(id)) fails.push(id + " no está en el veredicto: son las ocho pruebas del dibujo.");
  for (const id of PAGE) if (!by.has(id)) fails.push("Falta la nota de " + id + ".");
  const copies = new Map();
  for (const row of rows) {
    const grade = PAGE.includes(row.id), good = grade ? +row.answer >= 4 : row.answer === "si", seen = plain(row.seen);
    if (grade ? !/^[1-5]$/.test(row.answer) : !(/^(si|no)$/.test(row.answer) || (row.answer === "dato" && row.id[0] === "P"))) fails.push(row.id + ": responde " + (grade ? "con un número del 1 al 5" : "sí o no" + (row.id[0] === "P" ? " (o dato, si solo falta algo que debe dar el dueño)" : "")) + ", no \"" + row.answer + "\".");
    // Everything is ready and only the owner can give what is left: shown in brackets on the page, it does not fail the page.
    if (row.answer === "dato" && !/\[[^\]]+\]/.test(row.seen)) fails.push(row.id + ": con \"dato\" escribe entre corchetes lo que falta, igual que se ve en la página, como [TU WHATSAPP].");
    if (!good) continue;
    if (!SHOT.test(row.shot)) fails.push(row.id + ": di en qué captura se ve (celular-vista1, computadora-vista2, dibujos B2…).");
    if (row.seen.length < 35 || EMPTY.test(seen)) fails.push(row.id + ": \"" + row.seen.slice(0, 50) + "\" no es una prueba. Di qué se ve y en qué sitio.");
    if (DOUBT.test(seen)) fails.push(row.id + ": dices que sí, pero tu prueba duda (\"" + seen.match(DOUBT)[0] + "\"). Entonces es no.");
    if (row.id === "D2") { const [photo, drawn] = [/foto\s+(\d*[.,]?\d+)/, /dibujo\s+(\d*[.,]?\d+)/].map(r => parseFloat(seen.match(r)?.[1]?.replace(",", "."))); if (!(photo > 0 && drawn > 0)) fails.push("D2: escribe las dos medidas, como \"foto 0.45, dibujo 0.47\". Sin ellas es no."); else if (Math.abs(drawn / photo - 1) > .1) fails.push("D2: " + photo + " y " + drawn + " se separan más de un 10 %. Es no."); }
    if (row.id === "Profesional" && !/https?:\/\/\S+/.test(row.seen)) fails.push("Profesional: compara con una web profesional del mismo oficio que hayas abierto y pon su enlace.");
    copies.set(seen, [...(copies.get(seen) ?? []), row.id]);
  }
  for (const ids of copies.values()) if (ids.length > 1) fails.push(ids.join(", ") + " tienen la misma prueba. Cada respuesta necesita la suya.");
  const no = ids => ids.filter(id => by.get(id)?.answer === "no"), yes = ids => ids.filter(id => by.get(id)?.answer === "si");
  const ids = asked.map(a => a.id), unmet = no(ids), badDrawing = drawing ? no(drawn) : [], marks = PAGE.map(id => +by.get(id)?.answer || 0);
  const blind = verdict.match(/^Objeto a ciegas:\s*(.+)$/m)?.[1]?.trim(), fresh = /^Juez:\s*chat nuevo\s*$/mi.test(verdict);
  if (drawing && !blind) fails.push("Falta la línea `Objeto a ciegas:` con lo que vería alguien que no conoce el negocio.");
  if (unmet.length && marks.some(m => m > 3)) fails.push("Hay cosas pedidas sin cumplir (" + unmet.join(", ") + "): ninguna nota puede pasar de 3.");
  const blocked = drawing && (badDrawing.some(id => MUST.includes(id)) || yes(drawn).length < 6);
  if (blocked && marks[3] > 2) fails.push("El dibujo no aprueba: Cuidada no puede pasar de 2.");
  const waiting = ids.filter(id => by.get(id)?.answer === "dato");
  const reasons = [...(unmet.length ? ["no cumple " + unmet.join(", ")] : []), ...(blocked ? ["el dibujo no aprueba (" + (badDrawing.join(", ") || "faltan pruebas") + ")"] : []), ...(Math.min(...marks) < 4 ? ["hay notas por debajo de 4"] : []), ...(fresh ? [] : ["falta el juez en un chat nuevo"]), ...(fails.length ? ["el veredicto tiene fallos"] : [])];
  const passed = !reasons.length;
  if (finished && !passed) fails.push("El diario da la página por terminada, pero todavía no lo está: " + reasons.join("; ") + ".");
  return { fails, passed, reasons, summary: "Lo pedido: " + yes(ids).length + " de " + ids.length + (drawing ? ". Dibujo: " + yes(drawn).length + " de 8" : ". Sin dibujo") + ". Peor nota: " + Math.min(...marks) + " de 5." + (waiting.length ? " Falta que el dueño dé un dato: " + waiting.join(", ") + "." : "") };
}

export function checkFolder(folder) {
  const read = name => { const file = path.join(folder, name); return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : ""; };
  const verdict = read("veredicto.md"), diary = read("diario.md"), finished = /^Etapa:\s*terminada/mi.test(diary);
  if (!verdict) return finished ? { fails: ["El diario dice terminada y no hay veredicto.md."], passed: false, reasons: [], summary: "Sin veredicto." } : null;
  return judge({ ficha: read("ficha.md"), verdict, finished, drawing: !/^Dibujo:\s*no hay\s*$/mi.test(verdict) });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const folders = process.argv.slice(2).length ? process.argv.slice(2) : fs.existsSync("paginas") ? fs.readdirSync("paginas", { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join("paginas", e.name)) : [];
  for (const folder of folders) {
    const result = checkFolder(folder); if (!result) continue;
    console.log(["## " + path.basename(folder) + ": " + (result.passed ? "APROBADA" : "NO APROBADA"), "", result.summary, ...(result.reasons.length ? ["Por qué no: " + result.reasons.join("; ") + "."] : []), ...(result.fails.length ? ["", "FALLOS del veredicto:", ...result.fails.map((text, i) => (i + 1) + ". " + text)] : []), ""].join("\n"));
    if (result.fails.length) process.exitCode = 1;
  }
}
