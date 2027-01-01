import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { chromium } from "@playwright/test";
import { reviewCraft } from "./review-craft.mjs";
import { collidingText } from "./page-originality.mjs";

const executablePath = process.env.CHROMIUM_PATH || undefined, skip = !existsSync(executablePath || chromium.executablePath()) && "no hay navegador instalado";
const on = async (html, work) => { const browser = await chromium.launch({ executablePath }), page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); try { await page.goto("data:text/html," + encodeURIComponent("<!doctype html><meta charset=utf-8>" + html)); return await work(page); } finally { await browser.close(); } };
const text = "<h2>Servicios</h2><p>Consulta, vacunas y curaciones para perros, gatos y cuyes del barrio.</p>", flat = `<section style="height:800px">${text}</section>`;

test("a correct but plain page is called simple and told what is missing", { skip }, async () => {
  const r = await on(`<main>${flat.repeat(4)}<button>Copiar mensaje</button></main><script>document.querySelector("button").onclick=e=>e.target.textContent="Mensaje copiado, pégalo en WhatsApp"</script>`, reviewCraft);
  assert.equal(r.simple, true); assert.equal(r.useful, ""); assert.match(r.missing.join(), /Interacción útil.*pantallas 1, 2, 3, 4/s);
});
test("a page with an answer, pictures, material, scroll and finish passes", { skip }, async () => {
  const pic = `<svg viewBox="0 0 10 5" style="width:900px;height:420px;background:#964"></svg>`;
  const r = await on(`<link rel=icon href="data:,"><style>::selection{background:#964}h2{text-wrap:balance;font-size:110px}:focus-visible{outline:3px solid}button{transition:background .2s}button:hover{background:#333}button:active{translate:0 1px}.g{display:grid;grid-template-columns:1fr 1fr}.m{background:repeating-linear-gradient(90deg,#fff,#eee 9px);box-shadow:0 1px 2px #0003,0 9px 30px #0002}.s{position:sticky;top:0;height:420px}h3{font-size:30px}small{font-size:13px}</style>
    <main><section style="min-height:800px">${pic}<h2>Mira</h2></section><section class="g" style="min-height:900px"><div class="s">${pic}</div><ol><li>Uno</li></ol></section><section class="m" style="min-height:800px"><table><tr><td>S/ 40</td></tr></table><h3>Precio</h3><small>nota</small></section><section style="min-height:700px">${pic}<button>Cojea</button><p id=o></p><select><option>a</select></section></main><script>document.querySelector("button").onclick=()=>{document.querySelector("#o").textContent="Tráelo hoy si no apoya la pata; si la apoya, manda un video."}</script>`, reviewCraft);
  assert.deepEqual(r.missing, []); assert.equal(r.simple, false); assert.equal(r.useful, "Cojea");
});
test("texts printed one over another are found", { skip }, async () => {
  assert.match((await on(`<div style="display:grid;grid-template-columns:60px 60px"><b style="font-size:44px;white-space:nowrap">S/ 40</b><b style="font-size:44px;white-space:nowrap">Desde S/ 35</b></div>`, collidingText)).join(), /"S\/ 40" y "Desde S\/ 35"/);
  assert.match((await on(`<div style="background:#eee;width:80px;font-size:40px;white-space:nowrap">Desde S/ 35</div>`, collidingText)).join(), /borde de su caja/);
  assert.deepEqual(await on("<h1>Uno</h1><p>Dos <b>tres</b> cuatro</p>", collidingText), []);
});
