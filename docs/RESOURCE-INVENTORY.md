> **Nota de vigencia (15/12/2026):** los inventarios, tiempos y tamaños detallados en este documento corresponden a runs históricos que se identifican dentro de cada sección. No representan el costo ni la topología actual del workflow. Para el estado físico actual consultar `.github/workflows/skills-audit.yml`, `.github/ci/resource-catalog.json` y `docs/gestion/ESTADO-TRABAJO.md`. El lockfile `package-lock.json` está versionado y la instalación de CI usa `npm ci`.

# P.P.S — inventario instrumentado de recursos

## Identidad y alcance

- Repositorio: `rc3dl/P.P.S`
- Rama de referencia histórica: `feat/full-skill-utilization`; rama de optimización derivada: `feat/ci-pipeline-optimization`
- Ejecución histórica completa #571: `49185387531`, SHA `e6b301947f491eecb81c211b8765aafe68775dfa`.
- Primera ejecución con instrumentación JSONL v1 #582: `49191860306`, SHA `a0af809a0e2bafb714543744e314eff5ca4e3c38`.
- #582 terminó con las seis unidades de dominio aprobadas y `finalize-review` aprobado. `candidate-validation` quedó `skipped` por modalidad `impact` en una rama de trabajo. Esto no es una validación publicable de `main`.

Las cifras de #571 se mantienen como línea histórica aproximada basada en logs. Las cifras de #582 se obtuvieron de JSONL por job, registros oficiales de GitHub Actions y metadatos de artefactos. No se presenta reducción de costes: #582 es línea base instrumentada.

## 1. Línea histórica #571 (logs; aproximada)

| Recurso | Preparaciones | Evidencia histórica |
|---|---:|---|
| `npm install` raíz | 4 | Cuatro jobs informaron 76 paquetes y aproximadamente 5–6 s cada uno. |
| Chromium Playwright | 3 | App Quality, Skills Probes y Graph Explorer prepararon Chromium y Headless Shell por separado. |
| Python Playwright | 1 | Skills Probes instaló 1.65.2. |
| Snapshot KGE actual | 2 | KGE Core y Graph Explorer generaron el mismo snapshot del SHA en jobs distintos. |
| Snapshot anterior KGE | 1 | Recurso diferente usado por el diff de KGE. |
| Skills fijadas | 10 | Instalación/verificación en `skills-integrity`. |
| PostgreSQL 16 | 1 servicio | Un servicio compartido dentro de `security-contracts`. |

## 2. Mediciones JSONL #582

Todos los eventos que recuperé para los seis jobs de dominio tienen `status=PASSED`. El campo `duration_ms` de los registros v1 corresponde únicamente al comando envuelto; no mide el coste total del helper. La instrumentación v2 separa expresamente el comando y su propio overhead.

### Comandos internos medidos

| Recurso / operación | Consumidor | `command_duration_ms` v1 en #582 | Notas |
|---|---|---:|---|
| npm install | app-quality | 5,087 | 76 paquetes; cache npm hit. |
| npm install | skills-probes | 4,573 | 76 paquetes; cache npm hit. |
| npm install | kge-core | 6,209 | 76 paquetes. |
| npm install | graph-explorer | 5,573 | 76 paquetes. |
| Chromium + dependencias del sistema | app-quality | 18,788 | Chromium 159.0.8154.6 / revisión 1255. |
| Chromium + dependencias del sistema | skills-probes | 17,055 | Misma revisión; se verificó ruta compartida en ese runner con Python. |
| Chromium + dependencias del sistema | graph-explorer | 20,258 | Misma revisión. |
| Python Playwright install | skills-probes | 2,301 | Playwright 1.65.2. |
| Python webapp-testing probe | skills-probes | 887 | Probe de fixture local. |
| Vite build app | app-quality | 1,714 | Vite 7.3.8; dist 883,589 bytes descomprimidos, 11 archivos. |
| App unit tests | app-quality | 201 | Suite aprobada. |
| App E2E | app-quality | 207,783 | 53 pruebas aprobadas (3.5 min reportados por Playwright). |
| KGE core tests | kge-core | 801 | Suite aprobada. |
| Snapshot actual | kge-core | 336 | Árbol: 5,403,995 bytes / 14 archivos. |
| Snapshot actual | graph-explorer | 422 | Mismo tamaño observado: 5,403,995 bytes / 14 archivos. |
| Snapshot anterior + comparación | kge-core | 2,498 | Árbol anterior: 5,396,868 bytes / 14 archivos. No es duplicado del actual. |
| Graph Explorer viewer build | graph-explorer | 1,645 | Vite 7.3.8; dist 1,386,429 bytes, 4 archivos. |
| Graph Explorer E2E | graph-explorer | 6,448 | 7 pruebas aprobadas. |
| Instalación de 10 Skills fijadas | skills-integrity | 6,751 | 43,539,833 bytes y 1,907 archivos observados en el árbol de instalación. |
| Cliente PostgreSQL | security-contracts | 8,285 | Instalación apt. |
| SQL migrations/contracts PostgreSQL 16 | security-contracts | 313 | Se ejecutaron fixture, migraciones y contratos SQL. |

