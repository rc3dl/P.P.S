> **Estado actual (15/12/2026):** el planificador y el catálogo describen unidades lógicas y recursos; el workflow físico ejecuta 11 jobs, con `security-static` y `database-contracts` separados y `app-build` como productor de dist compartido. La auditoría #906 en `main` pasó todos los jobs. Los valores #582/#800 y las propuestas de agrupación de esta guía son antecedentes de medición/diseño y no deben suponerse implementados o vigentes sin contrastar `.github/ci/resource-catalog.json` y `.github/workflows/skills-audit.yml`. El lockfile está versionado y la acción compartida ejecuta `npm ci`.

# P.P.S — catálogo de recursos y planificador

## Propósito y alcance

Este documento describe la Fase 2 de la optimización del pipeline. El catálogo y el resolvedor separan unidades lógicas de auditoría, recursos físicos, dependencias, productores/consumidores, compatibilidad y procedencia. El plan resultante es diagnóstico: planificar una unidad o preparar un recurso no equivale a aprobar una prueba.

**Esta fase no fusiona ni divide jobs.** Los nombres físicos actuales se conservan y los sobrecostes conocidos se informan para una futura decisión respaldada por métricas.

## Archivos

- `.github/ci/resource-catalog.json`: catálogo versionado, observaciones de #582 y candidatos de agrupación.
- `.github/scripts/resolve_resource_plan.py`: validación del catálogo, cierre de dependencias, compatibilidad, asignación de productores y generación determinista del plan.
- `.github/scripts/test_resolve_resource_plan.py`: pruebas de escenario, seguridad de procedencia y determinismo.
- `.github/scripts/select_audit_scope.py`: selector conservador; puede emitir un `selection.json` exacto para el resolvedor.

## Esquema del manifiesto

El catálogo usa `schema_version: 1` y contiene:

1. `units`: unidades lógicas, dependencias, recursos directos, job físico actual, productores y sobrecostes físicos conocidos.
2. `resources`: recursos con tipo, versiones observadas/esperadas, dependencias, condiciones de compatibilidad, política de compartición, productor y consumidores.
3. `selector_aliases`: traduce las unidades físicas que el selector actual conoce a unidades lógicas. Por ejemplo, `security-contracts` se descompone en `security-static` y `database-contracts`.
4. `full_suite_units`: unidades obligatorias en una auditoría integral.
5. `grouping_candidates`: evaluación preliminar de las agrupaciones físicas que podrán decidirse en una fase posterior.

La identidad del plan incorpora repositorio, SHA del código evaluado, fichero de workflow explícito, `GITHUB_WORKFLOW_REF`, SHA que define la ejecución, SHA exacto del blob del workflow, modalidad, evento, ref, run y attempt.

## Reglas del resolvedor

- Rechaza un esquema/catálogo incompatible, unidad o recurso desconocido y dependencias circulares.
- Calcula el cierre de dependencias directas e indirectas y genera órdenes topológicos deterministas.
- No selecciona recursos que no estén en la clausura de dependencias de las unidades requeridas.
- Distingue selección (`REQUIRED` / `NOT_REQUIRED`), estado de preparación (`NOT_RUN` / `PASSED` / `FAILED`) y resultado de la prueba (`NOT_RUN` / `PASSED` / `FAILED`).
- Una unidad no puede figurar como `PASSED` si no pasaron sus recursos directos y dependencias lógicas.
- Comprueba versiones declaradas Node/Python Playwright/Chromium. Puede validar un entorno observado explícito y estricto si se aporta.
- Los claims de artefactos deben pertenecer a un recurso requerido y a un productor seleccionado; deben contener SHA exacto, run, attempt, job productor, ID de job, ID de artefacto, nombre y digest SHA-256. Rechaza duplicados y procedencia de otro SHA/attempt.
- La opción `--require-artifact-claims` exige claims para recursos marcados como artefactos con procedencia obligatoria.
- La opción `--require-prepared-resources` exige el estado `PASSED` por separado para cada recurso requerido. Un plan no crea esos resultados.
- `candidate-validation` solo se agrega a una selección `full` en `refs/heads/main`. Una modalidad `impact` o una rama de trabajo permanece diagnóstica.
- `audit-scope` y `finalize-review` se conservan como trabajo de control siempre requerido. Las suites de dominio pueden quedar todas en `NOT_REQUIRED` cuando el cambio sea documental general.

