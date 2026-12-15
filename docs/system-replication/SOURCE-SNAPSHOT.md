# Snapshot verificable de la fuente

## Identidad de Git

| Campo | Valor observado |
|---|---|
| Repositorio | rc3dl/P.P.S |
| Rama de lectura | main |
| HEAD de origen | 88099b2fa66cc92d7c115f299c73c2fd5720347a |
| Commit de origen | merge: preserve superseded admin branch history in unified PPS |
| Fecha del commit | 2026-12-15 02:39:44 UTC |
| Árbol Git del commit | 506b17ecce5c7647ca07284dbcdf166dfa5475ce |

Este SHA identifica la fuente inspeccionada antes de aplicar el conjunto de actualización documental que acompaña a este índice. Una extracción posterior debe volver a leer el HEAD y regenerar este snapshot; no debe asumir que el repositorio sigue igual.

## Inventario de Skills y composición

- .github/skills/manifest.json: schema 2, 28 entradas de Skills en este snapshot.
- .github/skills/task-routing.json: schema 2, cuatro recetas de composición identificadas A, B, C y D.
- Distribución de modos observada: 23 instruction-only, 4 executable-toolkit y 1 instruction-and-reference-data. El manifiesto es la fuente de verdad; el número 28 y esta distribución son datos de snapshot, no constantes.
- Los archivos originales de cada Skill se descargan desde el upstream fijado y se conservan byte por byte. La presencia en el manifiesto o bundle no demuestra que el agente haya leído o aplicado la Skill.

## Workflows reales

| Archivo | Función |
|---|---|
| .github/workflows/skills-audit.yml | Pipeline principal de auditoría; 11 jobs físicos en este snapshot |
| .github/workflows/audit-workflow-lint.yml | Workflow separado con actionlint |
| .github/workflows/deploy.yml | Preflight y publicación del producto P.P.S.; no es parte automática del paquete portable |

Los 11 jobs físicos del pipeline principal son: audit-scope, security-static, database-contracts, skills-integrity, app-build, app-quality, skills-probes, kge-core, graph-explorer, candidate-validation y finalize-review. La auditoría de aceptación agrupa siete dominios requeridos: security-static, database-contracts, skills-integrity, app-quality, skills-probes, kge-core y graph-explorer; app-build es un productor de apoyo.

El catálogo .github/ci/resource-catalog.json incluye alias lógicos heredados, por ejemplo security-contracts, que se descompone en security-static y database-contracts. No lo cuentes como un job físico. Para conocer qué ejecuta realmente GitHub, lee el YAML del workflow; para conocer las dependencias lógicas y los recursos, inspecciona también el catálogo y el selector.

## Componentes mayores observados

- .github/actions/: tres composite actions para dependencias Node, navegador Playwright y carga de evidencia.
- .github/scripts/: 83 archivos de instalación/routing de Skills, Flow D, auditoría modular, planificación de recursos, procedencia, artifacts, memoria visual, layout, probes y pruebas. El catálogo clasifica sus responsabilidades.
- .github/quality/: registro visual y revisión de colaboración de Skills; el registro visual es P.P.S.-específico.
- tools/knowledge-graph/: motor KGE, descubrimiento, CLI, adapters, schema, pruebas y Graph Explorer local.
- docs/knowledge-graph/: documentación técnica del KGE.
- docs/quality/, docs/gestion/, docs/deployment/: baseline, auditorías, memoria, estado y despliegue; algunos archivos son snapshots históricos y no deben convertirse en evidencia actual.
- src/, tests/, supabase/, public/, plans/ y configuración raíz: componentes del producto P.P.S.; no se trasladan como parte del núcleo portable.

## Evidencia de Actions consultada para el HEAD

Para el SHA de origen se observaron:
- P.P.S Skills and Quality Audit #870, run ID 49448701259, en main, conclusión success. El finalizer registró `CANDIDATE_ELIGIBLE=false`; no se declaró candidato publicable.
- P.P.S workflow syntax diagnostics #378, run ID 49448701267, en main, conclusión success.

Este ejemplo demuestra que workflow success y candidato elegible son estados diferentes. Para cualquier afirmación de aceptación hay que abrir el paquete de revisión y verificar los siete dominios requeridos, el productor de build, los attempts, artifacts, digest y el campo de elegibilidad.

## Advertencias de vigencia

Los documentos con nombres de ramas anteriores, números de run antiguos, baseline IDs o cantidades fijas son evidencia histórica. No se deben modificar retrospectivamente para hacerlos parecer actuales. El siguiente snapshot debe registrar el SHA exacto y diferenciar observación de inferencia.

## Límite de portabilidad detectado en Flow D

La receta D del router es una composición de Skills con pasos, condiciones y gates. El ejecutor .github/scripts/skill-flow-d.mjs, sin embargo, está específicamente conectado a P.P.S: importa tests/e2e/helpers/mock-supabase.js, exige dist/index.html, usa rutas de src/, archivos Playwright específicos y la URL de preview /P.P.S/. No debe copiarse como núcleo portable; el destino necesita un runner propio y sus pruebas/fixtures reales.

## Seguridad operativa del instalador

install-skills.mjs limpia y recrea el destino. skill-installer-safety.mjs restringe la ruta a RUNNER_TEMP/pps-skills y evita el solapamiento con el workspace. Esta condición es intencional: la instalación solo debe usar un directorio temporal dedicado, nunca un directorio de usuario o de datos existentes.
