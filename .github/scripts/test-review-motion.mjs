import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { reviewMotion, captureMotion } from "./review-motion.mjs";

const folder = "chatgpt-gratis/movimiento", guide = fs.readFileSync("chatgpt-gratis/MOVIMIENTO.md", "utf8");
const recipes = fs.readdirSync(folder).filter(name => name.endsWith(".html"));
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
const options = { skip: browser ? false : "Chromium no está instalado" };
const visit = async (file, work) => { const page = await browser.newPage({ viewport: { width: 360, height: 740 } }); try { await page.goto(pathToFileURL(path.resolve(file)).href); return await work(page); } finally { await page.close(); } };
const write = html => { const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "motion-")), "index.html"); fs.writeFileSync(file, html); return file; };
test.after(() => browser?.close());

test("the guide and the recipes stay small and match each other", () => {
  assert.ok(Buffer.byteLength(guide) < 6144);
  for (const name of recipes) { assert.ok(fs.statSync(path.join(folder, name)).size < 4096, name); assert.ok(guide.includes("`" + name + "`"), name); }
  for (const [, name] of guide.matchAll(/`([\w-]+\.html)`/g)) assert.ok(recipes.includes(name), name);
});
test("every recipe passes the motion review", options, async () => {
  const results = await Promise.all(recipes.map(name => visit(path.join(folder, name), reviewMotion)));
  results.forEach((found, i) => assert.deepEqual(found, [], recipes[i]));
});
test("template motion, endless motion and hidden content are reported", options, async () => {
  const file = write(`<!doctype html><html lang="es"><style>section{height:500px}.r{opacity:0;transform:translateY(30px);transition:opacity .6s,transform .6s}.r.v{opacity:1;transform:none}.b{width:50px;animation:a 1s infinite}@keyframes a{to{width:200px}}</style>${"<section class=r><h2>Texto</h2></section>".repeat(4)}<p class=b>gira</p><script>const o=new IntersectionObserver(l=>l.forEach(e=>e.isIntersecting&&e.target.classList.add('v')));document.querySelectorAll('.r').forEach(e=>o.observe(e))</script></html>`);
  const text = (await visit(file, reviewMotion)).join("\n");
  for (const part of [/recalcular la página \(width\)/, /nunca termina/, /se repite en 4 bloques/, /invisible sin JavaScript/, /movimiento reducido todavía/]) assert.match(text, part);
});
test("the contact sheet exists only when something moves", options, async () => {
  const out = path.join(os.tmpdir(), "motion-" + process.pid + ".png");
  assert.equal(await visit(path.join(folder, "arranque.html"), page => captureMotion(page, out)), true);
  assert.ok(fs.statSync(out).size > 5000);
  assert.equal(await visit(write("<!doctype html><p>Quieto</p>"), page => captureMotion(page, out)), false);
});
