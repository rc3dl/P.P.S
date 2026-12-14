# P.P.S — memoria objetiva de baselines visuales

**Estado:** primera implementación del núcleo de fingerprints y decisiones de reutilización. **No está conectada aún al ciclo de artefactos de GitHub Actions y no constituye una memoria persistente operativa.**

## Qué protege

La memoria es objetiva y está separada de cualquier preferencia estética aprobada. Un baseline solo se crea con un escenario PASSED_CLEAN, una única ejecución Playwright aprobada, cero reintentos, todas las capturas exactas de referencia/stress, cero findings abiertos y dos artefactos con productor verificable: App Quality y el dist probado.

El fingerprint por escenario combina la definición del escenario, la definición de su ruta/rol, el hash de fixture, el SHA-256 de los archivos contenidos en el dist, hashes de dependencias, viewport/DPR, SO/arquitectura, Node, Playwright/Chromium y fuentes SHA fijadas de Skills. El digest del ZIP publicado por GitHub Actions se conserva por separado y nunca se compara con el hash del contenido extraído. El SHA del commit se conserva como procedencia, pero no invalida por sí solo una unidad si todos esos inputs continúan idénticos.

## Estados

El motor emite los estados del contrato maestro: NOT_RUN, PASSED_CLEAN, REUSED_VALID, INVALIDATED, EXPIRED, REVIEW_REQUIRED y BLOCKED. Los estados RUNNING y FAILED pertenecen al resultado de ejecución y no pueden fabricarse como baseline limpio. Un full fuerza INVALIDATED para que todos los escenarios se ejecuten de nuevo.

Los artefactos requieren ID, nombre, digest SHA-256 del archivo ZIP, fecha de expiración y productor (repositorio, SHA, run, attempt, job). El artefacto del dist también requiere `content_sha256`, calculado sobre su inventario de archivos; ese hash se compara con `validity.dist_sha256`, mientras el digest del ZIP se conserva como evidencia de transporte. Una referencia que expiró o ya no está disponible no se reutiliza.

## Alcance actual y pendientes de integración

- Implementado: canonicalización, SHA-256, fingerprints por unidad, validación de evidencia limpia, integridad de productores, expiración, estados de reuso/invalidez, índice versionado append-only y reglas full.
- Probado: tests positivos/negativos en .github/scripts/test-visual-baseline-memory.mjs.
- Pendiente: materializar el índice como artefacto versionado entre runs; descargar y validar el índice previo desde audit-scope; generar fingerprints actuales desde el árbol Git, fixtures, build, runtime y Skills; asociar la identidad final del artefacto que contiene capturas; integrar el plan de reuso al selector/resolvedor y producir métricas de ejecutados/reutilizados/invalidados/expirados.
- Hasta completar esos puntos, las auditorías actuales siguen ejecutando su cobertura declarada y no deben afirmar ahorro por reutilización.

La retención de GitHub es finita. El índice debe guardar expires_at del proveedor y volver a ejecutar/regenerar la unidad cuando la evidencia expire; no se promete persistencia indefinida.
