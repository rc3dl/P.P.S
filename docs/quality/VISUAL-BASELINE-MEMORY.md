# P.P.S — Memoria de baselines visuales

**Estado actualizado:** 15/12/2026  
**Ejecución de referencia:** auditoría #935 · run `49500263789` · SHA `af34c31d7d9499e7cef31cc96492fd792e822c56`.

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

## Resultado real de #935

- Memoria: pps-visual-baseline-memory.
- Artifact ID: 16860270954.
- Digest ZIP: sha256:8f9ffb6cd7b221b21b1d0d6e6d07021246e92270df028855693f9f2d6efb30b8.
- Expiración reportada por GitHub: 14/01/2027.
- Baselines limpios retenidos: 65 escenarios, 261 capturas.
- Decisiones de escenario: 68; quedan 3 REVIEW_REQUIRED, 0 bloqueados y 0 no ejecutados.
- Pares cambiados detectados: 101; pares idénticos: 160; pares before/after retenidos: 0 porque los 101 escenarios limpios se promovieron según la política de auditoría completa.
- Los tres escenarios REVIEW_REQUIRED son home.guest.default, home.student.profile y home.student.profile-editor; todos se relacionan con hallazgos de Design Taste en el home.
- La memoria se verificó y la limpieza final del workflow terminó en éxito. Los tres escenarios sin aprobación conservan su estado REVIEW_REQUIRED.

## Ubicación y relación con el paquete de revisión

El artifact `pps-visual-baseline-memory` conserva las imágenes completas, el índice, la procedencia y el manifiesto de comparación. El paquete `pps-gpt6-review-packet-935` enlaza el artifact visual por ID y digest para no duplicar cientos de imágenes. Para revisar capturas, descarga el artifact visual del mismo run; no asumas que el paquete GPT-6 contiene los PNG completos.

## Límites

- La memoria expira conforme a la retención de GitHub Actions; no es almacenamiento indefinido.
- Un baseline válido no prueba por sí solo que se haya omitido una prueba Playwright o que exista ahorro de CI.
- La revisión visual semántica sigue siendo distinta de los resultados heurísticos de Skills.
- La prueba física en dispositivos iOS/Android no queda cubierta por un runner Chromium emulado.
- El estado #906 se aplica al SHA auditado. Un commit posterior necesita su propia evidencia.