## Escenarios obligatorios

| Cambio / selección | Unidades lógicas y recursos principales |
|---|---|
| Documentación general | Ninguna suite de dominio; solo `audit-scope` y `finalize-review`. |
| Documentación del Knowledge Graph | KGE Core y Graph Explorer; snapshot del grafo requerido. |
| Pruebas unitarias | `app-unit-tests`; Node y dependencias, sin build ni Chromium lógicos. El job `app-quality` actual todavía ejecuta más tareas; queda señalado como sobrecoste físico. |
| Cambio visual de la app | App Quality, sus pruebas unitarias y Skills Probes con sus productores de bundle/build. |
| SQL | `database-contracts` (PostgreSQL); la unidad estática se separa lógicamente, aunque sigue dentro del mismo job físico `security-contracts`. |
| Seguridad estática | `security-static`, sin PostgreSQL en el plan lógico; el job físico actual aún arranca el servicio PostgreSQL. |
| Solo KGE Core | KGE produce snapshot actual y snapshot anterior de comparación. |
| Solo Graph Explorer | Graph Explorer produce el snapshot actual. No se solicita el snapshot anterior. |
| KGE Core + Graph Explorer | KGE Core es el único productor canónico del snapshot actual; ambas unidades lo consumen. El snapshot previo sigue siendo un recurso distinto. |
| Cambio de workflow/acción | Todas las unidades de dominio y `workflow-lint`; Actionlint se selecciona por sus rutas, no por el nombre visible del workflow. |
| Archivo desconocido / diff vacío | El selector mantiene la política de seguridad: auditoría de dominio completa. |

## Node, npm y Playwright

El repositorio sí versiona `package-lock.json`. La acción `.github/actions/setup-node-deps` ejecuta `npm ci --no-audit --no-fund` y restaura una caché de descargas cuya clave incorpora SO, versión resuelta de Node, `package.json` y `package-lock.json`. Cada job alojado sigue instalando su propio `node_modules`: la caché npm no comparte el workspace entre runners.

La revisión observada en #582 fue Node Playwright 1.65.2, Python Playwright 1.65.2 y Chromium 159.0.8154.6 (revisión Playwright 1255). El catálogo exige validar el tuple de versiones y la ruta exacta del ejecutable antes de que Node y Python compartan el navegador. No extrapola esa compatibilidad a versiones futuras.

## Línea base reciente de CI — ejecución #800

La ejecución #800 (14 de diciembre de 2026) terminó correctamente en 10 min 03 s. Los tiempos físicos medidos por GitHub fueron: App Quality 235 s; Skills Probes 243 s; Finalize Review 102 s; Security Contracts 60 s; Skills Integrity 26 s; KGE Core 31 s y Graph Explorer 25 s. App Quality incluyó 182 s de E2E completo y dos prechecks redundantes de 10 s y 5 s. Skills Probes incluyó 155 s de probes visuales y 60 s de CLS. Finalize Review dedicó 58 s a recopilar, verificar artefactos y generar el paquete GPT-6.

Los artefactos comprimidos de esa ejecución incluyeron 137.31 MiB para evidencia de App Quality, 37.99 MiB para Skills Probes, 208.59 MiB para evidencia agregada y 31.39 MiB para el paquete GPT-6. Son tamaños ZIP informados por GitHub, no mediciones de bytes reales de red. Esta muestra justifica priorizar el paralelismo App Quality/Skills Probes, evitar E2E duplicadas y reducir grabaciones no necesarias.

## Snapshot KGE

El resolvedor asigna un productor único para el SHA actual: KGE Core si ambas unidades están seleccionadas; la única unidad consumidora seleccionada si solo se solicita KGE o Graph Explorer. La asignación describe un handoff de artefacto con procedencia, pero no cambia la estructura actual ni exige que el consumidor espere más de lo necesario a todo el job productor.

El snapshot del commit anterior permanece separado y solo se requiere para la comparación KGE. No es intercambiable con el snapshot actual.

## Propuesta de agrupación física (sin implementar)

