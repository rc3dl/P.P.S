# P.P.S — Runbook habitual de agentes de IA

> **Snapshot vigente (15/12/2026):** último SHA integralmente auditado con éxito: `adccecbe80a55c70717f7b94348d9ecdca6c4d33` (#933). El intento #934 en SHA `35870012552bd48133c2b1f328e3e72488f4b021` no fue completo: 74 E2E pasaron y 2 pruebas nuevas de invitado fallaron por un fixture sin `status=open`; unitarias 24/24, Skills Probes y task planner pasaron; Candidate Validation se omitió. El planificador original generó task ID `c32111886559c02866b6`, workflow D, 13/28 Skills, status ready, y el JSON SHA-256 `b89d82685fa5200affa89c82c40a3e2b0e06129872b3a148f39337e7606e2e1c`. El job `skills-probes` conserva el plan JSON y su checksum en el artifact. La revisión semántica Flow D sigue parcial/degradada. `package-lock.json` existe y la acción compartida usa `npm ci`. El catálogo tiene 28 Skills. Este snapshot no significa aprobación humana ni deployment.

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