#!/usr/bin/env node
// Opens pages from paginas/ in Chromium through chatgpt-gratis/revisor.html, so CI and the manual tool apply the same checks.
//   node review-pages.mjs [file.html ...]   defaults to every paginas/**/*.html
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { creditProblems } from "./check-credits.mjs";
import { captureMotion, reviewMotion } from "./review-motion.mjs";
import { reviewCraft } from "./review-craft.mjs";
import { captureDrawings, captureLogic, measureObject, missingPaint, reviewDrawing, reviewLogic } from "./review-drawing.mjs";
import { copyWarnings, readCopy, skim } from "./review-copy.mjs";
import { reviewChange } from "./review-change.mjs";
import { usePieces } from "./use-piece.mjs";
import { edges, reviewMachine } from "./review-machine.mjs";
import { buildSite, sites } from "./build-site.mjs";
import { brokenPromise, captureCovers, collidingText, captureDetails, dominantShare, inspectPage, lostText, lookAlikes, repeatedOpenings } from "./page-originality.mjs";

// Drafts of a first screen, for a person to choose from. They are photographed, not reviewed.
const COVER = /(^|[\\/])portada-[abc]\.html$/;
// Whole websites are built from fuente/ first. Every page gets the basic checks; the slow ones go to one page of each kind.
const built = new Map(sites().map(folder => [folder, buildSite(folder)])), siteOf = file => built.get(path.dirname(file));
const kinds = folder => {
  const { from } = built.get(folder), seen = new Set(), allNames = Object.keys(from);
  const names = allNames.sort((a, b) => (b === "index.html") - (a === "index.html"))
    .filter(name => !seen.has(from[name]) && seen.add(from[name]));
  const selected = names.slice(0, 9);
  // Puna Abierta's key route pages carry three different, interactive elevation profiles.
  // Add them from the full page list: names above is deduplicated by its shared template.
  if (path.basename(folder) === "puna-abierta") {
    for (const name of ["ruta-santa-cruz.html", "ruta-quilcayhuanca-cojup.html", "ruta-huayhuash.html"]) {
      if (allNames.includes(name) && !selected.includes(name)) selected.push(name);
    }
  }
  return selected.map(name => path.join(folder, name));
};
const covers = fs.existsSync("paginas") ? fs.readdirSync("paginas", { recursive: true }).filter(name => COVER.test(name)).map(name => path.join("paginas", name)).sort() : [];
// One illustration alone in a small file, so it can be redrawn from scratch before it enters the page.
const DRAWING = /(^|[\\/])dibujo\.html$/;
const drawings = fs.existsSync("paginas") ? fs.readdirSync("paginas", { recursive: true }).filter(name => DRAWING.test(name)).map(name => path.join("paginas", name)).sort() : [];
const listed = process.argv.slice(2);
const files = listed.length ? listed : fs.existsSync("paginas")
  ? fs.readdirSync("paginas", { recursive: true }).filter(name => name.endsWith(".html") && !COVER.test(name) && !/(^|[\\/])fuente[\\/]/.test(name) && !/(^|[\\/])portada-elegida\.html$/.test(name) && !DRAWING.test(name)).map(name => path.join("paginas", name)).sort() : [];
