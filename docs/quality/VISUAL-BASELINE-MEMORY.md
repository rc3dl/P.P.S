# P.P.S — memoria objetiva de baselines visuales

**Estado verificado a 14 de diciembre de 2026, HEAD `41171c9167feb1df561ecedfcd649737cd5b4bbe`:** el ciclo de artefactos entre ejecuciones ya está conectado al finalizador de GitHub Actions. La publicación y recuperación de un índice versionado se observaron en dos ejecuciones consecutivas de esta rama. **Aún no se ha demostrado la persistencia de una entrada `PASSED_CLEAN` no vacía ni el reuso de una captura válida**, porque ambas ejecuciones disponibles generaron cero baselines y bloquearon sus 61 escenarios.

## Qué protege

La memoria es objetiva y está separada de cualquier preferencia estética aprobada. Un baseline solo se crea con un escenario `PASSED_CLEAN`, una única ejecución Playwright aprobada, cero reintentos, todas las capturas exactas de referencia/stress, cero findings abiertos y dos artefactos con productor verificable: App Quality y el dist probado.

El fingerprint por escenario combina la definición del escenario, la definición de su ruta/rol, el hash de fixture, el SHA-256 de los archivos contenidos en el dist, hashes de dependencias, viewport/DPR, SO/arquitectura, Node, Playwright/Chromium y fuentes SHA fijadas de Skills. La identidad Git se guarda como procedencia y no se confunde con el SHA-256 del contenido. El digest SHA-256 del ZIP publicado por GitHub Actions se conserva por separado del inventario/hash del contenido del dist.

## Estados

- `NOT_RUN`: el escenario no tiene una ejecución correspondiente. No significa que haya fallado.
- `BLOCKED`: faltan prerrequisitos o evidencias verificables para decidir o crear un baseline.
- `PASSED_CLEAN`: ejecución única aprobada, sin reintentos, con capturas completas y sin findings abiertos.
- `REVIEW_REQUIRED`: existen findings que requieren juicio humano.
- `FAILED`: el intento real falló; nunca se transforma en baseline limpio.
- `REUSED_VALID`: fingerprint y artefactos disponibles/no expirados coinciden.
- `INVALIDATED`: cambió una condición relevante o se exigió auditoría full.
- `EXPIRED`: el artefacto necesario expiró o ya no está disponible.
- `RUNNING`: estado de ejecución, no evidencia limpia.

Un escenario ausente de la cobertura ejecutada se representa como `NOT_RUN`. La falta de un productor, paquete, dist, evidencia visual o procedencia requerida bloquea el baseline; no se corrige inventando archivos. Un full obliga a volver a ejecutar; no convierte evidencia antigua en aprobación nueva.

## Persistencia y procedencia verificadas

El finalizador produce `pps-visual-baseline-memory` con dos miembros exactos: `visual-baseline-index.json` y `baseline-artifact-provenance.json`. El índice/provenance registran repositorio, branch/ref, commit Git, run, intento, workflow, job productor `finalize-review`, SHA-256 del índice, digest del ZIP, y referencia al artefacto previo heredado cuando existe.

El consumidor busca artefactos del mismo repositorio y rama, verifica que el job finalizador histórico terminó correctamente, comprueba ID/nombre/digest/expiración, vuelve a calcular el SHA-256 real del ZIP, exige los dos miembros exactos del ZIP y revalida la identidad del índice y su SHA-256. Cada baseline interior vuelve a validarse antes de fusionarse. Duplicados idénticos de escenario/fingerprint/run/productor se deduplican; registros de distintos runs o fingerprints permanecen separados.

| Ejecución | Artefacto | Resultado |
|---|---|---|
| #791 · run `49372475152` · SHA `7f18e91a0e820693d4eedd7715043d6ce5722387` | ID `16800102032` · digest `sha256:960a4982877b0ab5964710172397e9e6712050b2ea2d2d2bb766a22c5fbc39e5` | Primer índice publicado; 0 entradas, 61 escenarios bloqueados; no había memoria previa. |
| #792 · run `49373102009` · SHA `41171c9167feb1df561ecedfcd649737cd5b4bbe` | ID `16801211379` · digest `sha256:fa7f14fb41a27941424dcc95e075b00e9264ede010cc72b8027aaab5fafe6715` | Recuperó y validó el artefacto de #791 de la misma rama. `inherited_from` coincide con el ID/digest/productor/expiración de #791; fusionó 0+0 entradas. |

La #792 publicó el índice con `baseline_history_artifact_found: true`, pero los 61 escenarios terminaron `BLOCKED` porque la evidencia actual de Skills Probes/Design Taste no estaba disponible/verificada. Esto demuestra transporte, integridad y continuidad del índice vacío entre dos runs; **no demuestra todavía** el merge de evidencia limpia ni una reducción real de ejecuciones Playwright.

## Retención

Los artefactos se publican con retención de **30 días**. El índice conserva la expiración del proveedor y la validación rechaza artefactos expirados/no disponibles. No es almacenamiento indefinido: si GitHub elimina el archivo por expiración, el historial ya no puede recuperarse desde ese artefacto. No se debe reutilizar una captura cuyo contenido ya no esté disponible cuando se necesita comparar la unidad afectada.

## Qué falta para completar la aceptación

- Corregir los consumidores del parser Chromium en el selector para incluir `skills-integrity`.
- Registrar las sondas estáticas omitidas como `NOT_RUN`, con causa y `coverage_claimed: false`; mantener los fallos reales como `FAILED` y bloquear reportes incompletos.
- Obtener una ejecución de los seis dominios en la rama con Skills Probes realmente ejecutadas y revisión Design Taste verificable.
- Conseguir al menos una entrada `PASSED_CLEAN` con procedencia exacta y capturas.
- Demostrar en un run posterior la recuperación de esa entrada, validación, deduplicación, adición de nueva evidencia y conservación de fingerprints distintos.
- Ejecutar casos adversariales para artefactos expirados, adulterados, de otra rama y con productor/procedencia incorrectos.
- Conectar reuso/invalidez al selector/resolvedor solo cuando pueda invalidar con seguridad las dependencias. Hoy el artefacto no omite Playwright ni declara ahorro.

No afirmes que un workflow verde equivale a revisión visual ni que el número de ejecuciones disminuyó sin métricas comparables.
