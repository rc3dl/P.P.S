#!/usr/bin/env node
// Looks at the drawings of a page (SVG and canvas) and tests the logic of its interactive scenes.
//   node review-drawing.mjs file.html [...]   writes artifacts/paginas/<page>-dibujos.png and -logica.png
// All functions take a Playwright page already on the URL and work on pages of their own.
//   reviewDrawing(page)        -> warnings in Spanish, each with its cell in the grid of the sheet
//   captureDrawings(page, file)-> enlarged drawings with a grid, in grey and at phone size; false if there are none
//   measureObject(page)        -> { declared, problems, sizes } from data-objeto, data-proporcion, data-foto and data-identifica
//   reviewLogic(page)          -> problems in Spanish from window.escena = { acciones, paso(seconds), pinta(), reglas }
//   captureLogic(page, file)   -> each action over time; false if the page has no scene
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

async function open(page, options, work, frozen = false) {
  const context = await page.context().browser().newContext(options);
  try {
    const view = await context.newPage(), errors = [];
    view.on("pageerror", e => errors.push(e.message));
    // With the page's own clock stopped, the scene only advances when this script calls paso(): the result is repeatable.
    if (frozen) await view.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await view.goto(page.url(), { waitUntil: "load" });
    await view.waitForTimeout(frozen ? 100 : 1500);
    return await work(view, errors);
  } finally { await context.close(); }
}
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 360, height: 740 } };

