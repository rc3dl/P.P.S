import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { classifyLicense, holderOf, nearestLicense, parseFileUrl, parseRequest, pending, publicUrl } from "./investigate.mjs";
import { creditProblems, parseCredits } from "./check-credits.mjs";
import { findPhoto, parseSearch, parseUse, thumbOf } from "./photos.mjs";

const licenses = "paginas/licencias", library = "chatgpt-gratis/componentes";
const text = name => fs.readFileSync(path.join(licenses, name + ".txt"), "utf8");

test("bundled licence texts are recognised as themselves", () => {
  for (const id of ["MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0"]) assert.deepEqual(classifyLicense(text(id)), { id });
});

test("restricted, modified and unknown licences are refused", () => {
  assert.ok(classifyLicense("MIT + Commons Clause\n" + text("MIT")).reason);
  assert.ok(classifyLicense(text("MIT") + "\nExtra terms. ".repeat(80)).reason);
  assert.ok(classifyLicense("GNU General Public License v3").reason);
  assert.ok(classifyLicense("All rights reserved.").reason);
});

test("the copyright holder is kept and the Apache template is not mistaken for one", () => {
  assert.equal(holderOf("MIT License\n\nCopyright (c) 2023 Ana Ruiz\n", "x"), "Copyright (c) 2023 Ana Ruiz");
  assert.equal(holderOf(text("Apache-2.0"), "argyleink"), "Autor: argyleink en GitHub");
});

test("the licence closest to the file wins", () => {
  const paths = ["LICENSE", "pro/LICENSE.md", "pro/a/b.css", "free/c.css"];
  assert.deepEqual(nearestLicense(paths, "pro/a/b.css"), ["pro/LICENSE.md"]);
  assert.deepEqual(nearestLicense(paths, "free/c.css"), ["LICENSE"]);
  assert.deepEqual(nearestLicense(["a.css"], "a.css"), []);
});

test("links that leave the repository or the public web are refused", () => {
  assert.equal(parseFileUrl("https://github.com/a/b/blob/main/x/y.css#L2-L9").to, 9);
  for (const bad of ["https://github.com/a/b/blob/main/../../x.css", "https://github.com/a/b/blob/main/%2e%2e/x.css", "https://evil.com/a/b/blob/main/x.css"]) assert.equal(parseFileUrl(bad), null);
  assert.ok(publicUrl("https://example.com/a"));
  for (const bad of ["http://example.com", "https://localhost", "https://127.0.0.1", "file:///etc/passwd", "https://u:p@example.com"]) assert.equal(publicUrl(bad), null);
});

test("requests are validated and answered once", () => {
  assert.ok(parseRequest("{").error);
  assert.ok(parseRequest('{"ejecutar":["x"]}').error);
  assert.ok(parseRequest('{"mirar":["a","b","c","d"]}').error);
  assert.deepEqual(parseRequest('{"buscar":["tabs"]}').data.traer, []);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "investigacion-"));
  fs.mkdirSync(path.join(root, "demo"));
  fs.writeFileSync(path.join(root, "demo", "pedido.json"), '{"buscar":["tabs"]}');
  const [job] = pending(root);
  fs.writeFileSync(job.answer, `Respuesta al pedido ${job.id}.`);
  assert.equal(pending(root).length, 0);
  fs.rmSync(root, { recursive: true });
});

test("library components are small, standalone, indexed and credited", () => {
  const index = fs.readFileSync(path.join(library, "INDICE.md"), "utf8");
  for (const name of fs.readdirSync(library).filter(item => item.endsWith(".html"))) {
    const code = fs.readFileSync(path.join(library, name), "utf8");
    assert.ok(Buffer.byteLength(code) < 4000, name + " is too long");
    assert.ok(index.includes(`(${name})`), name + " is missing from INDICE.md");
    assert.doesNotMatch(code, /<script[^>]+src=|<link|@import|transition:\s*all/, name);
    const [credit] = parseCredits(code);
    if (!credit) { assert.match(code, /^<!-- Componente propio/, name); continue; }
    assert.ok(credit.holder && credit.changes.startsWith("Cambios: "), name);
    assert.ok(fs.existsSync(path.join(licenses, credit.license + ".txt")), name);
  }
  assert.ok(fs.statSync("chatgpt-gratis/COMPONENTES.md").size < 5120);
});

test("a page must repeat its credits in CREDITOS.md", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "creditos-")), page = path.join(root, "demo", "index.html");
  fs.mkdirSync(path.dirname(page)); fs.mkdirSync(path.join(root, "licencias"));
  fs.writeFileSync(path.join(root, "licencias", "MIT.txt"), "x");
  const line = "Basado en: https://github.com/a/b/blob/1/c.css | Copyright Ana | MIT | Cambios: colores";
  fs.writeFileSync(page, `<!-- ${line} -->`);
  assert.equal(creditProblems(page).length, 1);
  fs.writeFileSync(path.join(root, "demo", "CREDITOS.md"), "- " + line);
  assert.deepEqual(creditProblems(page), []);
  fs.writeFileSync(page, `<!-- ${line.replace("colores", "[QUÉ CAMBIASTE]")} -->`);
  assert.match(creditProblems(page)[0], /incompleto/);
  fs.rmSync(root, { recursive: true });
});

