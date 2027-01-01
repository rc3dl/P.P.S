// Compares a page with how it was before the person's last request, and reports anything that changed without being asked for.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { history, leftovers, pageAt, parseChange, strangers } from "./apply-change.mjs";
import { pageParts, sharedRanges, visibleParts } from "./page-map.mjs";

// Runs in the browser: what each visible piece of each part says and looks like, measured from the corner of its own part.
function look(source) {
  const parts = new Function("return (" + source + ")()")();
  const styles = ["color", "backgroundColor", "backgroundImage", "fontFamily", "fontSize", "fontWeight", "fontStyle", "textAlign", "textDecorationLine", "opacity", "borderTopColor", "borderTopWidth", "borderBottomWidth", "borderTopLeftRadius", "boxShadow", "fill", "stroke"];
  return parts.map(part => {
    const from = part.getBoundingClientRect();
    return [part, ...part.querySelectorAll("*")].filter(e => !/^(script|style|template)$/i.test(e.tagName)).map(e => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e), shown = r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
      const text = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ");
      return { tag: e.tagName.toLowerCase(), shown, text, link: e.getAttribute("href") ?? e.getAttribute("src") ?? "", shape: e.ownerSVGElement ? (e.getAttribute("d") ?? "") + (e.getAttribute("transform") ?? "") : "", box: [r.left - from.left, r.top - from.top, r.width, r.height].map(Math.round), style: Object.fromEntries(styles.map(name => [name, s[name]])) };
    });
  });
}

const WORDS = { color: "color de letra", backgroundColor: "color de fondo", backgroundImage: "fondo", fontFamily: "letra", fontSize: "tamaño de letra", fontWeight: "grosor de letra", textAlign: "alineación", opacity: "transparencia", borderTopLeftRadius: "esquinas", boxShadow: "sombra", fill: "relleno del dibujo", stroke: "línea del dibujo" };
const quote = text => '"' + text.slice(0, 60) + (text.length > 60 ? "…" : "") + '"';
export function differences(before, after) {
  const said = [], name = e => e.text ? quote(e.text) : "<" + e.tag + ">";
  const texts = list => list.filter(e => e.shown && e.text).map(e => e.text), gone = texts(before), come = texts(after);
  for (const text of [...come]) { const at = gone.indexOf(text); if (at >= 0) { gone.splice(at, 1); come.splice(come.indexOf(text), 1); } }
  if (gone.length && gone.length === come.length) gone.forEach((text, i) => said.push(quote(text) + " → " + quote(come[i])));
  else { gone.forEach(text => said.push("ya no dice " + quote(text))); come.forEach(text => said.push("ahora dice " + quote(text))); }
  if (before.length !== after.length) { if (!said.length) said.push(`tenía ${before.length} elementos y ahora ${after.length}`); return said; }
  const seen = new Set(), once = text => { if (!seen.has(text)) { seen.add(text); said.push(text); } };
  let moved = null;
  before.forEach((a, i) => {
    const b = after[i];
    if (a.link !== b.link) once("enlace o imagen: " + quote(a.link) + " → " + quote(b.link));
    if (a.shown !== b.shown) once(name(a) + (b.shown ? " ahora se ve" : " ya no se ve"));
    if (!b.shown) return;
    if (a.shape !== b.shape) once("cambió el dibujo");
    for (const key of Object.keys(a.style)) if (a.style[key] !== b.style[key] && (WORDS[key] || !seen.size) && !(key === "opacity" && a.text === "")) once((WORDS[key] ?? key) + " de " + name(b) + ": " + a.style[key].slice(0, 40) + " → " + b.style[key].slice(0, 40));
    if (!moved && a.box.some((value, n) => Math.abs(value - b.box[n]) > 1)) moved = name(b) + " cambió de sitio o de tamaño";
  });
  if (!said.length && moved) said.push(moved);
  return said;
}

async function open(browser, file, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  // Same date and nothing from outside except letters, so the only differences are the ones in the code.
  await page.clock.setFixedTime(new Date("2026-06-10T12:00:00"));
  await page.route(/^https?:\/\/(?!fonts\.(googleapis|gstatic)\.com\/)/, route => route.abort());
  await page.goto(pathToFileURL(path.resolve(file)).href);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  return page;
}

async function photograph(browser, before, after, keys, out) {
  const shots = [];
  for (const [page, list] of [[before, keys.before], [after, keys.after]]) for (const key of keys.show) {
    const at = list.indexOf(key);
    if (at < 0) { shots.push(null); continue; }
    const handle = await page.evaluateHandle("(" + visibleParts + ")()[" + at + "]");
    shots.push((await handle.asElement().screenshot({ animations: "disabled" })).toString("base64"));
  }
  const half = keys.show.length, sheet = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const column = (title, list) => `<div><h1>${title}</h1>${list.map(shot => shot ? `<img src="data:image/png;base64,${shot}">` : "<p>(no existía o se quitó)</p>").join("")}</div>`;
  await sheet.setContent(`<style>body{margin:0;padding:16px;display:grid;grid-template-columns:360px 360px;gap:24px;background:#ddd;font:16px sans-serif}h1{font-size:22px;margin:0 0 12px}img{display:block;width:360px;margin-bottom:16px}</style>${column("Antes", shots.slice(0, half))}${column("Después", shots.slice(half))}`);
  await sheet.screenshot({ path: out, fullPage: true });
  await sheet.close();
}

