import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { chromium } from "@playwright/test";
import { brokenPromise, inspectPage, lostText, lookAlikes, repeatedOpenings, coverProblems } from "./page-originality.mjs";

const executablePath = process.env.CHROMIUM_PATH || undefined;
const skip = !existsSync(executablePath || chromium.executablePath()) && "no hay navegador instalado";

async function warningsFor(html) {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.setContent("<style>body{margin:0;font:18px Arial}</style>" + html);
    return (await inspectPage(page)).warnings;
  } finally { await browser.close(); }
}

test("a template page gets a warning for each generic trait", { skip }, async () => {
  const card = '<div style="border-radius:12px;box-shadow:0 1px 4px #0003"><h3>Uno</h3><p>Texto</p></div>';
  const list = (await warningsFor('<div style="background:linear-gradient(#6366f1,#a855f7)"><p style="font-size:14px">Lo mejor</p><h1>Hola <span style="color:red">mundo</span></h1></div>' +
    '<div style="display:grid;grid-template-columns:repeat(3,1fr)">' + card.repeat(3) + "</div><p>Calidad y compromiso</p>")).join("\n");
  for (const trait of [/morado/, /Rótulo/, /otro color/, /3 tarjetas/, /calidad y compromiso/]) assert.match(list, trait);
});

test("a plain page with a price list and blue links gets none", { skip }, async () => {
  assert.deepEqual(await warningsFor('<h1 style="font-family:Bitter">Parchamos llantas en Surco</h1><p>Hoy hasta las 7 <a href="#p" style="color:#0645ad">Ver precios</a></p><h2 id="p">Precios</h2><ul><li>Parche <b>S/ 10</b></li><li>Cadena <b>S/ 40</b></li><li>Freno <b>S/ 20</b></li></ul>'), []);
});

test("fashionable generated-page habits are reported and plain facts are not", { skip }, async () => {
  const block = '<div style="border-left:4px solid red"><svg width="30" height="30"></svg><h3>Uno</h3><p>Texto de relleno suficiente</p></div>';
  const list = (await warningsFor('<h1 style="font-family:Inter">Pan</h1><div>' + block.repeat(3) + '</div><b style="font-size:40px">500+</b> <b style="font-size:40px">98%</b><p>No es solo pan, es una experiencia que recordarás.</p>')).join("\n");
  for (const trait of [/Inter/, /raya de color/, /cifras grandes/, /Icono, título/, /molde de IA/]) assert.match(list, trait);
  assert.deepEqual(await warningsFor('<h1 style="font-family:Bitter">Pan de hoy</h1><p>No abrimos los lunes. Es mejor llamar antes. El pan cuesta <b style="font-size:40px">S/ 12</b></p>'), []);
});

test("a word crossed by a line or too small in a drawing is reported", { skip }, async () => {
  const svg = y => '<h1>Afinamos</h1><svg width="300" height="100"><text x="10" y="50" font-size="18">Martillo</text><text x="10" y="90" font-size="8">Tecla</text><line x1="0" x2="200" y1="' + y + '" y2="' + y + '" stroke="red" stroke-width="4"/></svg>';
  const bad = (await warningsFor(svg(44))).join("\n");
  assert.match(bad, /tacha estas palabras: "Martillo"/);
  assert.match(bad, /ilegibles[^:]*: "Tecla"/);
  assert.doesNotMatch((await warningsFor(svg(20))).join("\n"), /tacha/);
});

test("pages are alike only when they share both typeface and colours", () => {
  const a = { title: "Lora", colors: [[255, 250, 240], [120, 30, 30]] };
  const alike = lookAlikes(new Map([["a", a], ["b", { title: "Lora", colors: [[250, 248, 238], [125, 35, 28]] }], ["c", { ...a, title: "Sora" }], ["d", { title: "Lora", colors: [[10, 20, 40], [90, 200, 120]] }]]));
  assert.deepEqual([...alike], [["a", ["b"]], ["b", ["a"]]]);
});

test("a first screen split like two other pages is reported, like one is not", () => {
  const look = split => ({ split });
  assert.deepEqual([...repeatedOpenings(new Map([["a", look("x")], ["b", look("x")], ["c", look("x")], ["d", look(null)]])).keys()], ["a", "b", "c"]);
  assert.equal(repeatedOpenings(new Map([["a", look("x")], ["b", look("x")], ["c", look(null)]])).size, 0);
});

test("the promised dominant colour is measured on the first screen", { skip }, async () => {
  const { dominantShare } = await import("./page-originality.mjs");
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    const share = async (meta, color) => { await page.setContent(meta + '<body style="margin:0"><div style="height:600px;background:' + color + '"></div>'); return dominantShare(page); };
    const meta = '<meta name="direccion" content="dominante:#123B43">';
    assert.ok(await share(meta, "#123b43") > .95);
    assert.ok(await share(meta, "#f2eee5") < .05);
    assert.equal(await share("", "#123b43"), null);
  } finally { await browser.close(); }
});

test("three covers must differ in typeface and colour and keep the drawing visible", () => {
  const cover = (name, font, color, covered = false) => ({ name, font, color, covered });
  const same = coverProblems([cover("A", "arial", [232, 240, 241]), cover("B", "arial", [216, 229, 229], true), cover("C", "lora", [20, 40, 60])]);
  assert.equal(same.length, 3);
  assert.match(same[0], /A y B/);
  assert.deepEqual(coverProblems([cover("A", "anton", [200, 40, 30]), cover("B", "lora", [240, 240, 230]), cover("C", "sora", [20, 40, 60])]), []);
});

test("words that disappear over a drawing are reported, readable ones are not", { skip }, async () => {
  const browser = await chromium.launch({ executablePath }), page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  try {
    const show = color => page.setContent(`<body style="margin:0;background:#642"><svg style="position:absolute;width:400px;height:300px;background:#eee"></svg><p style="position:absolute;left:40px;top:40px;margin:0;color:${color}">Lunes a sábado</p>`);
    await show("#fff"); assert.match((await lostText(page)).join(), /Lunes a sábado/);
    await show("#222"); assert.deepEqual(await lostText(page), []);
  } finally { await browser.close(); }
});
test("the page must open with the colour and lettering of the cover the person chose", { skip }, async () => {
  const browser = await chromium.launch({ executablePath }), show = (color, font) => "data:text/html," + encodeURIComponent(`<body style="background:${color}"><h1 style="font:60px ${font}">Diez minutos</h1>`);
  try {
    assert.deepEqual(await brokenPromise(browser, show("#8b6343", "Archivo"), show("#8f6646", "Archivo")), []);
    const broken = (await brokenPromise(browser, show("#8b6343", "Archivo"), show("#e3e5da", "Alegreya"))).join();
    const pic = top => show("#8b6343", "Archivo") + encodeURIComponent(`<svg style="position:absolute;left:0;top:${top}px;width:900px;height:400px"></svg>`);
    assert.match((await brokenPromise(browser, pic(200), pic(700))).join(), /ocupaba el 35 % .* solo se ve el 9 %/);
    assert.match(broken, /manda #8b6343 y la página abre con #e3e5da/); assert.match(broken, /archivo y la página en alegreya/);
  } finally { await browser.close(); }
});
