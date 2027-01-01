# Visión general del sistema de ingeniería

## Propósito

El sistema permite que un agente de IA entienda un repositorio, seleccione conocimientos reutilizables, planifique una tarea, ejecute cambios dentro de permisos, valide resultados y deje evidencia que permita reanudar el trabajo sin depender de una conversación concreta.

El modelo coordina y razona. Las herramientas y CI realizan operaciones deterministas y generan evidencia. GitHub conserva las instrucciones, los contratos, las versiones y los resultados.

## Capas

1. **Propietario y gobierno:** objetivo, alcance, repositorio, rama y permisos.
2. **Bootstrap:** AGENTS.md, CLAUDE.md, instrucciones de Copilot y runbook.
3. **Biblioteca de Skills:** manifiesto, fuentes upstream fijadas, recursos, integridad y compatibilidad.
4. **Routing y composición:** clasificación de tareas, selección contextual, dependencias y recetas A–D.
5. **Herramientas:** instalador, planificador, probes estáticos, normalizadores y validadores.
6. **Calidad:** pruebas, contratos, checks estáticos, cobertura perceptual y memoria visual.
7. **Automatización:** GitHub Actions, unidades de auditoría y planificación de recursos.
8. **Procedencia:** identidad de repo/commit/run/attempt/job/artifact y hashes de contenido.
9. **Knowledge Graph Engine:** descubrimiento seguro, inventario, relaciones, consultas, diff e impacto.
10. **Revisión:** paquete consolidado, hallazgos, omisiones, límites y decisión humana cuando corresponda.

## Fuentes de verdad

| Área | Fuente |
|---|---|
| Skills activas, upstream, pins y recursos | `.github/skills/manifest.json` |
| Triggers, dominios y recetas A–D | `.github/skills/task-routing.json` |
| Skills incluidas y su lista | `.agents/skills`, `.github/skills/agent-skills.json` |
| Instalación e integridad | `.github/scripts/install-skills.mjs`, `skill-integrity.mjs`, `verify-skills.mjs` |
| Planificación | `.github/scripts/task-brief.mjs` (corta), `.github/scripts/plan-task-skills.mjs` |
| Probes estáticos | `.github/scripts/skill-static-probes.mjs` y `static-skill-probe-contract.mjs` |
| Procedencia | `.github/scripts/job-provenance-contract.mjs`, `write-job-provenance.mjs`, `verify-job-provenance.mjs` |
| Inventario de repositorio | `tools/knowledge-graph/` |
| Comprobación continua | `.github/workflows/system-validation.yml` |

## Ciclo operativo

1. Interpretar el resultado que solicita el propietario y resolver límites.
2. Identificar repo, rama, HEAD y cambios existentes.
3. Clasificar la tarea y generar una propuesta de Skills.
4. Leer íntegramente las Skills seleccionadas y justificar exclusiones.
5. Ejecutar herramientas originales solo cuando procedan y sean seguras.
6. Implementar cambios atómicos.
7. Ejecutar pruebas enfocadas y validación de impacto.
8. Reunir evidencia ligada al commit exacto.
9. Revisar resultados y diferenciar fallos, skips, bloqueos y requisitos no aplicables.
10. Documentar el siguiente paso para continuidad.

## Límites de seguridad

KGE no ejecuta código encontrado en el repositorio. Los probes solo se ejecutan cuando están declarados en el manifiesto y cumplen los contratos. Los hashes no constituyen firma ni aprobación. Graph Explorer solo debe escuchar en loopback. Ninguna automatización debe publicar o modificar producción por efecto lateral.

## Exclusión de producto

Esta rama no contiene el frontend, backend, datos, migraciones ni despliegue de la aplicación P.P.S. Los ejemplos de proyectos en KGE son fixtures sintéticos. El adaptador específico del producto fuente se excluyó; KGE usa el adaptador genérico.
