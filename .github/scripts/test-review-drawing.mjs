import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { captureDrawings, captureLogic, measureObject, missingPaint, reviewDrawing, reviewLogic } from "./review-drawing.mjs";
import { reviewMotion } from "./review-motion.mjs";

const folder = "chatgpt-gratis/escenas", list = (dir, guide, limit) => fs.readdirSync(dir).filter(n => n.endsWith(".html")).map(name => ({ name, file: path.join(dir, name), guide, limit }));
const finish = fs.readFileSync("chatgpt-gratis/ACABADO.md", "utf8"), alive = list("chatgpt-gratis/vivo", finish, 40960);
const organic = fs.readFileSync("chatgpt-gratis/ORGANICO.md", "utf8"), logic = fs.readFileSync("chatgpt-gratis/LOGICA.md", "utf8"), drawing = fs.readFileSync("chatgpt-gratis/ILUSTRACION.md", "utf8");
const scenes = [...list(folder, logic, 10752), ...list("chatgpt-gratis/organico", organic, 20480)];
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
const options = { skip: browser ? false : "Chromium no está instalado" };
const visit = async (file, work) => { const page = await browser.newPage(); try { await page.goto(pathToFileURL(path.resolve(file)).href); return await work(page); } finally { await page.close(); } };
const write = html => { const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "drawing-")), "index.html"); fs.writeFileSync(file, "<!doctype html><html lang=es><body>" + html); return file; };
test.after(() => browser?.close());

test("the guides and the scenes stay small and match each other", () => {
  for (const text of [logic, drawing, organic]) assert.ok(Buffer.byteLength(text) < 7168);
  const engine = /\/\/ MOTOR:[\s\S]*?\nfunction despertar.*\n/;
  const engines = new Set(scenes.map(({ name, file, guide, limit }) => { const code = fs.readFileSync(file, "utf8"); assert.ok(Buffer.byteLength(code) < limit, name); assert.ok(guide.includes("`" + name + "`"), name); return code.match(engine)[0]; }));
  assert.equal(engines.size, 1, "every scene carries the same engine");
});
for (const { name, file } of scenes) test("scene " + name + " keeps its rules under random use and shows without JavaScript", options, async () => {
  const [broken, notes, motion] = await visit(file, page => Promise.all([reviewLogic(page), reviewDrawing(page), reviewMotion(page)]));
  assert.deepEqual([...broken, ...notes, ...motion], []);
});
test("the finish guide names every living example and stays small", () => {
  assert.ok(Buffer.byteLength(finish) < 6656); for (const { name, file, limit } of alive) { assert.ok(finish.includes("`" + name + "`"), name); assert.ok(fs.statSync(file).size < limit, name); }
});
for (const { name, file } of alive) test("living example " + name + " is finished, calm and shows without JavaScript", options, async () => {
  const [broken, notes, motion] = await visit(file, page => Promise.all([reviewLogic(page), reviewDrawing(page), reviewMotion(page)]));
  assert.deepEqual([...broken, ...notes, ...motion], []);
});
test("loose lines, flat drawings and broken rules are reported", options, async () => {
  const icon = write("<svg width=600 viewBox='0 0 600 300' aria-label=Cosa>" + "<rect x=200 y=100 width=40 height=40 fill='#a00'/>".repeat(6) + "<path d='M30 30H120' stroke='#333' stroke-width=4 fill=none /></svg>");
  const notes = (await visit(icon, reviewDrawing)).join("\n");
  assert.match(notes, /terminan en el aire, en A1/); assert.match(notes, /solo 2 tonos/);
  const wires = write("<svg width=600 viewBox='0 0 600 300' aria-label=Hoja>" + [1, 2, 3, 4, 5, 6].map(i => "<rect width=9 height=9 x=" + i * 20 + " fill='#" + i + "a" + i + "' />").join("") + "<path fill=none stroke='#333' stroke-width=6 d='" + "M10 10L90 90".repeat(14) + "'/></svg>");
  assert.match((await visit(wires, reviewDrawing)).join("\n"), /hecho de alambres: 14 líneas/);
  const leap = write("<svg width=600 viewBox='0 0 600 300'><path d='M0 0h40v40z'/></svg><script>let x=0;window.escena={acciones:{va(){x=0}},paso(h){x+=h},pinta(){document.querySelector('path').setAttribute('transform','translate('+(x>.5?400:0)+')')},reglas:{a:()=>true}}</script>");
  assert.match((await visit(leap, reviewLogic)).join("\n"), /salta de golpe.*va/);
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

test("the finished example passes and the same object drawn like a sticker does not", options, async () => {
  const html = fs.readFileSync("chatgpt-gratis/acabado.html", "utf8"), only = n => write("<style>svg{width:600px}</style>" + html.match(/<svg[\s\S]*?<\/svg>/g)[n]);
  assert.deepEqual(await visit(only(1), reviewDrawing), []);
  const box = i => `<rect x="${i * 60}" y="40" width="50" height="90" fill="hsl(${i * 40} 40% 50%)" stroke="#222" stroke-width="5"/>`;
  assert.match((await visit(write(`<svg viewBox="0 0 400 200" style="width:600px">${[0, 1, 2, 3, 4, 5].map(box).join("")}</svg>`), reviewDrawing)).join(), /pegatina/);
});

test("a piece painted with a gradient that does not exist is reported", options, async () => {
  const svg = id => write(`<svg viewBox="0 0 10 10" style="width:300px"><defs><linearGradient id="madera"/></defs><rect width="9" height="9" fill="url(#${id})"/></svg>`);
  assert.match((await visit(svg("roble"), missingPaint)).join(), /#roble/);
  assert.deepEqual(await visit(svg("madera"), missingPaint), []);
});

test("a straight line painted with a gradient is reported because browsers do not draw it", options, async () => {
  const svg = d => write(`<svg viewBox="0 0 10 10" style="width:300px"><defs><linearGradient id="g"><stop stop-color="red"/></linearGradient></defs><path d="${d}" stroke="url(#g)"/></svg>`);
  assert.match((await visit(svg("M5 1V9"), missingPaint)).join(), /línea recta no se ve/);
  assert.deepEqual(await visit(svg("M5 1L6 9"), missingPaint), []);
});

test("the real shape and the identifying piece are measured, not believed", options, async () => {
  const svg = (w, r, data = 'data-proporcion="0.5" data-foto="https://example.com/a.jpg"') => write(`<svg viewBox="0 0 400 400" style="width:400px"><g data-objeto="reloj" ${data}><rect width="${w}" height="200"/><circle data-identifica="esfera" cx="50" cy="60" r="${r}"/></g></svg>`);
  const good = await visit(svg(100, 40), measureObject);
  assert.deepEqual(good.problems, []); assert.match(good.sizes.join(), /foto 0.50, dibujo 0.50/);
  assert.match((await visit(svg(180, 40), measureObject)).problems.join(), /no tiene la forma real.*más estrecho/);
  const squeezed = write(`<svg viewBox="0 0 400 400" style="width:400px"><g data-objeto="perro" data-vivo data-proporcion="0.58" data-foto="https://example.com/a.jpg" transform="scale(1.3 1)"><rect width="100" height="200"/><circle data-identifica="cabeza" cx="50" cy="60" r="40"/></g></svg>`);
  assert.match((await visit(squeezed, measureObject)).problems.join(), /^"perro" está estirado/);
  assert.match((await visit(svg(100, 12), measureObject)).problems.join(), /ocupa solo el 3 %/);
  assert.match((await visit(svg(100, 40, ""), measureObject)).problems.join(), /data-foto/);
});