Acumulados de comandos duplicados observados: npm 21,442 ms en cuatro runners; Chromium/paquetes del sistema 56,101 ms en tres runners; snapshot actual KGE 758 ms en dos runners. Son tiempo de comando consumido en runners independientes, no una estimación del ahorro en wall-clock.

### Preparaciones externas y transferencias: fuentes oficiales

`write-job-provenance.mjs` v2 adjuntará por job el tiempo de cada paso que GitHub expone vía Jobs API (`started_at` / `completed_at`), clasificándolo como setup-node, setup-python, cache, servicio, transferencia de artefacto, checkout, instalación medida u otro. El mismo registro consultará la Artifacts API y anotará ID, nombre, tamaño comprimido, digest, estado y fechas del artefacto.

Los tiempos históricos observables en logs #582 para acciones externas incluyen, por ejemplo: setup-node app-quality 494 ms; restauración de caché npm app-quality 1,183 ms; setup-node skills-probes 477 ms; restauración caché skills-probes 846 ms; setup-node kge-core 506 ms; setup-node graph-explorer 579 ms. PostgreSQL aparece en `Initialize containers` / `docker pull postgres:16`, pero su preparación no está envuelta por el helper.

Artefactos #582 (tamaño comprimido de GitHub Actions):

| Artefacto | ID | Tamaño | Digest |
|---|---:|---:|---|
| App dist probado | 16708513244 | 232,605 B | `sha256:60e78da18390d3a1b1e7da8a36ef682564801ea74dcc7b7e6715f0b7d4190864` |
| Bundle Skills verificado | 16708408169 | 32,387,779 B | `sha256:ffb2c4af783d3803bd3193e2e353323a1e9f06693d227a28df05e77f3d216c67` |
| Snapshot KGE | 16709050154 | 544,669 B | `sha256:68cdc6771c550976ec131edc7faeb57f385ba05b9f3b169b039c1a6359429618` |
| Evidencia final GPT-6 | 16708019395 | 155,874,102 B | `sha256:4ed1067b6d1e71fbd2fc57903e2a7a6b99ee394e6a478af56597e3a2f12e89dd` |

El tamaño del ZIP de un artefacto no es necesariamente igual a bytes transferidos a través de la interfaz de red. `download_bytes` permanece `null` si no existe un contador confiable. Los tamaños expandidos de filesystem son otra métrica separada.

## 3. Deficiencias corregidas en instrumentación v2

1. `duration_ms` v1 solo midió el comando. V2 separa `command_duration_ms`, `filesystem_scan_duration_ms`, `context_collection_duration_ms`, `instrumentation_overhead_ms` y `total_measurement_duration_ms`.
2. El contexto invariante del job (identidad, versiones base y fingerprint de package.json) se calcula una vez y se cachea en `RUNNER_TEMP` con clave ligada a repositorio, SHA, workflow, run, attempt y job. Las versiones específicas de Playwright se consultan solo para los recursos compatibles.
3. El observador no sigue symlinks; los errores se anotan como `observation_status=PARTIAL` y no ocultan el exit code del comando. Los fallos de ejecución conservan exactamente el código de salida original.
4. Workflow se identifica mediante `PPS_WORKFLOW_FILE` y `GITHUB_WORKFLOW_REF`, se valida su correspondencia, existencia, tipo regular y blob SHA exacto. No se infiere el archivo desde el nombre visible.
5. Los registros distinguen SHA fuente, workflow SHA, workflow blob SHA, modalidad, run y attempt.
6. Los tiempos de acciones externas y las transferencias de artifacts se obtienen de las APIs oficiales de GitHub en el registro de procedencia; no se simulan con contadores de carpetas.

