import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { captureDrawings, captureLogic, reviewDrawing, reviewLogic } from "./review-drawing.mjs";
import { reviewMotion } from "./review-motion.mjs";

const folder = "chatgpt-gratis/escenas", scenes = fs.readdirSync(folder), logic = fs.readFileSync("chatgpt-gratis/LOGICA.md", "utf8"), drawing = fs.readFileSync("chatgpt-gratis/ILUSTRACION.md", "utf8");
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
const options = { skip: browser ? false : "Chromium no está instalado" };
const visit = async (file, work) => { const page = await browser.newPage(); try { await page.goto(pathToFileURL(path.resolve(file)).href); return await work(page); } finally { await page.close(); } };
const write = html => { const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "drawing-")), "index.html"); fs.writeFileSync(file, "<!doctype html><html lang=es><body>" + html); return file; };
test.after(() => browser?.close());

test("the guides and the scenes stay small and match each other", () => {
  for (const text of [logic, drawing]) assert.ok(Buffer.byteLength(text) < 6144);
  const engine = /\/\/ MOTOR:[\s\S]*?\nfunction despertar.*\n/;
  const engines = new Set(scenes.map(name => { const code = fs.readFileSync(path.join(folder, name), "utf8"); assert.ok(Buffer.byteLength(code) < 10752, name); assert.ok(logic.includes("`" + name + "`"), name); return code.match(engine)[0]; }));
  assert.equal(engines.size, 1, "every scene carries the same engine");
});
for (const name of scenes) test("scene " + name + " keeps its rules under random use and shows without JavaScript", options, async () => {
  const [broken, notes, motion] = await visit(path.join(folder, name), page => Promise.all([reviewLogic(page), reviewDrawing(page), reviewMotion(page)]));
  assert.deepEqual([...broken, ...notes, ...motion], []);
});
test("loose lines, flat drawings and broken rules are reported", options, async () => {
  const icon = write("<svg width=600 viewBox='0 0 600 300' aria-label=Cosa>" + "<rect x=200 y=100 width=40 height=40 fill='#a00'/>".repeat(6) + "<path d='M30 30H120' stroke='#333' stroke-width=4 fill=none /></svg>");
  const notes = (await visit(icon, reviewDrawing)).join("\n");
  assert.match(notes, /terminan en el aire, en A1/); assert.match(notes, /solo 2 tonos/);
  const scene = write("<svg width=600 viewBox='0 0 9 9'><rect width=2 height=2 /></svg><script>let x=0;window.escena={acciones:{sube(){x+=1}},paso(){},pinta(){document.querySelector('rect').setAttribute('x',x>3?NaN:x)},reglas:{'no pasa de tres':()=>x<=3}}</script>");
  const broken = (await visit(scene, reviewLogic)).join("\n");
  assert.match(broken, /Se rompe la regla "no pasa de tres".*después de: sube, sube, sube/); assert.match(broken, /no es un número/);
});
test("the sheets exist only when there is something to look at", options, async () => {
  const out = path.join(os.tmpdir(), "drawing-" + process.pid + ".png"), quiet = write("<p>Texto</p>");
  assert.equal(await visit(path.join(folder, "cafe.html"), page => captureDrawings(page, out)), true); assert.ok(fs.statSync(out).size > 9000);
  assert.equal(await visit(path.join(folder, "cafe.html"), page => captureLogic(page, out)), true);
  assert.equal(await visit(quiet, page => captureDrawings(page, out)), false); assert.equal(await visit(quiet, page => captureLogic(page, out)), false);
});
