> **Registro histórico:** esta iteración describe la auditoría #340/#341 y el SHA que se indica en sus secciones. No sustituye la evidencia del HEAD actual de `main`. El estado vigente de cobertura visual es #906 (15/12/2026): 68/68 escenarios `PASSED_CLEAN`; consulte `docs/gestion/ESTADO-TRABAJO.md` y `docs/quality/VISUAL-BASELINE-MEMORY.md`.

# P.P.S. — Auditoría visual y continuidad de Skills

**Fecha:** 12/12/2026 (Panamá)  
**Rama:** `main`  
**Documento rector:** `PPS_PROMPT_MAESTRO_IMPLEMENTACION_TOTAL_ACTUALIZADO_V3.md` (se conserva sin sustituir)  
**Iteración:** continuidad posterior a la auditoría #340

## 1. Punto de partida verificado

- SHA de partida: `09046ec3e3fa3dedaf7596a4159b5221a56bcbc5`.
- Auditoría GitHub Actions #340: run ID `49053768247`.
- `app-quality`: 36 pruebas Playwright aprobadas.
- `skills-probes`: completado.
- `webapp-testing`: preview del build exacto, cinco anchos (320, 390, 768, 1024 y 1440 px), sin errores de página; movimiento reducido y enlace de salto por teclado aprobados.
- Evidencia visual E2E: artefacto `pps-evidence-app-quality-340-attempt-1`, ID `16651175041`, SHA-256 `48bfb5a8974db5e67c68e16077564fd2c30368f76a3419b89e5d9207ee5e3a9f`.
- En ese baseline se capturaron los seis módulos Owner y cuatro vistas Student en cinco tamaños. La prueba administrativa usaba Owner; no demostraba la experiencia del rol Admin institucional.

## 2. Hallazgo visual reproducible y corrección

La captura `admin-overview-tablet-768.png` y las demás capturas administrativas de 768 px muestran que la navegación superior del panel utilizaba una fila horizontal desplazable. El último destino (`Actividad`) quedaba parcialmente fuera del área visible sin una indicación suficientemente clara de desplazamiento. La prueba de overflow horizontal no lo detectaba porque el contenedor permitía scroll interno.

**Corrección aplicada directamente en `main`:**

- En 761–900 px, la navegación administrativa pasa a una cuadrícula de tres columnas y dos filas.
- Los botones ocupan el ancho disponible y las etiquetas pueden envolver líneas.
- Se elimina el recorte del último módulo sin ocultar destinos ni cambiar permisos.

## 3. Cobertura de rol que faltaba

Se amplió `tests/e2e/visual-module-coverage.spec.js` con un recorrido independiente para el rol `admin`, en los cinco tamaños de pantalla. Comprueba y captura sus tres módulos permitidos: Resumen, Participantes y Propuestas. También verifica que Administradores/invitaciones, Votaciones/resultados y Actividad no aparezcan en su navegación, de acuerdo con `ROLE_PERMISSIONS`.

La cobertura de Owner se conserva; la cobertura de Student se conserva (perfil, editor de perfil, votación y resultados publicados). No se sustituyeron ni se duplicaron los recorridos anteriores.

## 4. Hallazgos de Skills: evaluación, no supresión

### design-taste-frontend

En el baseline #340, el informe de consistencia registró:

- 1440 px: 15 FAIL y 5 WARN.
- 768 px: 2 WARN.
- 390 px: 5 WARN.
- Sin errores de navegador en los tres anchos analizados por el layout adapter y sin overflow horizontal.

Los FAIL de escritorio se concentran en reglas de plantilla que exigen secciones de una o dos pantallas, un único encabezado por sección, estructura `.wrap` y alineación de columnas según una cuadrícula predefinida. P.P.S. es una SPA con un hero de viewport completo, una sección pública de contenido variable y un footer de cierre; sus contenedores reales son `.canyon-layout` y `.public-hub-shell`. No se alteró la arquitectura ni se añadieron alturas artificiales de 100vh solo para hacer pasar esas reglas.

