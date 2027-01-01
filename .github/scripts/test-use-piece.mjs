import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import { usePieces } from "./use-piece.mjs";


const executablePath = [chromium.executablePath(), "/opt/pw-browsers/chromium"].find(file => fs.existsSync(file));

test("a piece is touched once and its defects are named", { skip: !executablePath && "needs Chromium" }, async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pieza-")), browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
    const draw = (height, effect) => `<div data-pieza="x"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" style="display:block;width:300px;height:${height}px;overflow:hidden"><g role="button" tabindex="0" onclick="${effect}"><rect y="60" width="20" height="40"/></g></svg><p aria-live="polite">Toca</p></div>`;
    await page.setContent(draw(300, "document.querySelector('p').textContent='Listo'"));
    assert.deepEqual(await usePieces(page, path.join(folder, "a")), []);
    assert.ok(fs.existsSync(path.join(folder, "a-pieza-x-usada.png")));
    await page.setContent(draw(120, ""));
    const problems = (await usePieces(page, path.join(folder, "b"))).join("\n");
    assert.match(problems, /cortado/);
    assert.match(problems, /no cambia nada/);
    await page.setViewportSize({ width: 1280, height: 800 });
    const kinds = ["Perro", "Gato", "Cuy"].map((kind, i) => `<button onclick="document.querySelector('svg g rect').setAttribute('width',${20 + i})">${kind}</button>`).join("");
    await page.setContent(draw(300, "").replace("<p", `<div role="group">${kinds}</div><p`));
    await usePieces(page, path.join(folder, "c"));
    assert.deepEqual(fs.readdirSync(folder).filter(file => /^c-.*opcion/.test(file)).length, 3, "every version of the drawing is photographed");
  } finally { await browser.close(); fs.rmSync(folder, { recursive: true, force: true }); }
});
