# P.P.S — Runbook de agentes de IA

> Entrada: [AGENTS.md](../../AGENTS.md). Este runbook cubre el trabajo asistido por IA, el ciclo de Skills y la evidencia. No reemplaza la especificación del producto ni la guía de réplica portable.

## 1. Selección del ámbito y bootstrap

Antes de actuar identifica uno de estos ámbitos:

1. **Producto P.P.S.** — aplicación web, seguridad, datos, diseño, pruebas funcionales o publicación. Consulta las guías de producto aplicables.
2. **Sistema interno P.P.S.** — Skills, router, Flow D, auditorías, CI, evidencias, memoria, recursos o Knowledge Graph. Consulta PPS_MASTER_IMPLEMENTATION_PROMPT.md como contexto técnico específico de P.P.S. y comprueba cada afirmación contra la implementación actual.
3. **Réplica portable** — transferencia a otro repositorio autorizada por el propietario. Sigue PPS_SYSTEM_REPLICATION_PROMPT.md y docs/system-replication/README.md. No copies ciegamente el producto ni heredes nombres de rama, roles, rutas o variables del origen.

Bootstrap de cada sesión:
- Resolver repositorio, rama, HEAD y estado de trabajo.
- Seguir la rama que el propietario haya autorizado expresamente. Las referencias de branch en prompts antiguos son datos de su fecha de redacción, no restricciones universales.
- Inspeccionar instrucciones locales, archivos tocados, pruebas y dependencias.
- Recuperar evidencia solo cuando coincida con repositorio, SHA, run, attempt, job y digest.
- Mantener fuera del alcance cualquier servicio remoto, publicación o modificación de producto que no esté expresamente autorizada.

## 2. Qué ejecuta la CI y qué hace la IA

GitHub Actions no invoca automáticamente al modelo ChatGPT. La CI instala y verifica Skills originales, ejecuta herramientas deterministas compatibles, compila, prueba y empaqueta evidencia. La IA debe leer las instrucciones originales seleccionadas, interpretarlas y aplicarlas a la implementación o revisión.

No confundas los estados:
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

Las fuentes autoritativas son:
- .github/skills/manifest.json: IDs, repositorios upstream, pins, required_paths, modo y compatibilidad.
- .github/skills/task-routing.json: triggers, dominios, fallback y secuencias de los cuatro flujos de composición.
- Las versiones originales upstream fijadas por SHA: conserva sus bytes. El campo name dentro de cada SKILL.md es la autoridad para el nombre original.

El número de Skills no es una constante. Derívalo del manifiesto exacto de la revisión que se está usando; en el snapshot de origen documentado en docs/system-replication/SOURCE-SNAPSHOT.md había 28 entradas. No conviertas ese número en un supuesto permanente para otro repositorio.

Genera un plan específico para la tarea y revisa semánticamente:
- Skills seleccionadas y omitidas;
- recursos obligatorios;
- dependencias y conflictos;
- compatibilidad real de herramientas;
- limitaciones del runtime y permisos.

Para cada Skill seleccionada, lee el SKILL.md completo y los recursos obligatorios definidos por el manifiesto. Ejecuta herramientas originales solo cuando sean compatibles, seguras y pertinentes. Nunca simules su ejecución.

## 4. Reporte de aplicación

Completa .github/skills/SKILL-APPLICATION-REPORT.template.md para el SHA y tarea exactos. Usa solo los estados definidos en la plantilla y explica bloqueos/no aplicabilidad. Registra los hashes SHA-256 reales de los recursos leídos; no los sustituyas por Git blob SHA.

## 5. CI actual del repositorio fuente

El workflow principal es .github/workflows/skills-audit.yml. En el snapshot verificado contiene estos jobs físicos:
- audit-scope;
- security-static;
- database-contracts;
- skills-integrity;
- app-build;
- app-quality;
- skills-probes;
- kge-core;
- graph-explorer;
- candidate-validation;
- finalize-review.

El lint de workflows está separado en .github/workflows/audit-workflow-lint.yml, cuyo job es actionlint. La publicación vive separada en .github/workflows/deploy.yml. No llames a todo ello «cuatro workflows»: los cuatro flujos A–D en task-routing.json son recetas de composición de Skills, no workflows de GitHub Actions.

El catálogo .github/ci/resource-catalog.json también conserva alias lógicos históricos como security-contracts. Distingue el selector/alias lógico de los jobs físicos reales. Para cada ejecución nueva, lee el YAML y el catálogo actuales; no dependas de este listado si el workflow cambia.

## 6. Evidencia y artefactos

- Verifica repo, SHA, run ID, número, attempt, job productor, ID/nombre/digest del artifact y rol.
- Un job omitido no es aprobado.
- Los jobs carried-forward conservan su productor original y no cuentan como nueva ejecución.
- Un hash demuestra integridad, no firma ni aprobación.
- Un paquete de revisión no se considera candidato publicable sin revisar el resultado de validación y los gates humanos correspondientes.
- No mezcles artifacts de runs o attempts distintos.

## 7. Auditoría visual y memoria

En P.P.S., .github/quality/visual-surface-registry.json describe escenarios y cobertura del producto: rutas, roles, módulos, estados, fixtures y viewports. No es una matriz universal. Al replicar, vuelve a descubrir las superficies del producto destino y genera su propio registro.

La memoria visual solo debe reutilizar baselines cuando fingerprints, productor, SHA y artifacts coincidan. No inventes referencias visuales ni conviertas una prueba funcional en inspección perceptual.

## 8. Knowledge Graph Engine

KGE es una herramienta estática de descubrimiento, procedencia, consultas, diff e impacto. El core está separado del adapter pps. No ejecuta comandos descubiertos ni debe usarse como autoridad de permisos o aprobación. Para adaptarlo a otro repositorio, comienza por docs/knowledge-graph/README.md y docs/system-replication/PORTABILITY-MATRIX.md.

## 9. Reporte de cierre

Indica:
- repositorio, rama, SHA inicial y final;
- archivos y componentes modificados;
- Skills seleccionadas, leídas y aplicadas;
- comandos exactos y resultados;
- pruebas ejecutadas y no ejecutadas;
- jobs omitidos, bloqueos y artifacts verificados;
- cambios fuera del alcance que deliberadamente no se hicieron;
- conclusión limitada por la evidencia real.
