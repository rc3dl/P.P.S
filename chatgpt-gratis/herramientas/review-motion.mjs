#!/usr/bin/env node
// Checks the motion of a page and photographs it over time, so an assistant that cannot watch a page can still judge it.
//   node review-motion.mjs file.html [...]   writes artifacts/paginas/<page>-movimiento.png
// reviewMotion(page) takes a Playwright page already on the URL and returns a list of problems in Spanish.
// captureMotion(page, file) writes the contact sheet and returns true, or false if nothing moves. Both use their own pages.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const LAYOUT = /^(width|height|blockSize|inlineSize|(min|max)(Width|Height)|top|right|bottom|left|inset.*|margin.*|padding.*|fontSize|lineHeight|letterSpacing|gap|flex.*|grid.*)$/;

async function open(page, options, work) {
  const context = await page.context().browser().newContext({ viewport: page.viewportSize() ?? { width: 360, height: 740 }, ...options });
  try {
    const view = await context.newPage();
    await view.addInitScript(() => { window.__cls = 0; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch {} });
    await view.goto(page.url(), { waitUntil: "load" });
    return await work(view);
  } finally { await context.close(); }
}

// Walks the page like a reader and records every animation that runs. Evaluated by Playwright, so it also works with page scripts off.
const walk = () => new Promise(async done => {
  const seen = new Map(), wait = ms => new Promise(r => setTimeout(r, ms));
  const name = e => { const t = (e.textContent || e.getAttribute?.("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 32), c = e.getAttribute?.("class")?.split(" ")[0]; return "<" + e.tagName.toLowerCase() + (c ? "." + c : "") + ">" + (t ? " \"" + t + "\"" : ""); };
  const look = () => { for (const a of document.getAnimations()) {
    if (seen.has(a) || !a.effect?.target) continue;
    const e = a.effect.target, t = a.effect.getComputedTiming(), frames = a.effect.getKeyframes();
    const props = [...new Set(frames.flatMap(f => Object.keys(f)))].filter(p => !["offset", "computedOffset", "easing", "composite"].includes(p));
    const block = e.closest("section,article,header,footer,main>div") ?? e;
    if (!block.dataset.motionBlock) block.dataset.motionBlock = String(window.__n = (window.__n ?? 0) + 1);
    seen.set(a, { who: name(e), pseudo: a.effect.pseudoElement ?? "", props, start: JSON.stringify(frames[0] ?? {}, (k, v) => ["offset", "computedOffset", "easing", "composite"].includes(k) ? undefined : v),
      endless: t.iterations === Infinity, end: t.endTime, scroll: a.timeline !== null && !(a.timeline instanceof DocumentTimeline), block: block.dataset.motionBlock, zero: frames.some(f => /scale\(0(, ?0)?\)/.test(f.transform ?? "")) });
  } };
  for (let i = 0; i < 6; i++) { look(); await wait(60); }
  const step = innerHeight * .6, root = document.documentElement; root.style.scrollBehavior = "auto";
  for (let y = 0; y < Math.min(root.scrollHeight, 15000); y += step) { scrollTo(0, y); await wait(50); look(); await wait(60); look(); }
  done([...seen.values()]);
});

// Readable content that nobody can see once every part of the page has been on screen and had time to settle.
// The waiting happens here and not in the page: page timers never fire while JavaScript is off.
const mark = () => {
  document.documentElement.style.scrollBehavior = "auto";
  [...document.querySelectorAll("h1,h2,h3,p,li,a,button,img,svg,td,dd,figcaption,blockquote,label")]
    .filter(e => !e.parentElement.closest("svg,a,button") && !e.closest("dialog,[popover],details,[hidden],[aria-hidden=true],template")).forEach((e, i) => { e.dataset.motionId = i; });
  return [Math.min(document.documentElement.scrollHeight, 15000), innerHeight];
};
const look = y => {
  if (y !== null) scrollTo(0, y);
  const faded = e => { for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const s = getComputedStyle(n); if (+s.opacity < .1 || s.visibility === "hidden" || /inset\((100%|0px 0px 100%|0px 100%|100% 0px)|circle\(0/.test(s.clipPath)) return true; } return false; };
  let missing = 0;
  for (const e of document.querySelectorAll("[data-motion-id]")) { const r = e.getBoundingClientRect(); if (e.dataset.motionSeen === "ok" || r.width < 2 || r.bottom < 0 || r.top > innerHeight) continue; if (faded(e)) { e.dataset.motionSeen = "faded"; missing++; } else e.dataset.motionSeen = "ok"; }
  return missing;
};
const report = () => [...document.querySelectorAll("[data-motion-id]")].map(e => [e.dataset.motionId, e.dataset.motionSeen ?? "gone", "<" + e.tagName.toLowerCase() + "> \"" + (e.textContent || e.getAttribute("alt") || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 32) + "\""]);
async function hidden(view) {
  const [height, screen] = await view.evaluate(mark);
  await view.waitForTimeout(1500);
  for (let y = 0; y < height; y += screen * .5) {
    await view.evaluate(look, y); await view.waitForTimeout(60);
    if (await view.evaluate(look, null)) { await view.waitForTimeout(900); await view.evaluate(look, null); }
  }
  return view.evaluate(report);
}

const some = list => { const all = [...new Set(list)]; return all.slice(0, 3).join("; ") + (all.length > 3 ? " y " + (all.length - 3) + " más" : ""); };

export async function reviewMotion(page) {
  const found = [];
  const [[moves, shift, pause], seen, noScript, reduced, still] = await Promise.all([
    open(page, {}, async v => [await v.evaluate(walk), await v.evaluate(() => window.__cls), await v.evaluate(() => [...document.querySelectorAll("button")].some(b => /paus|deten|parar/i.test(b.textContent + (b.getAttribute("aria-label") ?? ""))))]),
    open(page, {}, hidden), open(page, { javaScriptEnabled: false }, hidden), open(page, { reducedMotion: "reduce" }, hidden),
    open(page, { reducedMotion: "reduce" }, v => v.evaluate(walk))
  ]);
  const costly = moves.filter(m => m.pseudo !== "::details-content" && m.props.some(p => LAYOUT.test(p)));
  if (costly.length) found.push("Animaciones que obligan a recalcular la página (" + some(costly.flatMap(m => m.props.filter(p => LAYOUT.test(p)))) + ") en " + some(costly.map(m => m.who)) + ". Usa transform, opacity o clip-path.");
  const endless = moves.filter(m => m.endless && !m.scroll);
  if (endless.length && !pause) found.push("Movimiento que nunca termina en " + some(endless.map(m => m.who)) + ". Hazlo terminar en menos de 5 segundos o añade un botón para pausarlo.");
  const slow = moves.filter(m => !m.endless && !m.scroll && m.end > 2500);
  if (slow.length) found.push("Animación demasiado larga (" + Math.max(...slow.map(m => m.end)) / 1000 + " s con su espera) en " + some(slow.map(m => m.who)) + ". Todo debe quedar quieto antes de 2.5 s.");
  const zero = moves.filter(m => m.zero);
  if (zero.length) found.push("Algo aparece desde scale(0) en " + some(zero.map(m => m.who)) + ". Empieza desde 0.9 o más, con opacity.");
  const same = new Map();
  for (const m of moves) if (/opacity|transform|translate/.test(m.props.join()) && !m.endless) { const key = m.props.slice().sort().join() + m.start; (same.get(key) ?? same.set(key, new Set).get(key)).add(m.block); }
  const repeated = Math.max(0, ...[...same.values()].map(s => s.size));
  if (repeated >= 4) found.push("La misma entrada se repite en " + repeated + " bloques: se ve a plantilla. Déjala en uno y que los demás aparezcan quietos.");
  if (shift > .1) found.push("El contenido salta al cargar o al bajar (CLS " + shift.toFixed(2) + ", máximo 0.1). Reserva el espacio de imágenes y letras.");

  const normal = new Map(seen.map(x => [x[0], x]));
  const never = [...normal.values()].filter(x => x[1] === "faded");
  if (never.length) found.push("Contenido que queda invisible aunque se recorra la página: " + some(never.map(x => x[2])) + ".");
  for (const [label, list] of [["sin JavaScript", noScript], ["con movimiento reducido", reduced]]) {
    const lost = list.filter(x => x[1] === "faded" && normal.get(x[0])?.[1] === "ok");
    if (lost.length) found.push("Contenido invisible " + label + ": " + some(lost.map(x => x[2])) + ". El estado final debe ser el normal del CSS.");
  }
  const calm = still.filter(m => (m.scroll || m.end > 50) && m.props.some(p => p !== "opacity" && !/color/i.test(p)));
  if (calm.length) found.push("Con movimiento reducido todavía se mueve " + some(calm.map(m => m.who)) + ". Mete el movimiento dentro de @media (prefers-reduced-motion: no-preference).");
  return found;
}

const MOMENTS = [0, 150, 300, 500, 800, 1300], PROGRESS = [.1, .3, .5, .7, .9];
export async function captureMotion(page, file) {
  const rows = await open(page, {}, async v => {
    const out = [], shot = async label => ({ label, data: (await v.screenshot({ type: "jpeg", quality: 70 })).toString("base64") });
    const timed = await v.evaluate(() => { window.__held = document.getAnimations().filter(a => a.timeline instanceof DocumentTimeline); window.__held.forEach(a => a.pause()); return window.__held.length; });
    if (timed) {
      const row = [];
      for (const ms of MOMENTS) { await v.evaluate(t => window.__held.forEach(a => { a.currentTime = t; }), ms); row.push(await shot(ms + " ms")); }
      await v.evaluate(() => window.__held.forEach(a => { try { a.finish(); } catch { a.play(); } }));
      out.push({ title: "Al cargar", row });
    }
    const spans = await v.evaluate(() => {
      const list = new Map(); document.documentElement.style.scrollBehavior = "auto";
      for (const a of document.getAnimations()) { const s = a.timeline && !(a.timeline instanceof DocumentTimeline) && a.timeline.subject; if (s && !list.has(s)) { const r = s.getBoundingClientRect(); list.set(s, [r.top + scrollY - innerHeight, r.bottom + scrollY]); } }
      const scenes = []; for (const r of list.values()) if (!scenes.some(s => Math.min(s[1], r[1]) - Math.max(s[0], r[0]) > .6 * (r[1] - r[0]))) scenes.push(r);
      return scenes.slice(0, 3);
    });
    for (const [i, [from, to]] of spans.entries()) {
      const row = [];
      for (const p of PROGRESS) { await v.evaluate(y => scrollTo(0, y), from + (to - from) * p); await v.waitForTimeout(80); row.push(await shot(Math.round(p * 100) + " % del recorrido")); }
      out.push({ title: "Al bajar, escena " + (i + 1), row });
    }
    return out;
  });
  if (!rows.length) return false;
  await open(page, { viewport: { width: 1300, height: 600 } }, async v => {
    await v.goto("about:blank");
    await v.setContent("<body style='margin:20px;font:16px sans-serif'>" + rows.map(r => "<h2 style='margin:8px 0'>" + r.title + "</h2><div style='display:flex;gap:10px;margin-bottom:20px'>" + r.row.map(s => "<figure style='margin:0;width:200px'><img style='width:200px;border:1px solid #999' src='data:image/jpeg;base64," + s.data + "'><figcaption>" + s.label + "</figcaption></figure>").join("") + "</div>").join(""));
    await v.screenshot({ path: file, fullPage: true });
  });
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const shots = path.resolve("artifacts/paginas"); fs.mkdirSync(shots, { recursive: true });
  try {
    for (const file of process.argv.slice(2)) {
      const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
      await page.goto(pathToFileURL(path.resolve(file)).href);
      const problems = await reviewMotion(page);
      await captureMotion(page, path.join(shots, file.replace(/[\\/]/g, "-").replace(/\.html$/, "") + "-movimiento.png"));
      console.log("## " + file + "\n" + (problems.length ? problems.map((t, i) => (i + 1) + ". " + t).join("\n") : "Sin fallos de movimiento."));
      if (problems.length) process.exitCode = 1;
      await page.close();
    }
  } finally { await browser.close(); }
}
