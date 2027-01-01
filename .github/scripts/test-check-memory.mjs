import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { checkFile, checkIndex, checkMemory, pageText, parseMemory } from "./check-memory.mjs";

const today = "2027-02-10";
const file = (sections, more = {}) => checkFile({ name: "reloj", today, isPublic: true, text: "# reloj\n\n" + Object.entries(sections).map(([s, lines]) => `## ${s}\n` + lines.map(l => "- " + l).join("\n")).join("\n\n"), ...more });
const old = (...lines) => [{ commit: "abcdef1234", text: "## Ahora\n" + lines.map(l => "- " + l).join("\n") }];

test("the example in the guide is itself a valid memory", () => {
  const guide = fs.readFileSync("chatgpt-gratis/RECORDAR.md", "utf8"), [example, index] = [...guide.matchAll(/```\n([\s\S]*?)```/g)].map(m => m[1]);
  assert.deepEqual(checkFile({ name: "el-minutero", text: example, today, isPublic: true }), { fails: [], notes: [] });
  assert.deepEqual(checkIndex({ text: index, files: ["persona", "el-minutero"], isPublic: true }), { fails: [], notes: [] });
  assert.ok(guide.length < 6656);
});
test("values keep colons and separators", () => {
  const [e] = parseMemory("## Ahora\n- horario: 9:00 a 17:00 · sábado no · 2027-01-01 · persona").entries;
  assert.deepEqual([e.key, e.value, e.when, e.source], ["horario", "9:00 a 17:00 · sábado no", "2027-01-01", "persona"]);
});
test("a fact dropped while rewriting is reported with the version that still has it", () => {
  const history = old("horario: 10 a 18 · 2027-01-01 · persona", "zona: Cusco · 2027-01-01 · persona");
  assert.match(file({ Ahora: ["zona: Cusco · 2027-01-01 · persona"] }, { history }).fails.join(), /se perdió "horario".*abcdef1/);
  assert.deepEqual(file({ Ahora: ["zona: Cusco · 2027-01-01 · persona"], Olvidado: ["horario · 2027-02-01"] }, { history }).fails, []);
});
test("a new value replaces the old one, which stays in Antes", () => {
  const history = old("horario: 10 a 18 · 2027-01-01 · persona"), now = "horario: 9 a 17 · 2027-02-01 · persona";
  assert.match(file({ Ahora: [now] }, { history }).fails.join(), /valor anterior no está en Antes/);
  assert.deepEqual(file({ Ahora: [now], Antes: ["horario: 10 a 18 · hasta 2027-02-01 · cambió"] }, { history }).fails, []);
  assert.match(file({ Ahora: [now, "horario: 10 a 18 · 2027-01-01 · persona"] }).fails.join(), /dos veces/);
});
test("a guess or a website never overrides the person", () => {
  const history = old("zona: Cusco · 2027-01-01 · persona");
  assert.match(file({ Ahora: ["zona: Lima · 2027-02-01 · https://a.b"], Antes: ["zona: Cusco · hasta 2027-02-01 · x"] }, { history }).fails.join(), /lo había dicho la persona/);
});
test("dates turn into reminders", () => {
  const { fails, notes } = file({ Temporal: ["feria: cerrado · 2027-01-01 a 2027-01-02 · persona", "hoy: cerrado · 2027-02-09 a 2027-02-11 · persona", "precio: S/ 90 · 2027-02-01 a siempre · persona", "julio: cerrado · 2027-07-28 a 2027-07-29 · persona"], Pendiente: ["fotos: pedirlas · para 2027-02-05 · persona", "logo: luego · sin fecha · persona"] });
  assert.deepEqual(fails, []); assert.equal(notes.length, 4);
  for (const re of [/"feria" caducó/, /Hoy rige "hoy"/, /"precio" ya empezó/, /"fotos": tocaba/]) assert.match(notes.join("\n"), re);
});
test("private data is stopped without repeating it", () => {
  const entry = line => file({ Ahora: [line + " · 2027-01-01 · persona"] }).fails.join();
  for (const line of ["telefono: 984 111 222", "correo: ana@ejemplo.com", "direccion: calle Luna 123", "contraseña: hola", "dni-dueño: DNI 12345678", "pago: 4111 1111 1111 1111"]) { assert.notEqual(entry(line), "", line); assert.ok(!entry(line).includes(line.split(": ")[1]), line); }
  for (const line of ["telefono: falta", "precio: S/ 1,200", "horario: 10:00 a 18:00", "abierto: desde 2027-01-01 hasta 2027-03-01"]) assert.equal(entry(line), "", line);
  assert.deepEqual(file({ Ahora: ["telefono: 984 111 222 · 2027-01-01 · persona, público"] }).fails, []);
  assert.deepEqual(file({ Ahora: ["telefono: 984 111 222 · 2027-01-01 · persona"] }, { isPublic: false }).fails, []);
  assert.notDeepEqual(file({ Ahora: ["contraseña: hola · 2027-01-01 · persona"] }, { isPublic: false }).fails, []);
  assert.match(checkIndex({ text: "Privacidad: privada", files: [], isPublic: true }).fails.join(), /PÚBLICO/);
});
test("a page that still shows the old value is pointed out, an updated one is not", () => {
  const memory = { Ahora: ["limpieza: desde S/ 90 · 2027-02-09 · persona", "cristal: S/ 80 · 2027-01-01 · persona"], Antes: ["limpieza: desde S/ 80 · hasta 2027-02-09 · subió"] };
  const notes = page => file(memory, { page }).notes.join();
  assert.match(notes("<style>a{width:90px}</style><p>Limpieza desde <b>S/ 80</b></p>"), /puede mostrar el "limpieza" viejo.*S\/ 80/);
  assert.equal(notes("<p>Limpieza desde S/ 90. Cristal S/ 80.</p>"), "");
  assert.match(notes("<p>Limpieza</p>"), /no encuentro el valor nuevo/);
  assert.match(pageText('<a class="b" href="https://wa.me/51984111222">Escribe</a>'), /51984111222/);
});
test("history is read from git, so a later commit cannot hide a loss", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "memoria-"));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { cwd: root, stdio: "ignore" });
  const save = (name, text) => { fs.mkdirSync(path.join(root, "memoria"), { recursive: true }); fs.writeFileSync(path.join(root, "memoria", name), text); git("add", "-A"); git("commit", "-qm", "x"); };
  git("init", "-q");
  assert.deepEqual(checkMemory({ root, today }).fails, []);
  save("INDICE.md", "# Memoria\nPrivacidad: pública\n- [pan](pan.md): x\n");
  save("pan.md", "## Ahora\n- zona: Lima · 2027-01-01 · persona\n- horno: leña · 2027-01-01 · persona\n");
  assert.deepEqual(checkMemory({ root, today }), { fails: [], notes: [] });
  save("pan.md", "## Ahora\n- zona: Lima · 2027-01-01 · persona\n");
  save("pan.md", "## Ahora\n- zona: Lima · 2027-01-01 · persona\n- masa: madre · 2027-01-02 · persona\n");
  assert.match(checkMemory({ root, today }).fails.join(), /se perdió "horno"/);
  git("rm", "-q", "memoria/pan.md"); git("commit", "-qm", "x");
  assert.match(checkMemory({ root, today }).fails.join(), /Se borró memoria\/pan\.md/);
  fs.rmSync(root, { recursive: true });
});
test("the starting instructions fit in ChatGPT's free settings box", () => assert.ok(fs.readFileSync("chatgpt-gratis/ARRANQUE.txt", "utf8").length <= 1500));
