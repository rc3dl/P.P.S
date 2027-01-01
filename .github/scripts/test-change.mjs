import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { note, applyEdits, leftovers, parseChange, strangers, undoTarget } from "./apply-change.mjs";
import { compare } from "./review-change.mjs";
import { describe, facts, pageParts, parse } from "./page-map.mjs";

// A copy, because the real page changes with what its owner asks for.
const html = fs.readFileSync(".github/scripts/fixtures/pagina-de-ejemplo.html", "utf8");
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
const visual = { skip: !browser ? "Chromium no está instalado" : false };
test.after(() => browser?.close());
const order = data => { const change = parseChange(JSON.stringify(data)); assert.equal(change.error, undefined, change.error); return change; };
const check = async (after, change) => { const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cambio-")), "index.html"); fs.writeFileSync(file, after); return compare(browser, { file, before: html, after, change }); };

test("the map names every part and every place a price appears", () => {
  assert.deepEqual(pageParts(html).map(part => part.key), ["encabezado", "inicio", "carta", "recogida", "contacto", "pie"]);
  const price = facts(html).find(fact => fact.kind === "precio" && fact.value === "42");
  assert.deepEqual([...new Set(price.places.map(place => place.part))], ["inicio", "carta"]);
  assert.equal(price.places.length, 3);
  const map = describe("puerto-nueve", html);
  assert.ok(Buffer.byteLength(map) < 4096); assert.match(map, /WHATSAPP PENDIENTE/);
});
test("phones, hours and hidden copies count as facts, drawings do not", () => {
  const list = facts('<body><section id="a"><p>De 9 a 18 h. Llama al +51 999 888 777</p><a href="https://wa.me/51999888777">Escribe</a><svg><path d="M 123456789 42"/></svg></section></body>');
  assert.deepEqual(list.map(fact => fact.value).sort(), ["18:00", "999888777", "9:00"].sort());
  assert.equal(list.find(fact => fact.kind === "teléfono").places.length, 2);
});
test("a request is applied whole or not at all", () => {
  const good = { en: "carta", busca: "S/ 38", pon: "S/ 39" };
  for (const [bad, reason] of [[{ en: "carta", busca: "no existe", pon: "x" }, /no encuentro/], [{ en: "recogida", busca: "S/ 38", pon: "x" }, /no está en "partes"/], [{ en: "carta", busca: "</ul>", pon: "" }, /aparece \d+ veces/], [{ en: "nada", busca: "x", pon: "y" }, /no existe la parte/], [{ en: "carta", busca: "<h2>La carta</h2>", pon: "<h2>La carta" }, /sin cerrar/]]) {
    const result = applyEdits(html, order({ pedido: "sube el mixto a 39", partes: ["carta"], cambios: [good, bad] }));
    assert.equal(result.html, html); assert.match(result.problems.join("\n"), reason);
  }
});
test("the place where a change shows must be a visible part that exists", () => {
  const cambios = [{ en: "estilos", busca: "background:var(--foam)", pon: "background:var(--white)" }];
  assert.match(applyEdits(html, order({ pedido: "ponlo blanco", partes: ["estilos"], cambios })).problems.join(), /no se ve.*recogida/);
  assert.match(applyEdits(html, order({ pedido: "ponlo blanco", partes: ["recojo"], cambios })).problems.join(), /no existe/);
  assert.deepEqual(applyEdits(html, order({ pedido: "ponlo blanco", partes: ["recogida"], cambios })).problems, []);
});
test("text copied with other spaces is still found, and $ signs stay as written", () => {
  const page = '<body><section id="a"><p>Hola\n      mundo</p></section></body>';
  const { html: after } = applyEdits(page, order({ pedido: "cambia el saludo", partes: ["a"], cambios: [{ en: "a", busca: "Hola mundo", pon: "Cuesta $1 y $&" }] }));
  assert.match(after, /Cuesta \$1 y \$&/);
});
test("broken requests explain themselves", () => {
  for (const [text, reason] of [["{", /no es JSON/], ['{"partes":["a"]}', /Falta "pedido"/], ['{"pedido":"sube"}', /Falta "partes"/], ['{"pedido":"sube","partes":["a"],"cambios":[{"pon":"x"}]}', /necesita "en"/], ['{"pedido":"vuelve","deshacer":"--all"}', /"deshacer"/]]) assert.match(parseChange(text).error, reason);
});
test("a price changed in one place only, and a price nobody gave, are both reported", () => {
  const change = order({ pedido: "sube las conchas negras a 45", partes: ["carta"], cambios: [{ en: "carta", busca: 'data-price="42"', pon: 'data-price="45"' }, { en: "carta", busca: "S/ 42", pon: "S/ 45" }] });
  const { html: after } = applyEdits(html, change);
  assert.match(leftovers(html, after).join(), /S\/42.*sigue en inicio/);
  assert.deepEqual(strangers(html, after, change.pedido), []);
  assert.deepEqual(strangers(html, html.replaceAll("16:00", "17:00"), "cerramos a las 5"), []);
  assert.match(strangers(html, after, "sube las conchas negras a 43").join(), /45/);
});
test("going back twice goes two requests back", () => {
  const past = [{ deshacer: true, base: "d" }, { deshacer: true, base: "c" }, { base: "b" }, { base: "a" }];
  assert.equal(undoTarget(past.slice(1)), "b"); assert.equal(undoTarget(past), "a"); assert.equal(undoTarget([past[0]]), null);
});

// Ten things an owner says. Each one must be applied, be visible where it was asked and change nothing else.
const dish = (name, price) => `<li class="dish" data-name="${name}" data-price="${price}"><div class="dish-info"><span class="dish-name">${name}</span><span class="dish-price">S/ ${price}</span></div><div class="quantity"><button type="button" aria-label="Quitar ${name}" data-step="-1" disabled>−</button><output aria-live="polite">0</output><button type="button" aria-label="Agregar ${name}" data-step="1">+</button></div></li>`;
const ORDERS = [
  { pedido: "sube el ceviche de conchas negras a 45", partes: ["inicio", "carta"], cambios: [{ en: "inicio", busca: "S/42", pon: "S/45" }, { en: "carta", busca: 'data-price="42"', pon: 'data-price="45"' }, { en: "carta", busca: "S/ 42", pon: "S/ 45" }] },
  { pedido: "ahora cerramos a las 5 de la tarde, 17:00", partes: ["recogida"], cambios: [{ en: "recogida", busca: "16:00", pon: "17:00", todas: true }] },
  { pedido: "agrega leche de tigre a 15 en entradas", partes: ["carta"], cambios: [{ en: "carta", busca: '<h3 id="entradas-title">Entradas</h3>\n              <ul class="dishes">', pon: '<h3 id="entradas-title">Entradas</h3>\n              <ul class="dishes">\n                ' + dish("Leche de tigre", 15) }] },
  { pedido: "quita la limonada", partes: ["carta"], cambios: [{ en: "carta", busca: html.match(/<li class="dish" data-name="Limonada".*?<\/li>/)?.[0] ?? "x", pon: "" }] },
  { pedido: "el título de la carta que diga Platos y bebidas", partes: ["carta"], cambios: [{ en: "carta", busca: "<h2>La carta</h2>", pon: "<h2>Platos y bebidas</h2>" }] },
  { pedido: "el botón de arriba más grande", partes: ["inicio"], cambios: [{ en: "estilos", busca: ".hero .button{margin-top:2px}", pon: ".hero .button{margin-top:2px;font-size:20px;padding:16px 30px}" }] },
  { pedido: "la dirección es Av. Huaylas 120", partes: ["contacto"], cambios: [{ en: "contacto", busca: "[DIRECCIÓN PENDIENTE]", pon: "Av. Huaylas 120" }] },
  { pedido: "el cuadro de antes de venir que no sea verde, ponlo blanco", partes: ["recogida"], cambios: [{ en: "estilos", busca: ".pickup-note{padding:28px;background:var(--foam)", pon: ".pickup-note{padding:28px;background:var(--white)" }] },
  { pedido: "pon una parte de preguntas después de la recogida", partes: ["preguntas"], cambios: [{ despues_de: "recogida", pon: '<section class="section" id="preguntas"><div class="wrap"><h2>Preguntas</h2><p>¿Hacen reparto? No, solo recogida en el local.</p></div></section>' }] },
  { pedido: "cambia el amarillo por naranja en toda la página", partes: ["toda"], cambios: [{ en: "estilos", busca: "--lemon:#e4c95a", pon: "--lemon:#f0a35a" }] },
];
test("ten everyday requests are applied and nothing else moves", visual, async () => {
  await Promise.all(ORDERS.map(async data => {
    const change = order(data), result = applyEdits(html, change);
    assert.deepEqual(result.problems, [], data.pedido);
    assert.ok(parse(result.html).broken <= parse(html).broken);
    const seen = await check(result.html, change);
    assert.deepEqual(seen.problems, [], data.pedido); assert.deepEqual(seen.warnings, [], data.pedido);
    assert.ok(seen.texts.length > 1, data.pedido);
  }));
});
test("changes nobody asked for are caught, even through shared styles or code", visual, async () => {
  const change = order({ pedido: "sube el mixto a 40", partes: ["carta"] }), asked = html.replace('data-price="38"', 'data-price="40"').replace("S/ 38", "S/ 40");
  assert.notEqual(asked, html);
  await Promise.all([
    [page => page, null],
    [page => page.replace("h2{font-size:clamp(36px,5vw,54px)", "h2{font-size:clamp(30px,4vw,44px)"), /"recogida" cambió.*tamaño de letra/],
    [page => page.replace("Atendemos de martes a domingo", "Te esperamos de martes a domingo"), /Atendemos/],
    [page => page.replace(/<section class="section" id="contacto">[\s\S]*?<\/section>/, ""), /Se quitó la parte "contacto"/],
    [page => page.replace("Math.min(99", "Math.min(9"), /código que hace funcionar/],
    [page => page.replace("M72 224C94 286", "M72 224C94 250"), /"inicio" cambió.*dibujo/],
    [page => page.replace("@media(max-width:520px){", "@media(max-width:520px){.hours-row{font-size:12px!important}"), /"recogida" cambió/],
  ].map(async ([spoil, reason]) => {
    const { problems } = await check(spoil(asked), change);
    if (reason) assert.match(problems.join("\n"), reason); else assert.deepEqual(problems, []);
  }));
  assert.match((await check(html.replace("#123b43", "#123b44"), change)).problems.join("\n"), /no se nota ninguno/);
});
test("a request goes through git: applied, mapped, answered and undone", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cambio-git-")), folder = path.join(root, "paginas/web"), script = path.resolve(".github/scripts/apply-change.mjs");
  const run = (command, ...args) => { const done = spawnSync(command, args, { cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_OUTPUT: "" } }); assert.equal(done.status, 0, done.stderr); return done.stdout; };
  const save = text => { run("git", "add", "-A"); run("git", "-c", "user.name=a", "-c", "user.email=a@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", text); };
  const ask = data => { fs.writeFileSync(path.join(folder, "cambio.json"), JSON.stringify(data)); save("pedido"); run(process.execPath, script); save("bot"); return fs.readFileSync(path.join(folder, "cambio-resultado.md"), "utf8"); };
  const page = () => fs.readFileSync(path.join(folder, "index.html"), "utf8");
  fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(path.join(folder, "index.html"), html); run("git", "init", "-q"); save("inicio");
  assert.match(ask({ ...ORDERS[0], cambios: ORDERS[0].cambios.slice(1) }), /APLICADO[\s\S]*sigue en inicio/);
  // A correction keeps the same words, so it is compared with the page from before the whole request.
  assert.doesNotMatch(ask({ ...ORDERS[0], cambios: ORDERS[0].cambios.slice(0, 1) }), /sigue en/);
  assert.match(ask({ ...ORDERS[0], cambios: [] }), /CORREGIDO/);
  const first = page();
  assert.match(fs.readFileSync(path.join(folder, "mapa.md"), "utf8"), /S\/45: inicio/);
  ask(ORDERS[1]); assert.notEqual(page(), first);
  assert.match(ask({ pedido: "déjala como estaba", deshacer: true }), /vuelve a la versión/); assert.equal(page(), first);
  ask({ pedido: "más atrás todavía", deshacer: true }); assert.equal(page(), html);
  ask(ORDERS[3]); assert.match(ask({ pedido: "deja la limonada pero cierra a las 5", deshacer: true, cambios: ORDERS[1].cambios }), /Se conserva recogida/);
  assert.equal(page(), html.replaceAll("16:00", "17:00"));
  assert.match(run(process.execPath, script), /Nada pendiente/);
  const reports = path.join(root, "informes"), answer = path.join(folder, "cambio-resultado.md");
  fs.mkdirSync(reports); fs.writeFileSync(path.join(reports, "cambio-web.md"), "**El cambio está bien**");
  ask({ ...ORDERS[1], pedido: "otra vez a las 17:00" });
  note(reports, "https://example.com/1", path.join(root, "paginas"));
  assert.match(fs.readFileSync(answer, "utf8"), /## Revisión[\s\S]*está bien[\s\S]*## Historial/);
  const once = fs.readFileSync(answer, "utf8"); note(reports, "x", path.join(root, "paginas")); assert.equal(fs.readFileSync(answer, "utf8"), once);
  assert.match(run(process.execPath, script), /Nada pendiente/);
});