// Null when the page has no open request: pages being built for the first time are not compared.
export async function reviewChange(browser, file, out) {
  const folder = path.dirname(file), request = path.join(folder, "cambio.json");
  if (path.basename(file) !== "index.html" || !fs.existsSync(request)) return null;
  const change = parseChange(fs.readFileSync(request, "utf8"));
  if (change.error) return { problems: [change.error], warnings: [], texts: [] };
  const past = history(path.relative(".", folder)), before = pageAt(path.relative(".", folder), past[0]?.base), after = fs.readFileSync(file, "utf8");
  if (before === null || before === after) return null;
  return compare(browser, { file, before, after, change, out });
}

export async function compare(browser, { file, before, after, change, out }) {
  const problems = [], warnings = [], texts = ["Cambios frente a la versión anterior. Pedido: " + quote(change.pedido)];
  const whole = change.partes.includes("toda") || Boolean(change.deshacer), allowed = new Set([...change.partes, ...change.cambios.map(edit => edit.en).filter(Boolean)]);
  const old = path.join(path.dirname(file), ".antes-" + process.pid + ".html"), keys = { before: pageParts(before).map(p => p.key), after: pageParts(after).map(p => p.key) };
  fs.writeFileSync(old, before);
  const found = new Map();
  try {
    for (const [device, width, height] of [["celular", 360, 740], ["computadora", 1280, 800]]) {
      const [a, b] = await Promise.all([open(browser, old, width, height), open(browser, file, width, height)]);
      try {
        const source = visibleParts.toString(), [was, is] = [await a.evaluate(look, source), await b.evaluate(look, source)];
        if (was.length !== keys.before.length || is.length !== keys.after.length) { warnings.push("No pude comparar parte por parte: hay una etiqueta mal cerrada. Mira las capturas."); return { problems, warnings, texts }; }
        keys.before.forEach((key, i) => { const at = keys.after.indexOf(key); if (at < 0) return; for (const text of differences(was[i], is[at])) { const list = found.get(key) ?? found.set(key, new Map()).get(key); if (!list.has(text)) list.set(text, device); } });
        if (device === "celular" && out) {
          const touched = [...new Set([...keys.before, ...keys.after])].filter(key => found.has(key) || !keys.before.includes(key) || !keys.after.includes(key));
          if (touched.length) await photograph(browser, a, b, { ...keys, show: touched.slice(0, 5) }, out);
        }
      } finally { await a.close(); await b.close(); }
    }
  } finally { fs.rmSync(old, { force: true }); }
  for (const key of keys.before.filter(key => !keys.after.includes(key))) (whole || allowed.has(key) ? texts : problems).push(`Se quitó la parte "${key}"` + (whole || allowed.has(key) ? "." : " y nadie lo pidió. Devuélvela."));
  for (const key of keys.after.filter(key => !keys.before.includes(key))) (whole || allowed.has(key) ? texts : problems).push(`Hay una parte nueva, "${key}"` + (whole || allowed.has(key) ? "." : ", que nadie pidió."));
  if (!whole && keys.before.filter(key => keys.after.includes(key)).join() !== keys.after.filter(key => keys.before.includes(key)).join()) problems.push("Las partes cambiaron de orden y nadie lo pidió.");
  for (const [key, list] of found) {
    const all = [...list].map(([text, device]) => text + (device === "computadora" ? " (solo en computadora)" : ""));
    if (whole || allowed.has(key)) texts.push(...all.slice(0, 8).map(text => `- ${key}: ${text}`), ...(all.length > 8 ? [`- ${key}: y ${all.length - 8} diferencias más`] : []));
    else problems.push(`"${key}" cambió y no está en el pedido: ${all.slice(0, 3).join("; ")}${all.length > 3 ? " y " + (all.length - 3) + " más" : ""}. Déjala como estaba o, si era necesario, añádela a "partes" y díselo a la persona.`);
  }
  const piece = (html, key) => sharedRanges(html)[key].map(({ start, end }) => html.slice(start, end)).join("\n").replace(/\s+/g, " ");
  const code = piece(before, "codigo") !== piece(after, "codigo");
  if (!whole) {
    if (code && !allowed.has("codigo")) problems.push("Cambió el código que hace funcionar la página y no está en el pedido. Déjalo como estaba.");
    if (piece(before, "cabeza") !== piece(after, "cabeza") && !allowed.has("cabeza")) warnings.push("Cambió la cabecera (título, descripción o letras). ¿Hacía falta?");
    for (const key of change.partes) if (keys.before.includes(key) && keys.after.includes(key) && !found.has(key)) (code ? warnings : problems).push(`Se pidió un cambio en "${key}" y no se nota ninguno.` + (code ? " Si solo cambió cómo funciona, pruébalo." : ""));
    warnings.push(...strangers(before, after, change.pedido));
  }
  if (!change.deshacer) warnings.push(...leftovers(before, after));
  return { problems, warnings, texts };
}
