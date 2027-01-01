import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const env = { ...process.env, RUNNER_TEMP: fs.mkdtempSync(path.join(os.tmpdir(), "entry-test-")) };
delete env.SKILLS_ROOT;
const node = (script, ...args) => spawnSync(process.execPath, [".github/scripts/" + script, ...args], { encoding: "utf8", env });
const brief = task => { const run = node("task-brief.mjs", task); assert.equal(run.status, 0, run.stderr); return run.stdout; };

test("committed Skills match their pinned hashes", () => {
  const run = node("sync-agent-skills.mjs", "--check");
  assert.equal(run.status, 0, run.stderr);
});
test("everyday Spanish requests reach a readable Skill without installing anything", () => {
  for (const [task, id] of [
    ["arregla el boton de guardar que no funciona en el celular", "webapp-testing"],
    ["arregla el boton de guardar que no funciona en el celular", "mobile-native"],
    ["haz la web mas bonita", "frontend-design"],
    ["crea una pagina de contacto", "frontend-design"],
    ["mejora la velocidad de la pagina", "vercel-react-best-practices"],
    ["mejora las animaciones del hero", "improve-animations"]
  ]) {
    const file = ".agents/skills/" + id + "/SKILL.md", out = brief(task);
    assert.ok(out.includes(file), task + " -> " + out);
    assert.ok(fs.existsSync(file));
  }
});
test("tasks outside the catalogue proceed without a Skill and stay short", () => {
  for (const task of ["revisa el codigo y dime que te parece", "hazme una API en python para guardar pedidos", "escribe el README"]) {
    const out = brief(task);
    assert.match(out, /trabaja sin Skill/);
    assert.ok(out.length < 600);
  }
});
test("security requests still ask the owner first", () => {
  for (const task of ["Audita las políticas RLS", "agrega login con google"]) assert.match(brief(task), /pide permiso al propietario/);
});
test("missing on-demand Skills are optional, not a security warning", () => {
  const out = brief("pulir producto");
  assert.match(out, /Opcionales, sin instalar.*impeccable/);
  assert.doesNotMatch(out, /Seguridad:/);
});
test("installing into a project preserves its files and is repeatable", () => {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), "entry-target-"));
  fs.writeFileSync(path.join(target, "AGENTS.md"), "# Mis reglas\n");
  fs.mkdirSync(path.join(target, ".agents/skills/animate"), { recursive: true });
  fs.writeFileSync(path.join(target, ".agents/skills/animate/SKILL.md"), "mía");
  assert.equal(node("install-into-project.mjs", target).status, 0);
  const once = fs.readFileSync(path.join(target, "AGENTS.md"), "utf8");
  assert.equal(node("install-into-project.mjs", target).status, 0);
  assert.equal(fs.readFileSync(path.join(target, "AGENTS.md"), "utf8"), once);
  assert.match(once, /^# Mis reglas\n/);
  assert.equal(fs.readFileSync(path.join(target, ".agents/skills/animate/SKILL.md"), "utf8"), "mía");
  assert.ok(fs.existsSync(path.join(target, ".agents/skills/mobile-native/SKILL.md")));
});