Los WARN de copy-buttons son falsos positivos de un detector de verbos en inglés: «Acceder con Google» y «Enviar código de acceso» son acciones válidas en español. El aviso de CTA aislado se contrastó con la captura móvil completa: el botón «Explorar votaciones» está al final de las tarjetas de categorías, junto al texto «¿Buscas una decisión que ya se cerró?» y al enlace de resultados publicados. El tamaño compacto de esa acción es deliberado. Las diferencias de escala h2 corresponden al título del panel de acceso y al encabezado de sección; deben evaluarse por jerarquía real, no normalizarse a ciegas.

Los avisos de entrada del hero y «moment» no consideran las animaciones/estructura propias del producto. Se revisaron las capturas; no se añadieron efectos de plantilla que no aportaran al flujo.

### impeccable

El detector señaló dos patrones:

1. `codex-grid-background`: la regla de cuadrícula en `src/styles.css` era un estilo antiguo del hero, reemplazado más adelante por el overlay lineal de la composición vigente. Se retiró esa regla muerta y su ajuste responsive obsoleto; no se cambió la composición visible.
2. `side-tab`: el detector clasificó `.canyon-auth-card:before` como una pestaña lateral. La inspección de CSS y capturas confirma que es una línea de acento horizontal en el borde superior de la tarjeta, no una barra vertical lateral. Se conserva como detalle visual intencional; no se ha ocultado ni se ha modificado el detector para forzar un PASS.

## 5. Commits de esta iteración

- `a26294dd8a99b0375c6d1587a9e92e91eb3299b1` — cuadrícula de navegación administrativa en tablet.
- `2da3f5ade073101c52b748e27a8ee04b568d2190` — prueba visual del rol Admin en cinco viewports.
- `1e0d7b61604c3fdf3cdec795d369f97216cfe964` — retirada de reglas antiguas de cuadrícula decorativa del hero.

## 6. Cierre de modularización: auditoría #263 verificada

Se inspeccionó el intento más reciente del run #263 y su paquete GPT-6 de **attempt 2**, no el paquete anterior de attempt 1.

- Run: `49019176189`; SHA auditado: `5831b1214d38cbc5e9ca69135a2eb383501fa487`; rama `main`.
- `complete_audit: true`; `candidate_eligible: true`; `diagnostic_only: false`.
- El índice de colección registra cero jobs fallidos y cero evidencias inválidas.
- Los ocho casos negativos del gate fueron rechazados; la simulación positiva aceptó el candidato real.
- `candidate-verification.json` confirma verificación independiente del ZIP, manifest schema-2, identidad del productor app-quality y hashes de todos los archivos.
- Candidato exacto: `pps-pages-candidate-263-attempt-2`, artefacto ID `16636246898`, digest `sha256:4ea2bdf75c2ba1d8c0f8266b786c04e650cd984beff64e6fed125c23d9eea02a`.
- Build fuente exacto: `pps-app-dist-263-attempt-2`, artefacto ID `16635609412`, job `150778210882`, digest `sha256:0312540742136e702f877d0b1e5e7e19adfa6e647b20e682038c69281c1077fa`.
- Procedencia seleccionada: `security-contracts` attempt 1; `skills-integrity` attempt 1; `app-quality` attempt 2; `skills-probes` attempt 2; `kge-core` attempt 1; `graph-explorer` attempt 1; `candidate-validation` attempt 2. Cada productor se verificó contra el mismo repositorio, SHA y run ID. Los artefactos de attempt 2 se usaron para app-quality, skills-probes y candidate-validation; los de attempt 1 se conservaron para las unidades que no necesitaron repetición.
- `modular-gate-simulation.json`: estado `passed`, ocho casos adversariales rechazados, `issue_1_modified: false`, `deployment_triggered: false`.

**Decisión conforme a V3:** la modularización queda cerrada. No se reinicia la batería A–J ni se amplía la infraestructura sin un defecto concreto. El candidato verificado no constituye aprobación humana ni despliegue; la publicación sigue fuera de esta autorización.

## 7. Estado de esta iteración

La ejecución de validación sobre el SHA final de esta iteración debe confirmar build, suite E2E, cobertura de los tres roles visualizados (Owner, Admin y Student), Skills y procedencia de evidencias. Las conclusiones de #340 son baseline histórico, no se reutilizan como si fueran resultados del SHA nuevo.

No se publicó ni desplegó el sitio. No se ejecutaron migraciones ni operaciones de escritura en producción.
