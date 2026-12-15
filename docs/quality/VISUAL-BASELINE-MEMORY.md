# P.P.S — Memoria de baselines visuales

**Estado actualizado:** 15/12/2026  
**Ejecución de referencia:** auditoría #906 · run `49471277527` · SHA `b3f78c21e18847e82d08fd8e2deb00aa6c354694`.

## Política vigente

La memoria mantiene **un baseline limpio validado más reciente por escenario**. Una ejecución diagnóstica o incompleta no sustituye un baseline anterior. Solo una auditoría integral apta puede promover una nueva entrada después de verificar el origen, SHA, run/attempt, productores, artifacts, contenido, capturas y fingerprints.

El índice no es una colección histórica append-only: al promover una entrada válida, reemplaza el baseline anterior del mismo escenario. La memoria puede reutilizarse solo cuando la procedencia y todas las condiciones relevantes coinciden y el artifact continúa disponible.

Los pares antes/después se conservan únicamente cuando el escenario cambió y sigue con decisión `review-pending`. Cuando una comparación limpia se promueve como nuevo baseline, sus capturas reemplazan la referencia anterior y no se conserva un par redundante. Los pares idénticos tampoco se duplican.

## Contrato de evidencia

Cada baseline debe vincularse con:
- escenario de `.github/quality/visual-surface-registry.json`;
- test registrado, ruta/rol, módulo, fixture, estado y viewport;
- resultado Playwright `PASSED_CLEAN`, una ejecución aprobada y cero retries;
- capturas completas de viewports de referencia y stress cuando aplique;
- cero findings abiertos para declarar limpio el escenario;
- build/dist probado, productor App Quality y procedencia exacta;
- fingerprint de fuentes/dependencias locales, runtime Chromium/Playwright, viewport/DPR, entorno y Skills aplicables.

Los escenarios `state_coverage` funcionales se documentan con evidencia DOM/funcional; no se cuentan como inspección visual si no generan capturas.

## Estados de la memoria

- `NOT_RUN`: no existe ejecución correspondiente.
- `BLOCKED`: falta una condición, registro, productor o evidencia requerida.
- `PASSED_CLEAN`: ejecución única limpia, capturas completas y cero findings abiertos.
- `REVIEW_REQUIRED`: hay findings que requieren juicio humano o la prueba solo pasó tras retry.
- `FAILED`: el intento real falló.
- `REUSED_VALID`: fingerprint y artifact disponibles coinciden exactamente.
- `INVALIDATED`: cambió una condición o se exigió auditoría full.
- `EXPIRED`: artifact expirado o no recuperable.
- `RUNNING`: ejecución activa, no es evidencia limpia.

La ausencia de un test nunca se interpreta como éxito. Un test omitido no se convierte en `PASSED_CLEAN`; un retry requiere revisión y un fallo no se degrada a `NOT_RUN`.

## Resultado real de #906

- Memoria: `pps-visual-baseline-memory`.
- Artifact ID: `16847094511`.
- Digest ZIP: `sha256:625aad380ce0d23cd1f388b5b341d5ebfb19be72d438111f005d32d29fe9c129`.
- Expiración reportada por GitHub: 14/01/2027.
- Baselines retenidos: **65 escenarios**, **261 capturas**.
- Pares cambiados detectados: 120.
- Pares antes/después retenidos: 0; los 120 escenarios cambiados fueron promovidos sin par pendiente.
- Pares idénticos: 141.
- Escenarios previos omitidos: 0.
- Artifact previo inspeccionado: ID `16842583419`, rama `main`.

La compactación y publicación de la memoria, la actualización del paquete GPT-6 y la limpieza posterior terminaron correctamente. La limpieza reportó 705 artifacts visuales antiguos eliminados y 1.350 artifacts no visuales conservados. Es un resultado de #906, no una autorización para borrar artifacts manualmente.

## Ubicación y relación con el paquete de revisión

El artifact `pps-visual-baseline-memory` conserva las imágenes completas, el índice, la procedencia y el manifiesto de comparación. El paquete `pps-gpt6-review-packet-906` enlaza el artifact visual por ID y digest para no duplicar cientos de imágenes. Para revisar capturas, descarga el artifact visual del mismo run; no asumas que el paquete GPT-6 contiene los PNG completos.

## Límites

- La memoria expira conforme a la retención de GitHub Actions; no es almacenamiento indefinido.
- Un baseline válido no prueba por sí solo que se haya omitido una prueba Playwright o que exista ahorro de CI.
- La revisión visual semántica sigue siendo distinta de los resultados heurísticos de Skills.
- La prueba física en dispositivos iOS/Android no queda cubierta por un runner Chromium emulado.
- El estado #906 se aplica al SHA auditado. Un commit posterior necesita su propia evidencia.
