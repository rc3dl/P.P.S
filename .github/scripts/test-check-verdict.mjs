import test from "node:test";
import assert from "node:assert/strict";
import { judge, requests } from "./check-verdict.mjs";

const ficha = "# X\n\n## Lo pedido\n" + [1, 2, 3, 4, 5].map(n => `- P${n} · pedido número ${n}`).join("\n") + "\n\n## Otra\n- P9 · no cuenta\n";
const row = (id, answer, seen = `la pieza ${id} ocupa el centro y se distingue del fondo claro`) => `- ${id} · ${answer} · dibujos B2 · ${seen}`;
const proof = id => id === "D2" ? ["sí", "foto 0.45, dibujo 0.47: la caja es igual de estrecha"] : ["sí"];
const verdict = (change = {}, judgeLine = "chat nuevo") => [`Juez: ${judgeLine}`, "Objeto a ciegas: reloj de pared con péndulo",
  ...["P1", "P2", "P3", "P4", "P5", "D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8"].map(id => row(id, ...(change[id] ?? proof(id)))),
  ...["Propia", "Clara", "Coherente", "Cuidada", "Honesta", "Profesional"].map(id => row(id, ...(change[id] ?? (id === "Profesional" ? ["4", "la guía por animal responde mejor que la lista de https://example.com"] : ["4"]))))].join("\n");
const run = (change, more = {}) => judge({ ficha, verdict: verdict(change), ...more });

test("only the requests section counts and a full, proven verdict passes", () => {
  assert.equal(requests(ficha).length, 5);
  const result = run({}, { finished: true });
  assert.deepEqual(result.fails, []); assert.equal(result.passed, true);
});
test("an honest no is not a failure, but the page is not approved", () => {
  const low = Object.fromEntries(["Propia", "Clara", "Coherente", "Honesta", "Profesional"].map(id => [id, ["3"]]));
  const result = run({ ...low, Cuidada: ["2"], P2: ["no"], D2: ["no"] });
  assert.deepEqual(result.fails, []); assert.equal(result.passed, false);
  assert.match(result.reasons.join(), /P2.*D2/);
});
test("something only the owner can give is listed, but does not block the page", () => {
  const result = run({ P2: ["dato", "el botón está listo y muestra [TU WHATSAPP] en grande"] }, { finished: true });
  assert.deepEqual(result.fails, []); assert.equal(result.passed, true); assert.match(result.summary, /dé un dato: P2/);
  assert.match(run({ P2: ["dato", "falta el número"] }).fails.join(), /entre corchetes/);
  assert.match(run({ D2: ["dato", "falta la foto [FOTO]"] }).fails.join(), /D2: responde sí o no/);
});
test("inflated answers are refused", () => {
  assert.match(run({ D2: ["sí", "la foto no permite medir, pero la silueta es la de un reloj"] }).fails.join(), /D2.*duda/);
  assert.match(run({ D2: ["sí", "la caja es estrecha como la de la fotografía de referencia"] }).fails.join(), /D2.*dos medidas/);
  assert.match(run({ D2: ["sí", "foto 0.45, dibujo 0.87: la caja parece la misma"] }).fails.join(), /más de un 10/);
  assert.match(run({ D3: ["sí", "se ve bien"] }).fails.join(), /D3.*no es una prueba/);
  assert.match(run({ D3: ["sí", "igual texto para dos pruebas del mismo dibujo"], D4: ["sí", "igual texto para dos pruebas del mismo dibujo"] }).fails.join(), /misma prueba/);
  assert.match(run({ P1: ["no"] }).fails.join(), /ninguna nota puede pasar de 3/);
  assert.match(run({ Profesional: ["4", "la portada tiene mucho nivel y acabados de estudio"] }).fails.join(), /pon su enlace/);
  assert.match(run({ D1: ["no"] }).fails.join(), /Cuidada no puede pasar de 2/);
});
test("a page cannot be called finished early or judged by its own maker", () => {
  assert.match(judge({ ficha, verdict: verdict({}, "mismo chat"), finished: true }).fails.join(), /juez en un chat nuevo/);
  assert.match(judge({ ficha: "# X", verdict: verdict() }).fails.join(), /Lo pedido/);
  assert.match(judge({ ficha: ficha.replace("pedido número 5", "pedido número 5\n- P6 · luz de ventana"), verdict: verdict() }).fails.join(), /P6 \(luz de ventana\)/);
});