if (!files.length && !covers.length && !drawings.length) { console.log("No hay páginas en paginas/."); process.exit(0); }
const shots = path.resolve("artifacts/paginas");
fs.mkdirSync(shots, { recursive: true });
// On GitHub only the pages changed by the push get the slow checks and photographs, so the download stays small enough to open.
const since = process.env.CAMBIOS_DESDE;
const diff = since ? spawnSync("git", ["diff", "--name-only", since, "HEAD", "--", "paginas"], { encoding: "utf8" }) : null;
const touched = diff?.status === 0 ? diff.stdout.split("\n").filter(Boolean) : [];
const changed = [...touched.filter(name => name.endsWith(".html") && !siteOf(name) && !name.includes("/fuente/")), ...[...built.keys()].filter(folder => touched.some(name => name.startsWith(folder + "/") && /\.(html|css|js|json|jsx|webp|jpe?g|png)$/.test(name))).flatMap(kinds)];
const photograph = file => changed.length ? changed.includes(file) : !siteOf(file) || kinds(path.dirname(file)).includes(file);
// Pages made after the creative dice existed must keep what they decided.
const usesDice = file => { if (siteOf(file)) return false; const diary = path.join(path.dirname(file), "diario.md"); return fs.existsSync(diary) && /\bdado\b/i.test(fs.readFileSync(diary, "utf8")); };
const results = [], coverReport = [], looks = new Map();
const DESK = { viewport: { width: 1280, height: 800 } };
let coversFailed = 0;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  if (!listed.length) for (const folder of new Set(covers.map(path.dirname))) {
    const name = path.basename(folder) + "-portadas.png";
    const wrong = await captureCovers(browser, covers.filter(file => path.dirname(file) === folder).map(file => pathToFileURL(path.resolve(file)).href), path.join(shots, name));
    coverReport.push("## Portadas para elegir: " + name, "", ...(wrong.length ? ["FALLOS, corrígelos antes de enseñarlas:", ...wrong.map((text, i) => (i + 1) + ". " + text)] : ["Sin fallos."]), "");
    if (wrong.length) coversFailed++;
  }
  if (!listed.length) for (const file of drawings.filter(photograph)) {
    const name = path.basename(path.dirname(file)) + "-dibujo.png", page = await browser.newPage(DESK);
    await page.goto(pathToFileURL(path.resolve(file)).href);
    const measured = await measureObject(page), wrong = [...await missingPaint(page), ...measured.problems, ...await reviewDrawing(page)];
    if (!measured.declared && await page.$("svg")) wrong.push("El dibujo no se puede medir. Pon en el <g> del objeto data-objeto, data-proporcion y data-foto, y data-identifica en su pieza principal (ILUSTRACION.md, parte 2).");
    if (!await captureDrawings(page, path.join(shots, name))) wrong.push("No hay ningún dibujo de 220 px o más en este archivo.");
    await page.close();
    coverReport.push("## Dibujo aparte: " + name, "", ...(wrong.length ? ["FALLOS, corrígelos antes de llevarlo a la página:", ...wrong.map((text, i) => (i + 1) + ". " + text)] : ["Sin fallos medibles. Ahora ábrelo y pasa las ocho pruebas."]), ...measured.sizes.map(text => "- " + text), "");
    if (wrong.length) coversFailed++;
  }
  for (const file of files) {
    const tool = await browser.newPage();
    await tool.goto(pathToFileURL(path.resolve("chatgpt-gratis/revisor.html")).href);
    // The reviewer's preview cannot read files next to the page, so its own styles travel inside.
    await tool.fill("#code", fs.readFileSync(file, "utf8").replace(/<link\b[^>]*\shref=["'](?![a-z]+:|\/\/)([^"']+\.css)["'][^>]*>/gi, (all, name) => { const css = path.join(path.dirname(file), name); return fs.existsSync(css) ? "<style>" + fs.readFileSync(css, "utf8") + "</style>" : all; }));
    await tool.click("#run");
    await tool.waitForFunction(() => document.querySelector("#list p") !== null, null, { timeout: 30000 });
    const items = await tool.locator("#list li").allTextContents();
    // Local images only resolve from the page's own folder, not inside the reviewer's preview.
    const problems = items.filter(text => {
      const src = text.match(/^Esta imagen no carga: (.+)\.$/)?.[1];
      return !src || /^[a-z]+:|^\/\//i.test(src) || !fs.existsSync(path.resolve(path.dirname(file), src.split(/[?#]/)[0]));
    });
    await tool.close();
    const warnings = [], texts = [], base = path.join(shots, file.replace(/[\\/]/g, "-").replace(/\.html$/, ""));
    for (const [name, width, height] of [["celular", 360, 740], ["computadora", 1280, 800]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(pathToFileURL(path.resolve(file)).href);
      // Photographs that wait for the scroll would leave holes in the picture.
      await page.evaluate(() => Promise.race([Promise.all([...document.images].map(image => { image.loading = "eager"; return image.decode().catch(() => {}); })), new Promise(next => setTimeout(next, 8000))]));
      if (photograph(file)) await page.screenshot({ path: base + "-" + name + ".png", fullPage: true });
      const seen = await inspectPage(page);
      if (photograph(file)) for (const text of await lostText(page)) if (!problems.includes(text)) problems.push(text);
      warnings.push(...seen.warnings.filter(text => !warnings.includes(text)));
      if (photograph(file) && (!siteOf(file) || /index\.html$/.test(file) || siteOf(file).from[path.basename(file)].startsWith("cada-"))) await captureDetails(page, base + "-" + name);
      if (photograph(file)) for (const text of await usePieces(page, base + "-" + name)) { const list = usesDice(file) ? problems : warnings; if (!list.includes(text)) list.push(text); }
      if (name === "computadora") {
        if (!siteOf(file) || path.basename(file) === "index.html") looks.set(file, seen.look);
        if (photograph(file)) { const copy = await readCopy(page); warnings.push(...copyWarnings(copy)); texts.push(...skim(copy)); }
        if (photograph(file)) {
          problems.push(...await collidingText(page));
          if (siteOf(file)) problems.push(...await page.evaluate(edges));
          const made = siteOf(file) && /(creditos|404|gracias)\.html$/.test(file) ? { tells: [] } : await reviewMachine(page); if (made.line) texts.push(made.line, "");
          if (made.machine) (usesDice(file) || siteOf(file) ? problems : warnings).push("Se nota que la hizo una IA. " + made.tells.join(" / "));
          else warnings.push(...made.tells);
          const craft = siteOf(file) ? null : await reviewCraft(page); if (craft) texts.push(craft.line, ...craft.missing.map(text => "- Falta: " + text), "");
          if (craft?.simple) (usesDice(file) ? problems : warnings).push(craft.line + " Lee la lista de lo que falta y sigue trabajando (etapas/4-mejorar.md).");
          warnings.push(...await reviewDrawing(page));
          const measured = await measureObject(page); texts.push(...measured.sizes); problems.push(...await missingPaint(page), ...measured.problems, ...await reviewLogic(page));
          if (!measured.declared && await page.evaluate(() => [...document.querySelectorAll("svg")].some(e => e.getBoundingClientRect().width >= 300))) warnings.push("El dibujo grande no se puede medir: le faltan data-objeto, data-proporcion, data-foto y data-identifica (ILUSTRACION.md, parte 2). Sin medida, la prueba 2 es no."); await captureDrawings(page, base + "-dibujos.png"); await captureLogic(page, base + "-logica.png"); }
        const share = await dominantShare(page);
        if (share === null) { if (usesDice(file)) problems.push('Falta <meta name="direccion" content="dominante:#CÓDIGO"> con el color que domina según tu decisión.'); }
        else if (share < .4) problems.push("El color que prometiste como dominante ocupa solo el " + Math.round(share * 100) + " % de la primera pantalla (mínimo 40 %). La página no cumple tu decisión.");
      }
      else {
        if (photograph(file)) { problems.push(...await reviewMotion(page)); await captureMotion(page, base + "-movimiento.png"); }
      }
      await page.close();
    }
    const chosen = path.join(path.dirname(file), "portada-elegida.html");
    if (photograph(file) && fs.existsSync(chosen)) problems.push(...await brokenPromise(browser, pathToFileURL(path.resolve(chosen)).href, pathToFileURL(path.resolve(file)).href));
    else if (photograph(file) && usesDice(file)) warnings.push("Falta portada-elegida.html, la portada que aprobó la persona. Sin ella no se puede comprobar que la página cumple lo que eligió.");
    problems.push(...creditProblems(file));
    const change = photograph(file) ? await reviewChange(browser, file, base.replace(/-index$/, "") + "-antes-despues.png") : null;
    if (change) { problems.unshift(...change.problems); warnings.unshift(...change.warnings); texts.unshift(...change.texts, ""); }
    results.push({ file, problems, warnings, texts, change });
  }
  for (const [folder, { problems, warnings, pages }] of built) {
    if (listed.length || (changed.length && !changed.some(file => path.dirname(file) === folder))) continue;
    // Every page side by side: whether they belong together is only seen in one picture.
    const name = path.basename(folder) + "-sitio.png", sheet = await browser.newPage({ viewport: { width: 1400, height: 900 } }), cells = [];
    for (const file of kinds(folder)) for (const [size, width] of [["computadora", 380], ["celular", 120]]) { const shot = path.join(shots, file.replace(/[\\/]/g, "-").replace(/\.html$/, "") + "-" + size + ".png"); if (fs.existsSync(shot)) cells.push(`<figure><img width="${width}" src="${pathToFileURL(shot).href}"><figcaption>${path.basename(file)}</figcaption></figure>`); }
    const html = path.join(shots, "hoja.html"); fs.writeFileSync(html, `<meta charset="utf-8"><style>body{margin:16px;background:#777;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start;font:15px sans-serif;color:#fff}figure{margin:0}figcaption{padding:6px 0}img{display:block;max-height:1500px;object-fit:cover;object-position:top}</style>${cells.join("")}`);
    await sheet.goto(pathToFileURL(html).href); await sheet.screenshot({ path: path.join(shots, name), fullPage: true }); await sheet.close(); fs.rmSync(html);
    coverReport.push(`## Sitio completo: ${Object.keys(pages).length} páginas, todas juntas en ${name}`, "", ...(problems.length ? ["FALLOS de enlaces y contenido:", ...problems.slice(0, 30).map((text, i) => (i + 1) + ". " + text)] : ["Todos los enlaces llevan a su sitio."]), ...warnings.map(text => "- " + text), "");
    if (problems.length) coversFailed++;
  }
} finally { await browser.close(); }
for (const [file, others] of lookAlikes(looks)) results.find(r => r.file === file).warnings.push("Usa la misma letra de títulos y casi los mismos colores que " + others.join(", ") + ".");
for (const [file, split] of repeatedOpenings(looks)) results.find(r => r.file === file)[usesDice(file) ? "problems" : "warnings"].push("La portada reparte igual que otras páginas: " + split + ". Usa el dado de AZAR.md.");
// What the page's own file will say about the last request, so nobody has to look for it among the logs.
for (const { file, problems, warnings, change } of results) if (change) {
  const own = problems.slice(0, change.problems.length), other = problems.slice(change.problems.length), list = texts => texts.slice(0, 12).map(text => "- " + text.replace(/\s+/g, " ").slice(0, 400));
  fs.writeFileSync(path.join(shots, "cambio-" + path.basename(path.dirname(file)) + ".md"), [own.length ? "**El cambio tiene FALLOS.** Corrígelos:" : "**El cambio está bien:** se nota donde se pidió y nada más cambió.", "", ...list(own),
    ...(change.warnings.length ? ["", "Revisa esto:", ...list(change.warnings)] : []), ...(change.texts.length > 1 ? ["", "Qué se ve distinto:", ...list(change.texts.slice(1).map(text => text.replace(/^- /, "")))] : []),
    ...(other.length ? ["", "FALLOS de la página que no vienen de la comparación. Si ya estaban, cuéntalos; no los arregles sin permiso:", ...list(other)] : [])].join("\n") + "\n");
}
const failed = results.filter(r => r.problems.length).length;
const numbered = list => list.map((text, i) => (i + 1) + ". " + text);
const report = [...coverReport, ...results.flatMap(({ file, problems, warnings, texts }) => ["## " + file, "",
  ...(problems.length ? ["FALLOS, hay que corregirlos:", ...numbered(problems)] : ["Sin fallos."]), "",
  ...(warnings.length ? ["AVISOS de diseño y textos genéricos, decide tú y explica por qué:", ...numbered(warnings), ""] : []),
  ...(texts.length ? [...texts, ""] : [])])];
console.log(report.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.join("\n") + "\n");
if (failed || coversFailed) { console.error("PAGINAS_CON_FALLOS " + failed + " de " + files.length + (coversFailed ? "; PORTADAS_O_DIBUJOS_CON_FALLOS " + coversFailed : "")); process.exit(1); }
