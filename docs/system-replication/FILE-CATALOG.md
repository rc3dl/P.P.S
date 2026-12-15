# Catálogo de archivos y responsabilidades

Este catálogo describe el árbol de origen inspeccionado en SOURCE-SNAPSHOT.md. Los nombres pueden cambiar; vuelve a listar el árbol antes de una extracción nueva.

## Raíz

| Ruta | Responsabilidad | Portabilidad |
|---|---|---|
| AGENTS.md | Entrada universal y gobierno de agentes | Adaptar |
| CLAUDE.md | Entrada específica para Claude | Adaptar |
| .github/copilot-instructions.md | Instrucciones para GitHub Copilot | Adaptar |
| .github/skills/GPT6-AGENT-RUNBOOK.md | Runbook operativo de agente, Skills y evidencia | Adaptar |
| .github/skills/SKILL-APPLICATION-REPORT.template.md | Plantilla de trazabilidad de aplicación de Skills | Adaptar |
| .github/skills/manifest.json | Registro de fuentes upstream, pins, recursos requeridos y modos de Skills | Reusar esquema; regenerar entradas |
| .github/skills/task-routing.json | Router contextual y cuatro recetas A–D | Reusar estructura; rediseñar para el destino |
| PPS_MASTER_IMPLEMENTATION_PROMPT.md | Especificación extensa de la implementación interna de P.P.S. | Fuente de patrones; no copiar como prompt de destino |
| PPS_SYSTEM_REPLICATION_PROMPT.md | Guía maestra portable de extracción y reconstrucción | Transferir y adaptar |
| README.md | Presentación del producto escolar P.P.S. | No sustituir README del destino |
| package.json / package-lock.json | Dependencias y comandos del producto P.P.S. | No copiar; incorporar solo comandos KGE necesarios |
| .env.example | Nombres de variables de configuración del producto | Revisar y crear plantilla nueva; nunca copiar valores secretos |
| vite.config.js / playwright.config.js / index.html | Toolchain y entrypoint de la aplicación | No portable salvo que destino use el mismo stack |

## .github/actions/

- setup-node-deps/action.yml: composite action para runtime/dependencias Node usados por los jobs.
- setup-playwright-browser/action.yml: preparación/instalación/verificación del navegador para pruebas.
- upload-job-evidence/action.yml: empaquetado y publicación de evidencia de job.

Son útiles cuando el destino usa GitHub Actions. Comprueba inputs, permisos, toolchain y rutas antes de reutilizarlas.

## .github/workflows/

- skills-audit.yml: pipeline principal modular; incluye selección de alcance, seguridad estática, contratos de base de datos, integridad de Skills, build, calidad de aplicación, probes, KGE, Graph Explorer, validación de candidato y finalización de revisión.
- audit-workflow-lint.yml: workflow separado para actionlint sobre YAML de workflows/acciones.
- deploy.yml: despliegue de Pages del producto P.P.S.; contiene contratos y gates propios de ese sitio. No forma parte del paquete base de réplica.

Los workflows no son prompts ni invocan automáticamente un modelo. Comprueba permisos, triggers, servicios y efectos externos.

## .github/ci/ y .github/quality/

- resource-catalog.json: catálogo de unidades lógicas, recursos, dependencias, versiones, productores/consumidores y alias. Sus datos de medición están ligados a runs históricos.
- visual-surface-registry.json: schema/registro de rutas, roles, módulos, estados, fixtures y viewports de P.P.S. Debe reconstruirse para cualquier otro producto.
- SKILL-COLLABORATION-REVIEW-835.md: revisión histórica de colaboración y coordinación de Skills; no es un contrato ejecutable.

## .github/scripts/ — instalación, routing y Skills

- install-skills.mjs: descarga/instala Skills desde fuentes fijadas.
- skill-installer-safety.mjs: controles de seguridad del proceso de instalación.
- skill-integrity.mjs y verify-skills.mjs: validación de integridad del bundle/originales.
- plan-task-skills.mjs: resolución contextual de Skills para una tarea.
- prepare-gpt6-skills-context.py: prepara el contexto legible y verificable para el agente.
- skill-flow-d.mjs: ejecutor de Flow D específico de P.P.S.; valida su contrato de 12 etapas, captura la SPA en viewports de P.P.S., usa mockSupabase y ejecuta sus pruebas Playwright propias. No es un executor portable.
- skill-probes.mjs, skill-static-probes.mjs, static-skill-probe-contract.mjs: probes y contratos deterministas de compatibilidad.
- skill-text-normalization.mjs: normalización de texto auxiliar para matching.
- verify-playwright-browser.mjs y chromium-runtime-identity.mjs: identidad y verificación del runtime del navegador.
- webapp-testing-probe.py y webapp-testing-app-probe.py: adaptadores de pruebas/probes para la Skill webapp-testing; requieren el contexto web adecuado.

## .github/scripts/ — auditoría, planificación y recursos

