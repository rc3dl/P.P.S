# P.P.S — Runbook habitual de agentes de IA

> **Snapshot vigente (15/12/2026):** último SHA integralmente auditado con éxito: `af34c31d7d9499e7cef31cc96492fd792e822c56` (#935). La auditoría terminó success en 11/11 jobs, complete_audit=true y candidate_eligible=true; App Quality registró 74/74 E2E y 24/24 unitarias; 65 baselines limpios y 3 REVIEW_REQUIRED. Candidate Validation y el simulador del gate pasaron. El planificador original generó task ID `245eacdf1da94064cb9b`, workflow D, 13/28 Skills, status ready, y el JSON SHA-256 `3e9940aeb6e38ae2baeeaa1aab1c5bccb47139c211d26c03a73ab9e5397d2054`. La revisión semántica Flow D sigue parcial/degradada y el candidato no fue desplegado. `package-lock.json` existe y la acción compartida usa `npm ci`. El catálogo tiene 28 Skills. Este snapshot no significa aprobación humana ni deployment.

> Este runbook pertenece al flujo normal de trabajo dentro del repositorio P.P.S. La documentación de exportación portable está separada e inactiva; no la cargues salvo orden expresa del propietario.

## 1. Bootstrap normal

1. Leer AGENTS.md.
2. Leer PPS_MASTER_IMPLEMENTATION_PROMPT.md como especificación técnica de la implementación de P.P.S.; sus ramas, SHA y restricciones fechadas son contexto histórico, no permisos actuales.
3. Resolver repositorio, rama, HEAD y estado de trabajo.
4. Consultar tests, manifests, workflows y evidencia que correspondan al SHA exacto.
5. Clasificar la tarea y preparar un plan de Skills.
6. Preservar cambios y evidencia válidos. No reiniciar el proyecto ni repetir pruebas sin necesidad.
7. Mantener fuera del alcance Supabase remoto, despliegues, GitHub Pages, secrets y producción salvo autorización específica.

## 2. Qué ejecuta la CI y qué hace la IA

GitHub Actions no invoca automáticamente al modelo ChatGPT. La CI instala/verifica Skills originales, ejecuta herramientas deterministas compatibles, compila, prueba y empaqueta evidencia. La IA lee las instrucciones originales seleccionadas, interpreta su relevancia y las aplica al trabajo.

No confundas:
- instalado/verificado;
- seleccionado por router;
- leído íntegramente;
- leído y aplicado materialmente;
- herramienta original ejecutada;
- prueba automatizada aprobada;
- inspección visual realizada;
- revisión humana aprobada.

Ningún estado implica automáticamente el siguiente.

## 3. Catálogo y routing de Skills

Fuentes autoritativas:
- .github/skills/manifest.json: IDs, fuentes upstream, pins, required_paths, modos y compatibilidad.
- .github/skills/task-routing.json: triggers, dominios, fallback y secuencias A–D.
- Archivos originales upstream: el campo name de SKILL.md es autoridad; conservar bytes y pins originales.

No codifiques el número de Skills: deriva el conjunto del manifiesto de la revisión exacta. En el manifiesto de main consultado el 15/12/2026 hay 28 Skills: 23 instruction-only, 4 executable-toolkit y 1 instruction-and-reference-data. El número y la distribución deben derivarse del manifiesto de cada SHA; no los codifiques en herramientas ni tests.

Genera el plan de la tarea mediante plan-task-skills.mjs y verifica semánticamente Skills seleccionadas, omitidas, dependencias, conflictos, recursos requeridos y compatibilidad. El job skills-probes genera además un plan Flow D ligado al branch/SHA y conserva JSON + SHA-256 en el artifact; ese plan es planificación, no ejecución ni aprobación. Lee SKILL.md y todos los recursos obligatorios antes de afirmar que una Skill se aplicó. Ejecuta herramientas originales solo si su modo, runtime, permisos y uso lo permiten.

## 4. Reporte de aplicación

Completa .github/skills/SKILL-APPLICATION-REPORT.template.md para la tarea/SHA. Registra hashes SHA-256 reales de los archivos leídos, comandos exactos y cómo modificaron el trabajo. Distingue read-and-applied, read-not-applicable, blocked y not-selected.

## 5. CI del repositorio fuente

El workflow principal es .github/workflows/skills-audit.yml. En el snapshot inspeccionado tiene 11 jobs: audit-scope, security-static, database-contracts, skills-integrity, app-build, app-quality, skills-probes, kge-core, graph-explorer, candidate-validation y finalize-review.

- audit-scope determina impacto y resuelve el plan lógico de recursos.
- security-static verifica contratos estáticos, seguridad, procedencia y pruebas negativas.
- database-contracts aplica contratos SQL a PostgreSQL efímero; no es Supabase remoto.
- skills-integrity instala/verifica Skills y conserva bundle con procedencia.
- app-build produce un dist inmutable ligado a la identidad del run.
- app-quality consume ese dist exacto y ejecuta pruebas E2E/cobertura visual.
- skills-probes consume el bundle verificado y el mismo dist probado, ejecuta probes y Flow D.
- kge-core ejecuta pruebas KGE y genera snapshot actual/comparación.
- graph-explorer valida y prueba el explorador local.
- candidate-validation valida candidato solo bajo las condiciones de suite full/main permitidas.
- finalize-review consolida jobs, attempts y artifacts aunque algunas tareas fallen o queden omitidas.

El alias lógico security-contracts se conserva en selector/catálogo histórico y se descompone en dos jobs físicos: security-static y database-contracts. El lint vive en audit-workflow-lint.yml; la publicación en deploy.yml. Los cuatro flujos A–D del router son recetas de composición, no workflows de Actions.

## 6. Evidencia y artifacts

Verifica repo, SHA, run ID/número, attempt, job productor, ID/nombre/digest y rol del artifact. Los jobs carried-forward mantienen el productor original y no cuentan como reejecución. Los jobs omitidos no son aprobados. Un hash demuestra integridad, no firma ni aprobación. Un paquete de revisión no es un candidato publicable sin comprobar elegibilidad y gates humanos.

## 7. Flow D y límites del executor

La receta D en task-routing.json es una secuencia de Skills. El ejecutor actual .github/scripts/skill-flow-d.mjs está acoplado al producto P.P.S: exige dist/index.html, importa mockSupabase, conoce rutas src/, pruebas Playwright y la URL PPS_PREVIEW_URL. No es un ejecutor portable listo para copiar. Al reutilizar el concepto en otro proyecto debe crearse un runner/adaptador que descubra superficies y pruebas del destino.

## 8. Auditoría visual y memoria

.github/quality/visual-surface-registry.json describe el producto P.P.S., sus rutas, roles, módulos, estados, fixtures y viewports; no es universal. Los baselines solo se reutilizan con fingerprints, productor, SHA, artefactos y evidencias exactas coincidentes. PASSED_CLEAN requiere una sola ejecución aprobada, cero retries, capturas completas de viewports requeridos y ausencia de findings abiertos.

## 9. Knowledge Graph Engine

KGE es una herramienta estática de descubrimiento, procedencia, consultas, diff e impacto. El core está separado del adapter pps. No ejecuta comandos descubiertos, no escribe en el repo ni muta Supabase/deploy. Para sus comandos y contratos consulta docs/knowledge-graph/.

## 10. Capacidad futura de exportación — INACTIVA

PPS_SYSTEM_REPLICATION_PROMPT.md y docs/system-replication/ no forman parte de este runbook normal. No los leas ni los añadas a planes de Skills o auditoría de P.P.S. Solo el propietario puede activarlos pidiendo expresamente exportar/replicar/instalar el sistema en otro repositorio. Entonces pregunta primero, una sola vez: «¿Qué quieres conseguir con la exportación de este sistema?». No actives esta capacidad ante solicitudes ordinarias de optimización, auditoría, reparación o documentación de P.P.S.

## 11. Reporte de cierre

Indica repositorio, rama, SHA inicial/final, archivos modificados, Skills seleccionadas/leídas/aplicadas, comandos y resultados, pruebas ejecutadas/no ejecutadas, jobs omitidos, artifacts verificados, bloqueos y conclusión limitada por evidencia real.

## 12. Estado de trabajo P.P.S — 16/12/2026 · auditoría #963

- Última auditoría full confirmada: run 49697713364 (#963), SHA 34c6986fedea4c996c21fbdd5778e051126d58db, main, conclusión success, 11/11 jobs success.
- App Quality: 78 E2E, 0 flaky, 0 skipped; cobertura visual 68/68 PASSED_CLEAN (32 visual + 36 state, ocho viewports de referencia y 320px stress).
- Candidate Validation: pps-pages-candidate-963, artifact 16954940346, digest sha256:0169d51da6fc5d8b2f65ab48f084394e2434551792137ddb9bd940e418711e09, verificado. No desplegado.
- Skills bundle #963: artifact 16953027328, digest sha256:cab27b5c9a43208b39a7bea607dfe71128d49902b8c079607f4d7073b990b3b8; pins sin actualización.
- Flow D sigue agent-review-required; CI verde no es aprobación humana. Falta segunda crítica Impeccable/Emil independiente, veredicto semántico y pruebas físicas.
- Design Taste: 27 raw findings (17 FAIL, 10 WARN), clasificados en .github/skills/SKILL-APPLICATION-REPORT.2026-12-16.md; cuatro siguen needs-human-review.
- Layout Shift: 14 cold-navigation cases, CLS máximo 0.031777, 0 review-required. No cubre todas las interacciones post-carga.
- Canvas: API p95 1.2/2.2/2.3ms y callback rAF p95 2.1/3.3/4.7ms en Chromium emulado; no es prueba física GPU/batería.
- Mock owner_list_staff_roles coincide con contrato SQL/fixtures; no hubo cambio de RPC, Supabase ni permisos.
- Memoria visual #963: 65 entradas y 261 capturas; el comparador no recuperó pares históricos. No llamar a esto before/after.
- Implementación de esta iteración: cohesión del artwork/categorías, jerarquía del 27, tokens/motion, transición estable por categoría y pruebas. No declara terminado el rediseño integral de todas las pantallas.