El `total_measurement_duration_ms` cubre los escaneos superficiales previos/posteriores, el contexto y el comando. Los escaneos de carpetas usan una sola llamada `scandir` por ruta y no recorren recursivamente `node_modules`, cachés de navegador ni árboles de Skills. La escritura del propio JSONL se informa como límite del intervalo para evitar una medición recursiva; no se oculta ese límite.

## 4. Estado de cierre de la línea base

- #582 y sus artefactos: completos y recuperables.
- Seis jobs de dominio: `success`; finalizer: `success`; candidate-validation: `skipped` esperado en branch impact.
- El JSONL v1 fue válido para recuperar tiempos de comandos, pero no midió su propio overhead. V2 lo corrige y debe demostrarlo en una ejecución nueva que incluya el medidor.
- Actionlint #330 pasó para el SHA #582.
- No se declara ahorro ni se reduce cobertura.
- `package-lock.json` raíz está versionado y la acción compartida ejecuta `npm ci --no-audit --no-fund`. Las cifras de #582 son históricas y no describen la configuración actual.

## 5. Línea base reciente — ejecución #800

La ejecución #800 terminó en `success` en 10 min 03 s. GitHub reportó: App Quality 235 s, Skills Probes 243 s, Finalize Review 102 s, Security Contracts 60 s, Skills Integrity 26 s, KGE Core 31 s y Graph Explorer 25 s. App Quality consumió 182 s en la suite E2E completa; los prechecks de volumen de participantes y política de movimiento añadieron 10 s y 5 s respectivamente, antes de volver a ejecutarse dentro de la suite general. Skills Probes consumió 155 s en probes de diseño/visual y 60 s en el CLS.

Artefactos comprimidos de GitHub Actions: evidencia App Quality 137.31 MiB; Skills Probes 37.99 MiB; evidencia agregada 208.59 MiB; paquete GPT-6 31.39 MiB. Son tamaños comprimidos informados por la API de GitHub, no bytes de red observados. La ejecución tuvo éxito, pero Candidate Validation fue omitida por la modalidad `impact` en una rama distinta de `main`.

## 6. Próximas mediciones y límites

- La ejecución que introduzca v2 generará la primera muestra de overhead. Se debe comparar por modalidad, SHA de código y SHA/blob del workflow.
- Repetir la línea base #800 después de cada optimización, comparando tiempos de jobs, pasos, tasa de reintentos y tamaños de artefactos.
- `actions/setup-node`, `setup-python`, cache restore, inicialización PostgreSQL, uploads y downloads se registrarán a partir de GitHub Jobs/Artifacts API y duración de steps. Cuando la API solo exponga el tiempo agregado de una acción compuesta, se conservará ese agregado y no se inventará un reparto interno.
- `npm ci` sigue repitiéndose por runner porque los runners hospedados son aislados. La caché comparte descargas npm, no `node_modules`.
- No se fusionan jobs ni se alteran las condiciones de aprobación durante esta fase.

## 6. Optimización E2E de App Quality — 14 de diciembre de 2026

Esta sección añade una línea de medición para `feat/full-skill-utilization`. Las secciones 1–5 anteriores son históricas y se conservan sin reescritura.

| Run | SHA corto | Workers CI | Estabilización | E2E (ms) | Tests | Escenarios visuales | Evidencia |
|---|---|---:|---|---:|---:|---:|---:|
| #838 | `a4c04c7` | 3 | espera fija de 120 ms | 188,258 | 63/63 | 68/68 | 343 archivos |
| #839 | `d232d63` | 3 | dos `requestAnimationFrame` | 172,971 | 63/63 | 68/68 | 343 archivos |
| #836 | `ace3f83` | 4 | espera fija de 120 ms | 146,879 | 63/63 | 68/68 | 343 archivos |
| #840 | `ce9aabb` | 4 | dos `requestAnimationFrame` | 135,849 | 63/63 | 68/68 | 343 archivos |

Los valores son `command_duration_ms` del comando E2E, no la duración del job ni del workflow completo. Son mediciones observadas en runs distintos de GitHub Actions, no un benchmark estadístico controlado.