- select_audit_scope.py: selección del alcance según archivos cambiados o suite solicitada.
- modular_audit.py: coordinación y validación de auditorías modulares.
- build-audit-unit-index.mjs: índice de unidades y resultados de auditoría.
- resolve_resource_plan.py: cierre de dependencias de recursos y unidades.
- measure_resource.py: instrumentación de preparación/ejecución de recursos.
- simulate_real_candidate_gate.py: simulación controlada de escenarios del gate de candidato.
- pps-layout-contract.mjs, pps-layout-shift-audit.mjs, pps-layout-shift-metrics.mjs, pps-layout-shift-scenarios.mjs y pps-canvas-benchmark.mjs: contratos/mediciones de layout y Canvas específicos de P.P.S.

## .github/scripts/ — evidencia, artifacts y procedencia

- job-provenance-contract.mjs, write-job-provenance.mjs y verify-job-provenance.mjs: contrato, escritura y verificación de identidad/procedencia de jobs.
- artifact_manifest.py: inventario y hashes de contenido de artifacts.
- capture-job-artifact.py y prepare-job-evidence.py: captura/preparación de evidencia del job.
- collect-modular-evidence.py: recolección de evidencias de jobs y attempts.
- generate-modular-review-packet.mjs y generate-review-packet.mjs: paquetes de revisión.
- download_verified_job_artifact.py y github_artifact_download.py: descarga y comprobación de artifacts desde GitHub.
- record_candidate_artifact.py, verify_candidate_archive.py, verify_uploaded_candidate.py y create-source-app-build.py: soporte de build/archive y verificación de candidato, estrechamente ligados a P.P.S./Pages.
- approval_gate.py y deployment_preflight.py: compuertas de publicación específicas del producto/servicio Pages; no instalar por defecto en el destino.

## .github/scripts/ — memoria visual y findings

- collect-visual-coverage-evidence.mjs: reúne cobertura y artifacts de escenarios visuales.
- build-visual-baseline-index.mjs y persist-visual-baseline-index.mjs: construyen/persisten el índice de memoria visual.
- visual-baseline-memory.mjs: lógica de memoria y validación de baselines.
- visual-findings-review.mjs: revisión/normalización de findings visuales.
- test-build-visual-baseline-index.mjs, test-persist-visual-baseline-index.mjs, test-visual-baseline-memory.mjs, test-visual-findings.mjs, test-visual-surface-registry.mjs y test-collect-visual-coverage-evidence.mjs: pruebas asociadas a estos contratos.

## .github/scripts/ — pruebas de contratos y fixtures

La familia test-* y test_* verifica unidades anteriores y contratos del producto. En el snapshot se incluyen:
- router/flujo: test-plan-task-skills.mjs, test-skill-flow-d.mjs;
- instalador/integridad/probes: test-skill-integrity.mjs, test-skill-static-probes.mjs, test-static-skill-probe-contract.mjs;
- navegador: test-chromium-runtime-identity.mjs;
- layout: test-pps-layout-shift-audit.mjs;
- selector/recursos/auditoría: test_select_audit_scope.py, test_measure_resource.py, test_resolve_resource_plan.py, test_modular_audit.py, test_workflow_resource_splits.py;
- procedencia/artifacts/candidato: test-job-provenance.mjs, test_artifact_manifest.py, test_modular_evidence_collector.py, test_verified_job_artifact.py, test_candidate_archive.py, test_deployment_preflight.py, test_approval_gate.py;
- contratos de producto/PostgreSQL: test_student_vote_role_migration.py, test_public_table_acl_migration.py, test_admin_participant_directory.py, test_admin_vote_dashboard_rpc.py;
- contexto Skills y review: test_prepare_gpt6_skills_context.py, test-generate-modular-review-packet.mjs;
- fixtures: fixtures/job-provenance-v2.json.

No copies toda la familia test_* al destino. Conserva pruebas del núcleo portable y reescribe las que asumen rutas, roles, migraciones, Supabase o publicación P.P.S.

## tools/knowledge-graph/

El árbol contiene:
- cli.mjs: interfaz de comandos.
- core/: builder, diff, engine, evolution, execution, export, impact, normalize, query, registry, schema y validator.
- discovery/walk.mjs: descubrimiento acotado del repositorio.
- adapters/: generic, git, javascript, json, markdown, python, yaml, evidence y pps.
- schema/graph.schema.json: contrato JSON del grafo.
- tests/: pruebas de core, CLI, export, ejecución, evolución, adapters, server, walker y explorador.
- viewer/: Graph Explorer local, con servidor, UI, estilos, fixture demo y configuración Playwright.
- fixtures/: ejemplos pequeños de proyectos JS/Python y repositorios sin Skills/Actions.

El core no depende de convenciones P.P.S.; adapters/pps.mjs y namespace pps:* sí. El viewer es herramienta local opcional, no parte de la aplicación pública.

