#!/usr/bin/env node
// Copies the committed Skills into another project: `npm run system:install -- ../my-project`.
// Only adds: existing Skills with the same name are kept, and AGENTS.md only gains a marked block.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const target = process.argv[2] && path.resolve(process.argv[2]);
if (!target || !fs.existsSync(target) || !fs.statSync(target).isDirectory()) { console.error("Uso: npm run system:install -- <carpeta del proyecto>"); process.exit(2); }
if (fs.realpathSync(target) === fs.realpathSync(source)) { console.error("El destino es este mismo repositorio."); process.exit(2); }

const START = "<!-- ai-engineering-system:start -->", END = "<!-- ai-engineering-system:end -->";
const agentsFile = path.join(target, "AGENTS.md");
const current = fs.existsSync(agentsFile) ? fs.readFileSync(agentsFile, "utf8") : "";
const start = current.indexOf(START), end = current.indexOf(END);
if ((start < 0) !== (end < 0) || end < start) { console.error("AGENTS.md tiene el bloque del sistema incompleto; corrígelo antes de instalar."); process.exit(1); }

const kept = [], added = [];
for (const id of fs.readdirSync(path.join(source, ".agents/skills"))) {
  const to = path.join(target, ".agents/skills", id);
  if (fs.existsSync(to)) { kept.push(id); continue; }
  fs.cpSync(path.join(source, ".agents/skills", id), to, { recursive: true });
  added.push(id);
}
for (const item of ["INDEX.md", "THIRD_PARTY.md", "licenses"]) {
  const to = path.join(target, ".agents", item);
  if (!fs.existsSync(to)) fs.cpSync(path.join(source, ".agents", item), to, { recursive: true });
}
const block = [START, "## Skills", "",
  "Hay Skills de interfaz, móvil, animación, React y pruebas en `.agents/skills` (lista en `.agents/INDEX.md`).",
  "Lee solo las que ayuden a la tarea; si ninguna encaja, trabaja sin Skill.",
  "Al terminar, ejecuta las pruebas de lo que cambiaste y di qué comprobaste y qué no.", END].join("\n");
const next = start >= 0 ? current.slice(0, start) + block + current.slice(end + END.length)
  : (current ? current.trimEnd() + "\n\n" : "") + block + "\n";
fs.writeFileSync(agentsFile, next);
console.log("Skills añadidas: " + added.length + (kept.length ? "; conservadas las que ya existían: " + kept.join(", ") : "") + "\nAGENTS.md actualizado en " + target);