const study = phone => {
  const notes = [], marks = [], NS = "path,line,polyline,polygon,rect,circle,ellipse";
  const big = [...document.querySelectorAll("svg")].filter(s => { const r = s.getBoundingClientRect(); return !s.parentElement.closest("svg") && r.width >= (phone ? 200 : 220) && getComputedStyle(s).visibility !== "hidden" && !(s.closest("[aria-hidden=true]") && /none/.test(s.getAttribute("preserveAspectRatio") ?? "")); });
  big.forEach((svg, index) => {
    const box = svg.getBoundingClientRect(), label = (svg.getAttribute("aria-label") || svg.querySelector("title")?.textContent || "dibujo " + (index + 1)).slice(0, 40), cell = (x, y) => "ABCD"[Math.max(0, Math.min(3, Math.floor((x - box.left) / box.width * 4)))] + Math.max(1, Math.min(3, Math.ceil((y - box.top) / box.height * 3)));
    const shapes = [...svg.querySelectorAll(NS)].filter(e => !e.closest("defs,clipPath,mask,pattern,symbol,marker") && e.getTotalLength && e.getBoundingClientRect().width + e.getBoundingClientRect().height > 0)
      .map(e => { const s = getComputedStyle(e), m = e.getScreenCTM(), r = e.getBoundingClientRect(); return { e, s, m, r, scale: Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), filled: s.fill !== "none" && s.fill !== "transparent" && s.fill !== "rgba(0, 0, 0, 0)", stroked: s.stroke !== "none", length: e.getTotalLength() }; }).filter(x => x.filled || x.stroked);
    if (phone) {
      const thin = shapes.filter(x => x.stroked && !x.filled && parseFloat(x.s.strokeWidth) * x.scale < .6);
      if (thin.length > 2) notes.push("En celular casi no se ven " + thin.length + " líneas de \"" + label + "\" (menos de 0.6 px). Hazlas más gruesas o quítalas en celular.");
      return;
    }
    // Pieces repeated with <use> are as real as the ones drawn in place, wherever their original is kept.
    const uses = [...svg.querySelectorAll("use")].filter(e => !e.closest("defs,symbol") && e.getBoundingClientRect().width > 0), count = (e, deep = 0) => { const t = document.getElementById((e.getAttribute("href") ?? e.getAttribute("xlink:href") ?? "").slice(1)); return !t || deep > 3 ? 0 : (t.matches(NS) ? 1 : 0) + t.querySelectorAll(NS).length + [...t.querySelectorAll("use")].reduce((n, u) => n + count(u, deep + 1), 0); };
    const borrowed = uses.reduce((n, e) => n + count(e), 0), spots = uses.map(e => e.getBoundingClientRect());
    const touches = (x, px, py, pad) => { const inv = x.m.inverse(); for (const [dx, dy] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad], [pad * .7, pad * .7], [-pad * .7, pad * .7], [pad * .7, -pad * .7], [-pad * .7, -pad * .7]]) { const p = new DOMPoint(px + dx, py + dy).matrixTransform(inv); if ((x.filled && x.e.isPointInFill(p)) || (x.stroked && x.e.isPointInStroke(p))) return true; } return false; };
    const solid = shapes.filter(x => x.r.width * x.r.height < box.width * box.height * .5), loose = [];
    for (const x of shapes) {
      if (!x.stroked || x.filled || !/^(path|line|polyline)$/.test(x.e.tagName) || x.length * x.scale < box.width * .03) continue;
      const a = x.e.getPointAtLength(0), b = x.e.getPointAtLength(x.length);
      if (Math.hypot(a.x - b.x, a.y - b.y) < x.length * .01) continue;
      if (shapes.filter(y => y.e.tagName === x.e.tagName && Math.abs(y.length - x.length) < x.length * .03 && y.s.strokeWidth === x.s.strokeWidth).length >= 4) continue; // strings, spokes, rays
      for (const p of [a, b]) { const q = new DOMPoint(p.x, p.y).matrixTransform(x.m); if (q.x < box.left + 2 || q.x > box.right - 2 || q.y < box.top + 2 || q.y > box.bottom - 2) continue; if (!spots.some(r => q.x >= r.left && q.x <= r.right && q.y >= r.top && q.y <= r.bottom) && !solid.some(y => y.e !== x.e && touches(y, q.x, q.y, box.width * .008))) loose.push(q); }
    }
    if (loose.length) { marks.push(...loose.map(q => [index, (q.x - box.left) / box.width, (q.y - box.top) / box.height])); notes.push("En \"" + label + "\" hay líneas que terminan en el aire, en " + [...new Set(loose.map(q => cell(q.x, q.y)))].slice(0, 6).join(", ") + ". Cada línea debe llegar a la pieza que sujeta o señala; si no, quítala."); }
    const colors = new Set(shapes.flatMap(x => [x.filled ? x.s.fill : "", x.stroked ? x.s.stroke : ""]).filter(Boolean)), shade = (borrowed ? document : svg).querySelector("linearGradient,radialGradient");
    if (shapes.length + borrowed < 6) notes.push("\"" + label + "\" tiene solo " + (shapes.length + borrowed) + " formas: a este tamaño parece un icono agrandado. Dibuja sus partes reales o hazlo pequeño.");
    else if (!shade && colors.size < 4) notes.push("\"" + label + "\" usa solo " + colors.size + " tonos: no tiene lado de luz ni de sombra. Da a cada material tres tonos.");
    // Sticker look: nearly every body carries the same dark outline, so nothing has light, edge or depth.
    const solids = shapes.filter(x => x.filled && x.r.width * x.r.height > box.width * box.height * .004), lined = solids.filter(x => x.stroked && parseFloat(x.s.strokeWidth) * x.scale >= 1.8);
    if (solids.length >= 4 && lined.length > solids.length * .55) notes.push("\"" + label + "\" parece una pegatina: " + lined.length + " de " + solids.length + " piezas llevan el mismo contorno. Quítalo y separa las piezas con luz y sombra (chatgpt-gratis/acabado.html).");
    // Wires: many bold lines of one width doing the work of shapes. Faint texture lines and thin spokes do not count.
    const wires = shapes.filter(x => x.stroked && !x.filled && x.e.tagName === "path" && parseFloat(x.s.strokeWidth) * x.scale > box.width * .004 && +x.s.opacity * +x.s.strokeOpacity > .6).reduce((n, x) => n + (x.e.getAttribute("d").match(/m/gi) ?? []).length, 0), bodies = shapes.filter(x => x.filled && !/circle|ellipse/.test(x.e.tagName)).length + borrowed;
    if (wires >= 8 && wires > bodies * 2) notes.push("\"" + label + "\" está hecho de alambres: " + wires + " líneas de grosor igual sobre " + bodies + " formas. Si es algo vivo, cada costilla, pétalo o pliegue debe ser una forma con cara de luz y cara de sombra (ORGANICO.md).");
    if (/none/.test(svg.getAttribute("preserveAspectRatio") ?? "") && svg.querySelector("circle")) notes.push("\"" + label + "\" se deforma: los círculos salen ovalados. Quita preserveAspectRatio=\"none\".");
  });
  return { notes, marks };
};

export async function reviewDrawing(page) {
  const [desk, phone] = await Promise.all([open(page, DESK, v => v.evaluate(study, false)), open(page, PHONE, v => v.evaluate(study, true))]);
  return [...desk.notes, ...phone.notes];
}

