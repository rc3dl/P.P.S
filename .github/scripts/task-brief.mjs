#!/usr/bin/env node
// Short, human-readable front door to plan-task-skills.mjs: `npm run task -- "what to do"`.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const task = process.argv.slice(2).join(" ").trim();
if (!task) { console.error('Uso: npm run task -- "qué hay que hacer"'); process.exit(2); }
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "task-brief-"));
try {
  const out = path.join(temp, "plan.json");
  const planner = path.join(path.dirname(fileURLToPath(import.meta.url)), "plan-task-skills.mjs");
  const run = spawnSync(process.execPath, [planner, "--task", task, "--out", out], { encoding: "utf8" });
  if (!fs.existsSync(out)) { process.stderr.write(run.stderr || "El planificador falló\n"); process.exit(2); }
  const plan = JSON.parse(fs.readFileSync(out, "utf8"));
  const order = new Map(plan.execution_steps.map((step, index) => [step.skill_id, index]));
  const skills = plan.skills.filter(s => s.status !== "NOT_APPLICABLE")
    .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
  const available = skills.filter(s => !s.missing_resources.length), missing = skills.filter(s => s.missing_resources.length);
  const show = file => { const rel = path.relative(process.cwd(), file); return rel.startsWith("..") ? file : rel; };
  const lines = ["Tarea: " + task];
  if (plan.workflows.length) lines.push("Receta: " + plan.workflows.map(w => w.id + " " + w.name).join(" + ") + " (sigue el orden)");
  if (available.length) lines.push("Lee antes de empezar:", ...available.map(s => "- " + show(s.path)));
  if (missing.length) lines.push("Opcionales, sin instalar (npm run skills:install): " + missing.map(s => s.id).join(", "));
  if (!skills.length) lines.push("Ninguna Skill coincide. Mira .agents/INDEX.md; si ninguna ayuda, trabaja sin Skill.");
  // The planner also blocks when resources are missing, so look for the security case on its own.
  if (plan.status === "blocked" && !missing.length) lines.push("Seguridad: no hay Skill aprobada para esto. Analiza y propone; pide permiso al propietario antes de cambiar accesos o políticas que no haya pedido cambiar.");
  lines.push("Al terminar: ejecuta las pruebas de lo que cambiaste y di qué comprobaste y qué no.");
  console.log(lines.join("\n"));
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