## docs/

- docs/knowledge-graph/: arquitectura, adapters, relaciones, schema/datos, automatización, seguridad y contribución del KGE. Es el conjunto documental técnico más portable, con comandos que deben adaptarse.
- docs/SKILLS-AUDIT-PIPELINE.md: explicación del pipeline de Skills de P.P.S.; conserva narrativas históricas, por lo que el YAML actual tiene prioridad.
- docs/RESOURCE-INVENTORY.md y docs/RESOURCE-PLANNER.md: mediciones y planificación de recursos ligadas a runs/configuración de P.P.S.
- docs/quality/: baselines, traceability, auditorías visuales y optimización CI; clasificar cada archivo como histórico o vigente antes de reutilizarlo.
- docs/gestion/: estado y auditorías fechadas. No reescribir para que parezcan recientes.
- docs/deployment/: procedimiento y revisión de Pages de P.P.S.; no trasladar por defecto.
- docs/ARQUITECTURA-Y-PERMISOS.md, docs/CONFIGURACION-PENDIENTE.md, docs/INICIALIZAR-PROPIETARIO.md, docs/PRODUCTO-IMPLEMENTACION.md y docs/REGISTRO-Y-REVISION-DE-VOTOS.md: documentación del producto escolar, no del sistema portable.
- plans/animations/: decisiones y tareas de animación del producto; específicas.

## Producto P.P.S. (no instalar como sistema)

- src/: SPA React y módulos de administración, votación, resultados, permisos, consultas y CSV.
- tests/unit/ y tests/e2e/: pruebas del producto y sus flujos.
- supabase/migrations/ y supabase/tests/: esquema, migraciones y contratos SQL del sistema de votación.
- public/: assets de marca del centro y archivos de Pages.
- .env.example, index.html, package.json, package-lock.json, vite.config.js y playwright.config.js: configuración del producto/stack actual.

El destino debe tener sus propios modelos, pruebas, configuración y datos. No copies ninguna de estas rutas como si describieran el nuevo proyecto.

## Guía de ejecución por herramienta

- install-skills.mjs: `node .github/scripts/install-skills.mjs <manifest> <RUNNER_TEMP/pps-skills> <inventory.json>`. El directorio RUNNER_TEMP debe existir. El script limpia el destino y solo admite pps-skills bajo RUNNER_TEMP; nunca apuntar a carpetas de usuario o rutas existentes con datos.
- verify-skills.mjs: no recibe flags; lee manifest.json y artifacts/skills-audit/skills-install.json y escribe artifacts/skills-audit/skills-verification.json.
- plan-task-skills.mjs: `node .github/scripts/plan-task-skills.mjs --task-file <file> --skills-root <root> --out <plan.json>`; escribe JSON y Markdown. Selecciona y ordena, pero no ejecuta Skills.
- prepare-gpt6-skills-context.py: requiere bundle con manifest, install, verification y provenance; emite context.json y GPT6-SKILLS-CONTEXT.md.
- skill-static-probes.mjs: ejecuta solo contracts declarados por el manifiesto y scripts que estén en required_paths.
- skill-probes.mjs y skill-flow-d.mjs: validan compatibilidad/criterios visuales de P.P.S. Flow D executor depende del frontend, mock de Supabase, preview y tests propios.
- select_audit_scope.py: selección conservadora de siete unidades requeridas según suite o archivos tocados; skills-probes activa prerequisitos.
- resolve_resource_plan.py: produce plan lógico; no marca tests como aprobados ni crea evidencia.
- collect-modular-evidence.py: necesita token/API de Actions y variables de identidad del run; lo invoca el finalizer, no es un script local sin contexto.
- generate-modular-review-packet.mjs: consolida evidence index, contexto de Skills, Flow D y simulation; no convierte un artefacto ausente en aprobación.
- build-visual-baseline-index.mjs / persist-visual-baseline-index.mjs: requieren evidencia de App Quality, app-build y Skills Probes con procedencia exacta.
- KGE CLI: node tools/knowledge-graph/cli.mjs build/query/plan/execute/diff/impact/serve. El adaptador por defecto es P.P.S; para un repositorio genérico se usa --adapter generic. El ExecutionEngine solo admite handlers de lectura registrados.

## Inventario de scripts de auditoría omitidos en la clasificación inicial

- build-audit-unit-index.mjs: construye índice de unidades y estados modulares.
- prepare-job-evidence.py: prepara metadatos/paquete de evidencia de job.
- verify_candidate_archive.py y verify_uploaded_candidate.py: verifican el archivo candidato y la carga exacta.
- wait_for_kge_snapshot.py: espera el snapshot KGE y valida que esté disponible.
- test_wait_for_kge_snapshot.py: pruebas de ese contrato.


## Script del árbol complementario

- kge-audit-queries.mjs: construye o ejecuta consultas de auditoría sobre el snapshot KGE y produce evidencia asociada.