// A colour or filter that points to an id nobody defined makes the piece invisible, without any error.
export const missingPaint = page => page.evaluate(() => {
  const lost = new Map, flat = [];
  for (const e of document.querySelectorAll("svg *")) { const s = getComputedStyle(e); for (const value of [s.fill, s.stroke, s.filter, s.clipPath, s.maskImage]) { const id = value?.match(/url\("?[^")]*#([^")]+)"?\)/)?.[1]; if (id && !document.getElementById(id)) lost.set(id, (lost.get(id) ?? 0) + 1); } }
  // A gradient is stretched over the box of its piece; a straight horizontal or vertical line has no box, so it is not painted at all.
  for (const e of document.querySelectorAll("svg path,svg line,svg polyline")) {
    const id = getComputedStyle(e).stroke.match(/url\("?[^")]*#([^")]+)"?\)/)?.[1], paint = id && document.getElementById(id);
    if (!paint || e.closest("defs") || paint.getAttribute("gradientUnits") === "userSpaceOnUse") continue;
    const b = e.getBBox(); if ((b.width === 0) !== (b.height === 0)) flat.push((e.id ? "#" + e.id : e.outerHTML.replace(/ xmlns="[^"]*"/, "").slice(0, 60)));
  }
  if (flat.length) return [...new Set(flat)].slice(0, 4).map(what => "Esta línea recta no se ve: " + what + ". Un degradado no pinta líneas del todo rectas. Dibújala como <rect> con fill, o dale un color liso.").concat(missing());
  return missing(); function missing() { return [...lost].map(([id, n]) => "El dibujo usa \"#" + id + "\" en " + n + (n === 1 ? " pieza" : " piezas") + " y ese degradado o filtro no existe: no se ven como crees. Cópialo dentro de <defs> o corrige el nombre."); }
});

// The maker always says the proportions are right, so the browser measures them: width / height of the real object against the drawn one.
export const measureObject = page => open(page, DESK, v => v.evaluate(() => {
  const problems = [], sizes = [], all = [...document.querySelectorAll("svg[data-objeto],svg [data-objeto]")], n = x => x.toFixed(2);
  for (const e of all) {
    const name = e.dataset.objeto || "dibujo", real = parseFloat(e.dataset.proporcion), box = e.getBoundingClientRect(), key = e.querySelector("[data-identifica]");
    if (e.tagName === "svg") { problems.push("Pon data-objeto en el <g> que contiene solo el objeto \"" + name + "\", sin fondo ni sombra del suelo. En el <svg> se mide el lienzo, no el objeto."); continue; }
    if (!(real > 0) || !/^https:\/\//.test(e.dataset.foto ?? "")) problems.push("\"" + name + "\" no dice de dónde salen sus medidas. Pon data-foto con el enlace a una foto real y data-proporcion con ancho ÷ alto medido en ella.");
    else {
      const drawn = box.width / box.height, off = Math.abs(drawn / real - 1);
      sizes.push("Medido \"" + name + "\": foto " + n(real) + ", dibujo " + n(drawn) + " (ancho ÷ alto), diferencia " + Math.round(off * 100) + " %.");
      // Something alive changes its outline with every step and with its tail, so it gets more room; stretching it to fit the number is cheating.
      if (off > (e.hasAttribute("data-vivo") ? .2 : .1)) problems.push("\"" + name + "\" no tiene la forma real: en la foto ancho ÷ alto es " + n(real) + " y tu dibujo mide " + n(drawn) + ". La prueba 2 es no. " + (drawn > real ? "Hazlo más estrecho o más alto." : "Hazlo más ancho o más bajo."));
    }
    const m = e.getScreenCTM(), sx = Math.hypot(m.a, m.b), sy = Math.hypot(m.c, m.d);
    if (Math.abs(sx / sy - 1) > .04) problems.push("\"" + name + "\" está estirado: su escala es distinta a lo ancho y a lo alto, y deforma cabeza y patas. Usa una sola escala y cambia las medidas de las piezas.");
    if (!key) { problems.push("Marca con data-identifica=\"nombre\" la pieza por la que se reconoce \"" + name + "\" (en un reloj, la esfera)."); continue; }
    const r = key.getBoundingClientRect(), share = r.width * r.height / (box.width * box.height), shift = Math.abs(r.left + r.width / 2 - box.left - box.width / 2) / box.width, piece = key.dataset.identifica || "pieza principal";
    sizes.push("Medida \"" + piece + "\": ocupa el " + Math.round(share * 100) + " % de \"" + name + "\".");
    if (share < .1) problems.push("La pieza \"" + piece + "\" ocupa solo el " + Math.round(share * 100) + " % de \"" + name + "\" (mínimo 10 %). Es lo que hace que se reconozca: la prueba 7 es no. Agrándala según la foto.");
    if (shift > .25) problems.push("La pieza \"" + piece + "\" está arrinconada en \"" + name + "\". Ponla donde está en la foto.");
  }
  return { declared: all.length > 0, problems, sizes };
}));

const sheet = (page, body, file) => open(page, { viewport: { width: 1300, height: 600 } }, async v => { await v.goto("about:blank"); await v.setContent("<body style='margin:20px;font:16px sans-serif;background:#fff;color:#111'>" + body); await v.waitForTimeout(50); await v.screenshot({ path: file, fullPage: true }); });
const safe = text => text.replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");

export async function captureDrawings(page, file) {
  const shots = await open(page, { ...DESK, deviceScaleFactor: 2 }, async v => {
    const { marks } = await v.evaluate(study, false), out = []; let svgIndex = -1;
    for (const e of await v.$$("svg,canvas")) {
      const info = await e.evaluate(n => { const r = n.getBoundingClientRect(); return { ok: !n.parentElement.closest("svg") && r.width >= 220 && getComputedStyle(n).visibility !== "hidden", svg: n.tagName === "svg", label: n.getAttribute("aria-label") || n.tagName }; });
      if (!info.ok) continue; if (info.svg) svgIndex++;
      if (out.length < 4) out.push({ label: info.label, data: (await e.screenshot({ type: "jpeg", quality: 85 })).toString("base64"), marks: info.svg ? marks.filter(m => m[0] === svgIndex) : [] });
    }
    return out;
  });
  if (!shots.length) return false;
  const line = s => "<i style='position:absolute;background:#f0f;opacity:.45;" + s + "'></i>";
  await sheet(page, shots.map(({ label, data, marks }) => { const src = "data:image/jpeg;base64," + data; return "<h2 style='margin:0 0 20px'>" + safe(label) + "</h2><div style='display:flex;gap:30px;margin-bottom:34px;align-items:flex-start'><div style='position:relative;width:900px;flex:none'><img style='width:900px;display:block' src='" + src + "'>"
    + [25, 50, 75].map(p => line("left:" + p + "%;top:0;bottom:0;width:1px")).join("") + [33.33, 66.67].map(p => line("top:" + p + "%;left:0;right:0;height:1px")).join("")
    + [..."ABCD"].map((c, i) => "<b style='position:absolute;top:-19px;left:" + (i * 25 + 12) + "%'>" + c + "</b>").join("") + [1, 2, 3].map(n => "<b style='position:absolute;left:-14px;top:" + ((n - 1) * 33.3 + 14) + "%'>" + n + "</b>").join("")
    + marks.map(m => "<i style='position:absolute;box-sizing:border-box;width:36px;height:36px;border:4px solid red;border-radius:50%;left:calc(" + m[1] * 100 + "% - 18px);top:calc(" + m[2] * 100 + "% - 18px)'></i>").join("")
    + "</div><div><p style='margin:0 0 6px'>En gris: ¿se separan las piezas?</p><img style='width:300px;filter:grayscale(1)' src='" + src + "'><p style='margin:16px 0 6px'>Pequeño: ¿se reconoce?</p><img style='width:130px' src='" + src + "'></div></div>"; }).join(""), file);
  return true;
}

export async function reviewLogic(page) {
  return open(page, DESK, async (v, errors) => {
    const found = await v.evaluate(() => {
      const s = window.escena; if (!s) return [];
      const out = []; if (typeof s.paso !== "function" || typeof s.pinta !== "function" || !s.acciones) return ["window.escena debe tener acciones, paso(segundos) y pinta()."];
      if (!Object.keys(s.reglas ?? {}).length) out.push("La escena no tiene reglas que comprobar. Escribe al menos dos cosas que nunca deben pasar.");
      let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, names = Object.keys(s.acciones), broken = new Set, trail = [], last = [];
      const look = () => [...document.querySelectorAll("svg")].map(e => e.innerHTML).join("") + document.querySelector("main,body").textContent;
      if (!document.querySelector("canvas")) for (const n of names) { const before = look(); let moved = false; s.acciones[n](); last.push(n); for (let i = 0; i < 12 && !moved; i++) { for (let k = 0; k < 24; k++) s.paso(1 / 240); s.pinta(); moved = look() !== before; } trail.push(moved); }
      if (trail.length && !trail.some(Boolean)) out.push("Ninguna acción cambia el dibujo.");
      // A piece that crosses a good part of the drawing within one frame is a cut, not a movement.
      const parts = [...document.querySelectorAll("svg path,svg g[class]")].filter((e, i, all) => !e.closest("defs") && i % Math.ceil(all.length / 40) === 0), jumps = new Set;
      const spot = e => { const r = e.getBoundingClientRect(); return r.width + r.height < 2 || r.width > e.ownerSVGElement.getBoundingClientRect().width * .4 ? null : [r.left + r.width / 2, r.top + r.height / 2]; };
      if (!document.querySelector("canvas")) for (const n of names) { s.acciones[n](); last.push(n); let was = null; for (let f = 0; f < 60; f++) { for (let k = 0; k < 4; k++) s.paso(1 / 240); s.pinta(); const now = parts.map(spot); if (was) parts.forEach((e, i) => { if (was[i] && now[i] && Math.hypot(now[i][0] - was[i][0], now[i][1] - was[i][1]) > e.ownerSVGElement.getBoundingClientRect().width * .12) jumps.add(n); }); was = now; } }
      if (jumps.size) out.push("Una pieza salta de golpe de un sitio a otro al hacer: " + [...jumps].join(", ") + ". Debe recorrer el camino.");
      // Twenty simulated seconds of someone pressing everything at random.
      for (let i = 0; i < 4800; i++) {
        if (chance() < .012) { const n = names[Math.floor(chance() * names.length)]; s.acciones[n](); last.push(n); last.splice(0, last.length - 3); }
        s.paso(1 / 240);
        for (const [name, rule] of Object.entries(s.reglas ?? {})) if (!broken.has(name) && !rule()) { broken.add(name); out.push("Se rompe la regla \"" + name + "\" a los " + (i / 240).toFixed(1) + " s, después de: " + (last.join(", ") || "nada") + "."); }
      }
      s.pinta();
      const bad = [...document.querySelectorAll("svg *")].find(e => [...e.attributes].some(a => /NaN|Infinity|undefined/.test(a.value)));
      if (bad) out.push("Una cuenta sale mal: <" + bad.tagName + " class=\"" + (bad.getAttribute("class") ?? "") + "\"> recibe un valor que no es un número.");
      return out;
    });
    return [...found, ...errors.map(e => "Error de JavaScript en la escena: " + e + ".")];
  }, true);
}

const MOMENTS = [0, .06, .15, .35, .8, 1.8];
export async function captureLogic(page, file) {
  const rows = [];
  const names = await open(page, DESK, v => v.evaluate(() => Object.keys(window.escena?.acciones ?? {}).slice(0, 3)), true);
  if (!names.length) return false;
  await Promise.all(names.map((name, i) => open(page, DESK, async v => {
    const all = await v.$$("svg,canvas"); let target, best = 0;
    for (const e of all) { const size = await e.evaluate(n => getComputedStyle(n).visibility === "hidden" ? 0 : n.getBoundingClientRect().width * n.getBoundingClientRect().height); if (size > best) { best = size; target = e; } }
    if (!target) return;
    await v.evaluate(n => window.escena.acciones[n](), name);
    const row = []; let now = 0;
    for (const t of MOMENTS) { await v.evaluate(n => { for (let k = 0; k < n; k++) window.escena.paso(1 / 240); window.escena.pinta(); }, Math.round((t - now) * 240)); now = t; row.push("<figure style='margin:0;width:200px'><img style='width:200px' src='data:image/jpeg;base64," + (await target.screenshot({ type: "jpeg", quality: 80 })).toString("base64") + "'><figcaption>" + t + " s</figcaption></figure>"); }
    rows[i] = "<h2 style='margin:8px 0'>Acción: " + safe(name) + "</h2><div style='display:flex;gap:10px;margin-bottom:20px'>" + row.join("") + "</div>";
  }, true)));
  await sheet(page, rows.join(""), file);
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const shots = path.resolve("artifacts/paginas"); fs.mkdirSync(shots, { recursive: true });
  try {
    for (const file of process.argv.slice(2)) {
      const page = await browser.newPage(), base = path.join(shots, file.replace(/[\\/]/g, "-").replace(/\.html$/, ""));
      await page.goto(pathToFileURL(path.resolve(file)).href);
      const [warnings, problems] = await Promise.all([reviewDrawing(page), Promise.all([missingPaint(page), measureObject(page).then(m => m.problems), reviewLogic(page)]).then(all => all.flat()), captureDrawings(page, base + "-dibujos.png"), captureLogic(page, base + "-logica.png")]);
      console.log(["## " + file, ...problems.map(t => "FALLO: " + t), ...warnings.map(t => "AVISO: " + t)].join("\n") + (problems.length || warnings.length ? "" : "\nSin fallos en dibujos ni lógica."));
      if (problems.length) process.exitCode = 1;
      await page.close();
    }
  } finally { await browser.close(); }
}