test("published pages keep their credits", () => {
  for (const name of fs.readdirSync("paginas", { recursive: true }).filter(item => item.endsWith(".html"))) assert.deepEqual(creditProblems(path.join("paginas", name)), []);
});

test("photo orders are parsed strictly", () => {
  assert.deepEqual(parseSearch("sourdough bread | horizontal"), { query: "sourdough bread", shape: "wide" });
  assert.throws(() => parseSearch("pan | redonda"));
  assert.equal(parseUse("IMG 1.jpg | portada | 16:9 | arriba").ratio, 16 / 9);
  assert.deepEqual(parseUse("a.jpg | x | 1:1 | centro | trama #112233 #ffeedd").look, { kind: "trama", ink: "#112233", paper: "#ffeedd" });
  assert.equal(parseUse("a.jpg | x | 1:1 | centro | https://unsplash.com/photos/pan-abc?utm=1").origin.url, "https://unsplash.com/photos/pan-abc");
  assert.equal(thumbOf({ url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Pan_1.jpg" }), "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Pan_1.jpg/500px-Pan_1.jpg");
  assert.ok(parseUse("https://commons.wikimedia.org/wiki/File:Pan.jpg | x").stock);
  for (const bad of ["a.jpg", "a.jpg | ../x", "a.jpg | x | 0:1", "../a.jpg | x", "a.jpg | x | 1:1 | lejos", "a.jpg | x | 1:1 | centro | sepia #000000 #ffffff", "a.jpg | x | 1:1 | centro | https://pinterest.com/pin/123456"]) assert.throws(() => parseUse(bad), bad);
});

test("photos need a recorded origin, and CC BY a visible credit", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fotos-")), page = path.join(root, "index.html");
  fs.mkdirSync(path.join(root, "fotos"));
  fs.writeFileSync(page, '<img src="fotos/pan.webp" srcset="fotos/pan-800.webp 800w, fotos/pan.webp 1600w">');
  assert.equal(creditProblems(page).length, 1);
  fs.writeFileSync(path.join(root, "fotos", "CREDITOS.md"), '- pan.webp | Foto "Pan" de Ana | CC BY 2.0 | https://example.com/p?a=1&b=2 | Cambios: recortada');
  assert.match(creditProblems(page)[0], /crédito visible/);
  fs.appendFileSync(page, '<a href="https://example.com/p?a=1&amp;b=2">Ana</a>');
  assert.deepEqual(creditProblems(page), []);
  fs.rmSync(root, { recursive: true });
});

test("bundled libraries are intact, licensed, guarded and explained", () => {
  const folder = "paginas/librerias", hashes = JSON.parse(fs.readFileSync(path.join(folder, "huellas.json"), "utf8")), notes = fs.readFileSync(path.join(folder, "LICENCIAS.md"), "utf8");
  const guide = fs.readFileSync("chatgpt-gratis/LIBRERIAS.md", "utf8");
  for (const name of fs.readdirSync(folder).filter(item => /\.(js|css)$/.test(item))) assert.equal(createHash("sha256").update(fs.readFileSync(path.join(folder, name))).digest("hex"), hashes[name], name);
  for (const name of Object.keys(hashes).filter(item => item.endsWith(".js"))) {
    assert.ok(notes.includes(`## ${name}:`), name);
  }
  for (const example of fs.readdirSync("chatgpt-gratis/librerias")) {
    const code = fs.readFileSync(path.join("chatgpt-gratis/librerias", example), "utf8");
    assert.ok(guide.includes(`(librerias/${example})`), example);
    assert.ok(code.length < (example === "arrastrar.html" ? 7500 : 4500) && code.includes("SÍ:") && code.includes("NO:"), example);
    assert.match(code, /if\(!?window\.\w+/, example + " must survive without its library");
    for (const [, src] of code.matchAll(/(?:src|href)="(\.\.\/librerias\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join("paginas/x", src)), src);
  }
});

test("a photo can be chosen by its number in the sheet", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-")), id = "9be0a57f-e6e1-4beb-b957-f31f89435be1";
  fs.writeFileSync(path.join(root, "laminas.json"), JSON.stringify({ A2: id, A3: "../x" }));
  assert.equal(parseUse("A2 | portada | 16:9 | centro").stock, true);
  assert.equal(findPhoto("A2", root), id);
  assert.equal(findPhoto("mi.jpg", root), "mi.jpg");
  for (const bad of ["A3", "B1"]) assert.throws(() => findPhoto(bad, root));
  fs.rmSync(root, { recursive: true });
});