| Candidato | Trabajo que podría eliminar | Paralelismo / contrapartida | Decisión de esta fase |
|---|---|---|---|
| Productor `app-build` + `app-quality` + `skills-probes` | Crear una sola compilación verificable y permitir que App Quality y Skills Probes la consuman en paralelo; elimina la barrera secuencial entre ambas suites. | Requiere trasladar la identidad del productor y el artefacto probado al colector modular, Candidate Validation y sus contratos. App Quality y Skills Probes conservan resultados y evidencias independientes; Skills Probes sigue esperando a Skills Integrity. | Candidato prioritario; implementar solo junto con pruebas de procedencia y de los gates. |
| KGE Core + Graph Explorer | Una generación snapshot actual (~422 ms) y una copia local de 5,403,995 bytes observados por árbol. | Fusionar jobs reduciría paralelismo. Un productor/artefacto compartido permitiría mantener jobs separados, pero el handoff por artefacto puede introducir espera; evaluar una compuerta de nivel de tarea. | Compartir snapshot a nivel de recursos es preferible a fusionar jobs; aún no se implementa. |
| Seguridad estática + contratos PostgreSQL | Evitar arrancar el servicio PostgreSQL cuando solo se requiere seguridad estática. | Los contratos SQL y la seguridad estática son independientes y podrían ejecutarse en paralelo; la separación aumenta jobs, pero elimina arranque y cliente SQL innecesarios para cambios estáticos. | Separación lógica ya modelada; split físico posterior. |
| Node y npm | Reutilizar caché de descargas y ejecutar `npm ci` desde el lockfile versionado. | No compartir `node_modules` entre runners aislados; cada runner mantiene su instalación reproducible. | Mantener la caché y medir el coste real de instalaciones repetidas antes de agrupar jobs. |
| Chromium Node/Python | En el mismo runner de Skills Probes, una instalación de navegador alimenta ambos drivers tras comprobar ruta y revisión. | No compartir físicamente entre runners separados. Deben mantenerse drivers/versiones y dependencias del sistema compatibles. | Compatibilidad modelada y comprobada en #582; agrupación física pendiente. |

### Cuantificación preliminar derivada de #582

- npm: 4 instalaciones, 21,442 ms acumulados de tiempo de comando.
- Chromium + dependencias del sistema: 3 instalaciones, 56,101 ms acumulados de tiempo de comando.
- Snapshot actual KGE: 2 generaciones, 758 ms acumulados; 5,403,995 bytes por árbol observado.
- App `dist`: 232,605 bytes de artefacto comprimido de GitHub Actions.
- Bundle de Skills: 32,387,779 bytes de artefacto comprimido.

Estas sumas son minutos/tiempos de comandos consumidos en runners distintos, no ahorro estimado de tiempo total. Los jobs se solapan y cualquier comparación debe contemplar la espera, el paralelismo, transferencia, aislamiento y coste del nuevo productor. Los tamaños de carpetas son bytes observados en filesystem; no son bytes de red.

## Limitaciones y tareas posteriores

- El job `security-contracts` sigue arrancando PostgreSQL para las comprobaciones estáticas; el catálogo lo informa como `current_physical_overfetch`.
- `app-quality` sigue agrupando unit tests, build y E2E en el mismo runner; un cambio solo unitario evita Chromium en el plan lógico, pero no en la estructura física actual.
- `skills-probes` conserva su runner propio mientras la agrupación no se apruebe e implemente.
- KGE Core y Graph Explorer continúan generando snapshots independientes en el workflow actual; la asignación de productor único es aún plan, no comportamiento desplegado.
- `package-lock.json` raíz está versionado y `setup-node-deps` ejecuta `npm ci`.
- La transferencia de artefactos informa ID, digest y tamaño de archivo ZIP desde la API oficial de GitHub. No se inventan bytes de red.
- Las acciones externas (setup-node, setup-python, cache, arranque de servicios y uploads/downloads) se contabilizan mediante metadatos/tiempos oficiales por step en `artifact-provenance.json`; los comandos internos se miden con JSONL.
- El manifiesto no instala herramientas ni prepara recursos. Esta validación no cambia los jobs, no altera la cobertura y no habilita publicación.

## Workflow-lint independiente

`workflow-lint` es una unidad lógica externa al workflow `skills-audit.yml`. El resolvedor la informa en `physical_execution.external_workflows` cuando cambian workflows o composite actions; no añade un `actionlint` ficticio a `planned_jobs`. La ejecución real se dispara mediante filtros `paths` en `audit-workflow-lint.yml`.