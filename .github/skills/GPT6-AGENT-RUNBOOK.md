# Runbook de agentes — AI Engineering System

## 1. Inicio de una tarea

Sigue [AGENTS.md](../../AGENTS.md). Este runbook amplía instalación, evidencia y CI; no es lectura previa obligatoria.

`npm run task` da la respuesta corta. Para el plan completo, con hashes, dependencias y exclusiones, usa `node .github/scripts/plan-task-skills.mjs --task "..." --out artifacts/plan.json`.

## 2. Qué significa aplicar una Skill

Distingue estos estados:
- **not-selected:** no se seleccionó y no se afirma que se haya leído.
- **read-not-applicable:** se leyó íntegramente y no corresponde a la tarea.
- **read-and-applied:** se leyó y modificó materialmente una decisión o implementación.
- **blocked:** la lectura o ejecución no pudo completarse por una limitación.

Una instalación correcta no demuestra lectura. Un probe verde no demuestra aplicación semántica. Registra los SHA-256 reales de los archivos leídos en `.github/skills/SKILL-APPLICATION-REPORT.template.md`.

## 3. Biblioteca y routing

- `manifest.json` es la fuente autoritativa de Skills, fuentes upstream, commits fijados, recursos y modos.
- `task-routing.json` es la fuente autoritativa para triggers, dominios, dependencias y recetas.
- No codifiques el número de Skills: deriva el catálogo del manifiesto actual.
- Las recetas A–D son composiciones de Skills, no workflows de GitHub Actions.
- Un no-match debe quedar en revisión semántica; nunca selecciones todo el catálogo por defecto.

## 4. Instalación e integridad

22 Skills están guardadas en `.agents/skills` (lista en `agent-skills.json`) y no necesitan instalación. `npm run skills:check` las compara, sin red, con los hashes fijados. Para cambiar una versión: edita el pin en `manifest.json`, ejecuta `npm run skills:install` y después `npm run skills:sync`.

El resto se instala bajo demanda. El instalador descarga contenido de repositorios upstream en commits inmutables, valida rutas, evita symlinks y calcula hashes. Ejecuta únicamente en un directorio temporal dedicado, `$RUNNER_TEMP/pps-skills`; nunca apuntes a carpetas de usuario o al workspace.

Ejemplo en CI:

```bash
node .github/scripts/install-skills.mjs \
  .github/skills/manifest.json \
  "$RUNNER_TEMP/pps-skills" \
  artifacts/skills-audit/skills-install.json
node .github/scripts/verify-skills.mjs
```

Verifica que las fuentes y los recursos obligatorios coinciden con los pins. No conviertas un recurso ausente en una instalación aprobada.

## 5. Calidad y herramientas

- Ejecuta las pruebas que correspondan al cambio; no repitas auditorías completas limpias sin motivo.
- Ejecuta probes solo si están declarados en `static_probe_contracts` y los recursos están verificados.
- No copies pruebas de un producto a otro sin adaptar rutas, fixtures y contratos.
- Las conclusiones visuales requieren capturas/escenarios pertinentes; un test de DOM no sustituye una revisión perceptual.
- Los baselines solo pueden reutilizarse con fingerprints y procedencia coincidentes.

## 6. CI y evidencia

GitHub Actions ejecuta validaciones deterministas; no invoca automáticamente a ChatGPT. Distingue jobs ejecutados de filas carried-forward y jobs omitidos. Comprueba repo, SHA, run, attempt, job productor, artifact y digest. Un hash acredita integridad del contenido, no firma ni aprobación humana.

## 7. Knowledge Graph Engine

KGE usa el adaptador genérico por defecto. Es una herramienta estática y de solo lectura para descubrir archivos, módulos, workflows, Skills, dependencias, tests y evidencia. No ejecuta scripts descubiertos ni concede permisos.

```bash
npm run kge:build
npm run kge -- query --action unvalidated
npm run kge -- query --action unimplemented
npm run kge:viewer
```

Graph Explorer solo escucha en `127.0.0.1`; no lo expongas mediante proxy o interfaz pública.

## 8. Cierre

Registra repo, rama, SHA inicial/final, archivos modificados, Skills seleccionadas/leídas/aplicadas, comandos, pruebas ejecutadas/no ejecutadas, jobs omitidos, artifacts verificados, hallazgos, bloqueos y siguiente paso. No afirmes validaciones que no ejecutaste.
