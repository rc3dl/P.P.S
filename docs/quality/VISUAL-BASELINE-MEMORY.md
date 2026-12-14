# P.P.S — memoria objetiva de baselines visuales

**Estado actualizado a 14 de diciembre de 2026.** En el SHA `890843e01519bef7ee6bea5ca9ac149f20727f61`, #793 demostró que se puede heredar y validar un artifact de la misma rama y sembrar 17 baselines limpios con evidencia real. Un defecto de metadatos en el registro visual dejó 41 de los 61 escenarios bloqueados aunque App Quality había ejecutado 61/61 pruebas limpiamente. El commit que sigue corrige esos metadatos y amplía las pruebas del registro; su evidencia se debe validar en un nuevo run antes de afirmar que desaparecieron los bloqueos.

## Contrato de evidencia

Un baseline solo se crea con una ejecución Playwright única `PASSED_CLEAN`, cero reintentos, capturas exactas de todas las resoluciones de referencia y stress para escenarios visuales, cero findings abiertos para esa unidad y productores verificables de App Quality y del dist probado. Los escenarios funcionales `state_coverage` usan evidencia DOM/funcional y no se presentan como inspección visual.

El fingerprint por escenario incluye el registro del escenario, route-role, fixture, el cierre transitivo de imports locales de los source_files declarados y el test registrado, el hash del dist probado, runtime real de Chromium/Playwright, viewport/DPR, SO/arquitectura y SHA-256 de las Skills aplicables del bundle verificado. Los archivos fuente, fixtures y pruebas inline quedan cubiertos por los hashes de test_file y los imports locales que resuelve el builder.

## Estados

- `NOT_RUN`: el escenario no tiene una ejecución correspondiente.
- `BLOCKED`: falta un requisito de registro, productor o evidencia verificable para emitir un baseline.
- `PASSED_CLEAN`: ejecución única aprobada, cero reintentos, evidencia exacta completa y ningún finding abierto.
- `REVIEW_REQUIRED`: hay findings que necesitan juicio humano o un test pasó solo tras reintento.
- `FAILED`: el intento real falló; nunca se convierte en baseline limpio.
- `REUSED_VALID`: fingerprint y artefactos disponibles/no expirados coinciden.
- `INVALIDATED`: cambió una condición relevante o se exigió auditoría full.
- `EXPIRED`: la evidencia o artifact ya no está disponible.
- `RUNNING`: ejecución activa, no evidencia limpia.

La ausencia de test es `NOT_RUN`; un test omitido por una condición conocida puede ser `BLOCKED`; un test fallido no se convierte en `NOT_RUN`. La falta de fixture/source_files en el registro bloquea la memoria aunque Playwright haya pasado: el consumidor no debe inferir dependencias ni inventar un fixture.

## Persistencia real

El artifact `pps-visual-baseline-memory` contiene `visual-baseline-index.json` y `baseline-artifact-provenance.json`. El consumidor comprueba repo/ref/branch, SHA Git, run, attempt, job productor, artifact ID/nombre, digest del ZIP, expiración, contenido y hash del índice. Cada registro interior se valida otra vez antes de fusionarse.

| Run | Índice | Resultado |
|---|---|---|
| #791 · run `49372475152` · SHA `7f18e91a0e820693d4eedd7715043d6ce5722387` | Artifact `16800102032` · digest `sha256:960a4982877b0ab5964710172397e9e6712050b2ea2d2d2bb766a22c5fbc39e5` | Índice inicial vacío; 0 entradas. |
| #792 · run `49373102009` · SHA `41171c9167feb1df561ecedfcd649737cd5b4bbe` | Artifact `16801211379` · digest `sha256:fa7f14fb41a27941424dcc95e075b00e9264ede010cc72b8027aaab5fafe6715` | Recuperó y verificó #791, fusionó 0+0. |
| #793 · run `49375301168` · SHA `890843e01519bef7ee6bea5ca9ac149f20727f61` | Artifact `16802985006` · digest `sha256:b96d31a837384bd17a591d1c86036da34915b7c81ba83d2d0834fc215e0bfa74` | Recuperó/verificó #792 y sembró 17 baselines; 3 escenarios en revisión humana y 41 bloqueados por metadata ausente en el registro. |

El #793 index SHA-256 fue `cce6aab2665a959c81cebef2b7875f8334d2ec84f17f5b9025ee2c433b45350f`. El ZIP digest es independiente. El SHA de Git se conserva como identidad de commit; no se compara con SHA-256 de contenido.

## Retención

La retención de GitHub Actions está fijada en **30 días** y el índice registra la expiración exacta. No es almacenamiento indefinido. La memoria no se reutiliza tras expiración o cuando el artifact no puede descargarse/verificarse.

## Brechas que permanecen

- Corregir el registro de fixture/source_files para los 41 escenarios del #793 y volver a sembrar baselines desde el SHA nuevo. Si los hallazgos visuales siguen abiertos, deben quedar en `REVIEW_REQUIRED`, no se debe forzar su aprobación.
- Hacer que el siguiente run recupere un índice no vacío de #793, verifique 17 entradas, las deduplique correctamente y conserve fingerprints distintos. Ese run debe añadir/actualizar evidencia sin perder los registros previos.
- Añadir/ejecutar casos adversariales de artefacto expirado, adulterado, de otra rama y con productor/procedencia incorrectos.
- El resolver/selector aún no demuestra que omita tests Playwright cuando hay un baseline válido; por ahora la persistencia no acredita ahorro de ejecución.
- La matriz adversarial Break UI y el fixture `visual-worst-case` aún necesitan una prueba visual dedicada para contenido extremo de todos los módulos.
- La primera medición #799 se conservó como raw, pero quedó contaminada por scroll sintético y un click de pestaña en el caso Owner (0,498 móvil / 0,287 escritorio en votaciones y 0,191 en Owner escritorio). El probe ahora mide exclusivamente navegación fría, sin scroll ni clicks post-load; hay que inspeccionar el nuevo artifact antes de cerrar CLS.
- La prueba física iOS/Android no se ejecuta en el runner; queda explícitamente fuera de la evidencia emulada.

No afirmes cobertura integral, ahorro de CI, reuso de capturas o cierre de hallazgos solo por éxito del workflow.
