import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { chromium } from "@playwright/test";
import { edges, reviewMachine } from "./review-machine.mjs";

const executablePath = [chromium.executablePath(), "/opt/pw-browsers/chromium"].find(file => fs.existsSync(file));
const PHOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("a page of slogans on coloured bands is recognised, and one of photographs and facts is not", { skip: !executablePath && "needs Chromium" }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.setContent(`<body style="margin:0;background:#f4ead7">${["#8a5a3c", "#f4ead7", "#d9dccf", "#26302c", "#c9b48f"].map(color => `<section style="background:${color};height:700px"><h2 style="font-size:70px">Primero miramos.</h2><p style="font-size:18px">Con calma.</p></section>`).join("")}`);
    const machine = await reviewMachine(page);
    assert.ok(machine.machine && machine.tells.length >= 6, machine.line);
    await page.setContent(`<body style="margin:0 auto;max-width:1200px;background:#fff;font-size:17px"><nav>${[1, 2, 3, 4, 5].map(n => `<a href="file:///ruta-${n}.html">Ruta ${n}</a>`).join(" ")}</nav>${[1, 2, 3, 4, 5].map(n => `<section><h2 style="font-size:28px">Ruta ${n}</h2><img src="${PHOTO}" style="width:600px;height:340px"><p>${"Distancia, desnivel, horas y precio de esta ruta con su época. ".repeat(14)}</p></section>`).join("")}`);
    const real = await reviewMachine(page);
    assert.deepEqual(real.tells.filter(text => !/páginas más/.test(text)), []);
    assert.equal(real.machine, false);
  } finally { await browser.close(); }
});

test("loose photographs, a title off the column and glued links are found", { skip: !executablePath && "needs Chromium" }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const body = (inset, margin, gap) => `<main><h1 style="margin-left:${inset}px">Rutas</h1><h2>Uno</h2><figure style="${margin}"><img src="${PHOTO}" width=300 height=200></figure><h2>Dos</h2></main><footer><a href="a">Rutas</a>${gap}<a href="b">Precios</a></footer>`;
    await page.setContent(body(90, "", "")); assert.equal((await page.evaluate(edges)).length, 3);
    await page.setContent(body(0, "margin:0", " ")); assert.deepEqual(await page.evaluate(edges), []);
  } finally { await browser.close(); }
});