- #838: [run](https://github.com/rc3dl/P.P.S/actions/runs/49421672609), App Quality success.
- #839: [run](https://github.com/rc3dl/P.P.S/actions/runs/49423026045), App Quality y finalizer success.
- #836: [run](https://github.com/rc3dl/P.P.S/actions/runs/49419591324). El workflow global fue cancelado después por una nueva ejecución, pero App Quality terminó success y produjo su evidencia; no se cuenta como auditoría integral.
- #840: [run](https://github.com/rc3dl/P.P.S/actions/runs/49423961584), workflow completado success; App Quality y finalizer success. Es la evidencia del HEAD `ce9aabbfa7dd0acd242a18256c0a5f8d47ab63b3`.

La combinación #840 reduce el comando E2E en 52,409 ms (27.85 %) frente a #838. Con la misma estabilización por frames, pasar de tres workers (#839) a cuatro (#840) reduce 37,122 ms (21.46 %). La espera por frames aporta 15,287 ms (8.12 %) con tres workers y 11,030 ms (7.51 %) con cuatro.

### Integridad de cobertura y artefactos

- Los cuatro runs ejecutaron los mismos 63 tests E2E; no se cambió `testMatch`, `fullyParallel`, `retries`, timeouts ni proyectos.
- La cobertura visual siguió declarando 68/68 escenarios limpios.
- Se descargaron y compararon los ZIP de evidencia de #836, #839 y #840. Cada uno contiene 343 rutas y las listas coinciden exactamente. Cada ZIP incluye 335 PNG, 5 JSON, 1 HTML, 1 JSONL y 1 Markdown. No faltan capturas, reportes ni archivos entre #839 y #840.
- Las dos ejecuciones E2E enfocadas retiradas se duplicaban con `npm run test:e2e`. Los tests siguen dentro de la suite y sus resultados, duraciones y capturas permanecen en los artefactos generales. **Matiz de telemetría:** se dejaron de generar dos filas independientes de `measure_resource.py` (el recurso `participant-volume-focused-e2e` y la operación enfocada de motion), además de sus directorios de salida específicos. El JSON de Playwright conserva la duración por test: volumen de 1,284 participantes = 14,377 ms; motion/reduced-motion = 5,399 ms; ambos `passed`, retry 0. Esos tiempos por test no equivalen a una medición aislada de memoria/CPU/escaneo del proceso.
- `settle()` conserva `networkidle`, `document.fonts.ready` y la espera de que el loader de bienvenida quede oculto. Solo sustituye el retardo fijo de 120 ms por dos frames de renderizado.
- Cuatro workers aumentan los procesos de navegador simultáneos. #840 no mostró fallos, retries, timeouts ni OOM, pero la memoria máxima/RSS no se midió; no se afirma una reducción de memoria.

### Recursos conservados deliberadamente

No se retiraron reportes HTML/JSON, capturas full-page, traces/vídeos ante fallos, checks de accesibilidad, tests de volumen, matriz de roles/viewports, contrato de cobertura ni procedencia. Se conservaron las esperas temporales de 100/180/500/1,400 ms porque participan en estabilización Break UI, primer paint de deep links y ventanas de observación CLS.

Se mantuvo `compression-level: 6`: los artefactos tienen 335 PNG y el ZIP observado aporta aproximadamente 2.1 % de reducción frente al tamaño expandido. No se ha probado en runners comparables que desactivar la compresión mejore el tiempo neto de CI o transferencia. También se conserva `pps-skills-evidence-*`, requerido por `.github/scripts/approval_gate.py`; no es seguro quitarlo como supuesto duplicado.

### Alcance y límites

#840 fue una ejecución `impact`, no una auditoría `full`. `security-contracts`, `skills-integrity`, `skills-probes`, `kge-core` y `graph-explorer` fueron omitidos por el selector; `candidate-validation` también quedó omitido por las condiciones de la rama. Los jobs omitidos no se declaran aprobados.

El ahorro demostrado es de duración del comando E2E. Aún no hay medición de RSS/peak memory por worker ni varias muestras repetidas por configuración. Las siguientes optimizaciones deben medir CPU/memoria y tiempo total por etapa antes de cambiar concurrencia, capturas o política de artefactos.
