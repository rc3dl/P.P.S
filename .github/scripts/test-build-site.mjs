import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSite, render } from "./build-site.mjs";

test("the small template language fills, repeats, chooses and reports what is missing", () => {
  const missing = new Set();
  assert.equal(render("{{a}} {{{a}}}", { a: "<b>" }), "&lt;b&gt; <b>");
  assert.equal(render("{{#each l}}{{numero}}{{n}}{{z}}{{#if f}}!{{else}}?{{/if}} {{/each}}", { z: "z", l: [{ n: "a", f: 1 }, { n: "b" }] }), "1az! 2bz? ");
  assert.equal(render("{{#each l}}{{#each this}}{{this}}{{/each}};{{/each}}", { l: [[1, 2], [3]] }), "12;3;");
  assert.equal(render("{{#each l}}x{{/each}}ok", { l: [] }), "ok");
  assert.equal(render("{{> p}}", { a: 1 }, { p: "[{{a}}]" }), "[1]");
  assert.equal(render("{{json a}}", { a: "</script>" }), '"\\u003c/script>"');
  render("{{nada}}", {}, {}, missing); assert.deepEqual([...missing], ["nada"]);
  assert.throws(() => render("{{#if a}}x", { a: 1 }), /falta/);
  assert.throws(() => render("{{> p}}", {}, { p: "{{> p}}" }), /sí misma/);
});

test("a site is built whole, marks the menu and names broken links", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "sitio-")), put = (name, text) => { const file = path.join(folder, "fuente", name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  const long = n => Array.from({ length: 130 }, (_, i) => n + i).join(" "), about = "descripcion: " + "texto que explica la página ".repeat(3);
  try {
    put("datos.json", JSON.stringify({ rutas: [{ slug: "uno", nombre: "Uno" }, { slug: "dos", nombre: "Dos" }] }));
    put("marco.html", '<title>{{titulo}}</title><meta name="description" content="{{descripcion}}"><nav><a href="index.html">Inicio</a><a href="rutas.html">Rutas</a></nav><main>{{{contenido}}}</main>');
    put("index.html", `<!-- titulo: Inicio | ${about} --><h1>Inicio</h1><p>${long("i")}</p>`);
    put("rutas.html", `<!-- titulo: Rutas | ${about} --><h1>Rutas</h1>{{#each rutas}}<a href="ruta-{{slug}}.html">{{nombre}}</a>{{/each}}<p>${long("r")}</p>`);
    put("cada-rutas.html", `<!-- titulo: {{nombre}} | ${about} | archivo: ruta-{{slug}}.html | seccion: rutas.html --><h1>{{nombre}}</h1>{{#if siguiente}}<a href="ruta-{{siguiente.slug}}.html">Sigue</a>{{/if}}<p>${long("d")}</p>`);
    let result = buildSite(folder);
    assert.deepEqual(result.problems, []);
    assert.deepEqual(Object.keys(result.pages).sort(), ["index.html", "ruta-dos.html", "ruta-uno.html", "rutas.html"]);
    assert.match(result.pages["ruta-uno.html"], /<a aria-current="page" href="rutas\.html"/);
    put("datos.json", JSON.stringify({ rutas: [{ slug: "uno", nombre: "Uno" }] }));
    put("index.html", `<!-- titulo: Inicio | ${about} --><h1>Inicio</h1><a href="precios.html">x</a><a href="rutas.html#mapa">x</a><img src="no.jpg"><p>${long("i")}</p>`);
    result = buildSite(folder);
    const text = result.problems.join("\n");
    for (const part of [/precios\.html, que no existe/, /#mapa y ese sitio no existe/, /no\.jpg/, /sin alt/]) assert.match(text, part);
    assert.equal(fs.existsSync(path.join(folder, "ruta-dos.html")), false, "a page that is no longer in the data disappears");
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});

test("a photo from a place sheet is found by its short name", async () => {
  const { findPhoto } = await import("./photos.mjs"), folder = fs.mkdtempSync(path.join(os.tmpdir(), "lamina-")), link = "https://commons.wikimedia.org/wiki/File:Laguna_69.jpg";
  fs.writeFileSync(path.join(folder, "laminas.json"), JSON.stringify({ L10: link }));
  assert.equal(findPhoto("L10", folder), link);
  assert.throws(() => findPhoto("L11", folder), /no está/);
  fs.rmSync(folder, { recursive: true });
});

test("working notes for the owner never reach the customer", async () => {
  const { checkSite } = await import("./build-site.mjs");
  const page = text => `<title>Ruta</title><main><h1>Ruta</h1><p>${text}</p></main>`;
  const notes = text => checkSite(os.tmpdir(), { "index.html": page(text) }).problems.filter(line => /informe|seguidos/.test(line)).length;
  assert.equal(notes("La información recibida no especifica si es por persona."), 1);
  assert.equal(checkSite(os.tmpdir(), { "index.html": page("a") + `<script type="module" src="x.js"></script><svg preserveAspectRatio="none"><path/><circle/></svg>` }).problems.filter(line => /doble clic|estira/.test(line)).length, 2);
  assert.equal(notes("Está a 3.052 m s. n. m.."), 1);
  assert.equal(notes("Cuatro días con guía. El precio no incluye la entrada al parque... ni el saco."), 0);
});
