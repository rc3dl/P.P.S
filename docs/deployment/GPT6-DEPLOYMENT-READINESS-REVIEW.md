> **Registro histórico:** este documento describe exclusivamente la revisión del candidato #362 y el estado administrativo observado en esa fecha. No representa la candidatura vigente de `main`. La referencia actual es #906 (15/12/2026), detallada en `docs/gestion/ESTADO-TRABAJO.md`; el candidato #906 es distinto y sigue sin aprobación humana ni deployment.

# P.P.S — Revisión GPT-6 de preparación para GitHub Pages

**Estado:** revisión técnica del candidato #362 completada; primer deployment no autorizado.  
**Repositorio:** `rc3dl/P.P.S` · **Rama:** `main`  
**SHA revisado:** `9ff72fca6179cfbe5c08ac32b745cf618c63e1d0`  
**Auditoría completa:** [run #362](https://github.com/rc3dl/P.P.S/actions/runs/49062456022)

> Esta revisión acredita la inspección de evidencias del run #362 y de la infraestructura de publicación existente en ese SHA. La corrección del generador de paquetes de revisión y este registro se incorporan como documentación/procedencia posterior; por ello el candidato final de publicación debe ser el de la auditoría completa ejecutada sobre el SHA de main que incluya estos dos archivos, nunca un artefacto de una revisión anterior.

## 1. Resultado del run #362

Los ocho jobs requeridos concluyeron `success`: `security-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core`, `graph-explorer`, `candidate-validation` y `finalize-review`.

- Playwright / Chromium: 39 pruebas E2E esperadas, 39 aprobadas, cero fallos inesperados, cero omitidas y cero flaky.
- La matriz de capturas contiene 105 imágenes, de Owner (6 módulos), Admin (3), Co-owner (4) y Estudiante (perfil, editor, tres categorías de votación y tres categorías de resultados), en 320, 390, 768, 1024 y 1440 px.
- Los contratos de seguridad y procedencia incluyeron 15 nuevas pruebas para el preflight de Pages, todas aprobadas, además del conjunto previo de contratos, manifiestos, descargas, ACL y permisos.
- El gate remoto real se ejecutó en modo de solo lectura y rechazó el SHA porque Issue #1 no contiene una aprobación del propietario. El log devolvió `BLOCKED: no owner GPT-6 approval comment found`; Issue #1 no fue modificado.
- `actionlint` validó los workflows de auditoría y deployment.

## 2. Corrección visual real y reevaluación

La inspección de la captura de perfil Estudiante a 320 px del candidato #361 mostró que los controles «Editar mi perfil» y «Cerrar sesión» estaban visualmente unidos. El marcado se agrupó en `.student-profile-actions`, con separación, capacidad de wrap y altura mínima de 44 px. Se incorporó una aserción E2E que mide los bounding boxes de ambos botones y exige una separación mínima de 12 px.

En #362 se inspeccionaron de nuevo las capturas del perfil a 320, 390, 768 y 1440 px. Los dos controles aparecen claramente separados, permanecen legibles y conservan la identidad tipográfica y azul/dorada de P.P.S. No se modificó la identidad visual ni se ocultó contenido para hacer pasar la revisión.

La inspección de las capturas representativas de navegación, formularios, propuestas, resultados y administración no mostró un defecto comparable que justifique un cambio adicional.

## 3. Hallazgos de design-taste-frontend

Los avisos no se trataron como una puntuación que hubiera que llevar a cero.

### Consistency probe

El informe #362 mostró 15 hallazgos de severidad heurística `FAIL` y 12 `WARN` a través de los tres anchos.

Los `FAIL` se agrupan en contratos estructurales que no representan el diseño de esta SPA: altura rígida de una o dos pantallas por sección, una única sección visible en cada viewport, ausencia de subtítulos secundarios, un solo contenedor `.wrap` como raíz visual y columnas divididas siempre top-aligned. P.P.S utiliza una portada hero de pantalla completa, sección pública de altura natural, varias áreas semánticas, contenedores internos y un hero dividido deliberadamente centrado. No se alteró ese diseño para satisfacer reglas no aplicables.

Los avisos concretos fueron:
- CTAs «Acceder con Google» y «Enviar código de acceso»: son formulaciones naturales en español; el copy-lint del mismo paquete no reportó hallazgos.
- Tamaños H2 distintos según jerarquía de portada, encabezado de sección y tarjeta.
- El encabezado público se alinea con su propio contenedor editorial centrado.
- La portada no introduce movimiento de entrada; es una decisión deliberada de movimiento reducido, no contenido sin terminar.
- Los avisos de “moment” del perfil de software describen una preferencia subjetiva de la Skill, no una función faltante.
- «Explorar votaciones» queda visualmente asociado al bloque de acceso a resultados; su separación vertical se debe a la distribución de la portada, no a un botón huérfano.

### Layout adapter / layout check

El adaptador reportó:
- 1440×900: 5 hallazgos, `overflowX=false`, `pageErrors=[]`.
- 768×1024: 2 hallazgos, `overflowX=false`, `pageErrors=[]`.
- 390×844: 2 hallazgos, `overflowX=false`, `pageErrors=[]`.

El adaptador declara `injectedOnlyIntoTestDom=true` y `applicationFilesModified=false`. Sus observaciones sobre offsets internos y alturas naturales no prueban un defecto del sitio. El comprobador original de la Skill espera `.wrap` y un array `sections`; con el DOM real de P.P.S informó `no .wrap` y acabó con `Cannot read properties of undefined (reading 'map')`. Se conserva como incompatibilidad estructural del checker y no como un fallo de Chromium ni una razón para insertar wrappers artificiales en la aplicación.

## 4. Identidad y procedencia del candidato #362

El candidato del run #362 fue revisado de forma independiente:

- Artefacto: `pps-pages-candidate-362`
- Artifact ID: `16654527184`
- ZIP digest GitHub: `sha256:d94fbccf14741cc2a649766a0b6229db080deae896f96ede0bc448a949f2ad42`
- Manifiesto interno SHA-256: `56ce8d2e7a0b0cc116bfc690057b6c65f72a3ffece78729c812463e1625e966e`
- Schema: 2
- Productor: `candidate-validation`, job `150918288597`, intento 1
- Build origen: `app-quality`, job `150917003486`, artefacto `pps-app-dist-362-attempt-1`, digest `sha256:eb85ba83c3d3022337b5adf6462382ae223780596298c069b775cb5f67eedf90`.

El ZIP descargado coincide byte por byte con el digest anunciado por GitHub. El manifiesto vincula repositorio, SHA, run, intento, job productor y build de origen; los cinco archivos internos coinciden en nombre, tamaño y SHA-256. El HTML compilado referencia JavaScript, CSS y favicon bajo `/P.P.S/`, y esos archivos están presentes en el candidato. El paquete incluye `.nojekyll`.

El paquete GPT-6 del run #362 fue también descargado y comprobado: digest externo y 2.125 hashes de archivos internos correctos; manifiesto schema 2, run #362, SHA exacto, suite completa, `candidate_eligible=true`, sin inventario extra ni faltante. El artefacto registra ocho casos adversariales rechazados por la simulación completa del gate.

**#362 es un candidato técnicamente verificado, pero el nuevo SHA resultante de esta corrección documental exige un candidato nuevo antes de publicación.**

## 5. Revisión del workflow de deployment

`.github/workflows/deploy.yml` es un workflow manual (`workflow_dispatch`) con cuatro identificadores requeridos (SHA, audit run, candidate artifact ID y digest), concurrencia global `pps-pages-production` con `cancel-in-progress: false`, preflight de solo lectura y job de publicación separado.

El preflight comprueba:
1. Repositorio, referencia `refs/heads/main`, SHA del run y HEAD actual de `main`.
2. Aprobación de propietario en Issue #1 posterior a la auditoría, con payload ligado al SHA, run, candidato, digest, manifiesto y paquete GPT-6.
3. Run full correcto, intento más reciente y procedencia exacta de artefactos.
4. Digest externo GitHub, manifiesto schema 2, productor, build de origen y hashes internos del candidato.
5. Digest y manifiesto del paquete de revisión GPT-6.
6. Pages source `build_type=workflow`, URL del proyecto, Environment `github-pages`, required reviewer `rc3dl`, bypass administrativo desactivado y allowlist exacta `main`.
7. Ausencia de una publicación anterior para el mismo SHA y Environment.
8. Rutas locales del HTML compilado y presencia de CSS, JS y favicon.

El job `publish` depende del éxito de preflight, espera aprobación del Environment, vuelve a ejecutar los controles después de esa aprobación y solo publica el directorio extraído y verificado. `pages: write` e `id-token: write` están restringidos al job de publicación. Las acciones de publicación están fijadas a commits completos. Los intentos producen recibos de preflight/publicación con retención de 90 días.

Los tests sintéticos de preflight son 15/15. Cubren el caso positivo del paquete exacto y rechazos de digest, SHA, elegibilidad, contenido interno, path traversal, aprobación ligada a otro artifact, ausencia de aprobación, Pages source/URL, reviewer equivocado, bypass administrativo, allowlist distinta y despliegue duplicado. La suite estática comprueba también workflow manual, concurrencia, separación de permisos y dependencia de preflight.

No se ejecutó `workflow_dispatch`, `upload-pages-artifact` ni `deploy-pages`. La simulación positiva es de contratos y fixtures; el preflight real positivo requiere primero Pages/Environment correctamente configurados y una aprobación humana de candidato.

## 6. Settings de GitHub Pages aún pendientes de confirmación

La integración disponible permitió leer metadatos de repositorio (`has_pages=true`) pero no leer la configuración administrativa completa de Pages y Environment ni modificarla. Por tanto no se declara que ya estén configurados.

Antes de cualquier lanzamiento, un administrador debe comprobar Settings → Pages → Source = **GitHub Actions** y configurar el Environment **`github-pages`** con required reviewer `rc3dl`, sin bypass de administradores y con deployment branch policy limitada a `main`. El preflight consulta esas configuraciones y bloquea si no coinciden.

La SPA navega mediante hash (`#inicio`, `#votaciones/...`, `#resultados`, `#admin`); refrescar una ruta mantiene la URL base `/P.P.S/` y React rehidrata la vista desde el hash. OAuth construye su redirect usando `BASE_URL`. Las rutas se verificaron mediante el código y la configuración de build; no se ejecutó una autenticación real contra un proveedor externo ni se verificó el callback público en el dominio real.

## 7. Estado de publicación

- Issue #1: sin comentarios de aprobación del propietario en la revisión; gate real read-only rechazó la solicitud.
- GitHub Pages/Environment: configuración administrativa aún no confirmada.
- Deployment público: no ejecutado.
- Cambios de Supabase o datos: ninguno.
- La aprobación del candidato y la aprobación del Environment son controles distintos. La publicación necesita aprobación humana específica del intento concreto.

**Conclusión:** la revisión funcional/visual y la ingeniería del gate están completas para el alcance inspeccionado. La preparación de Pages sigue condicionada a las Settings administrativas y a la aprobación explícita. No se debe publicar hasta que el candidato final del nuevo SHA, el Environment y las dos aprobaciones estén verificados.
