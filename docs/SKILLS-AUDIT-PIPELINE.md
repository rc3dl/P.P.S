> **Vigencia comprobada el 15/12/2026:** este documento conserva apartados históricos de optimización; para arquitectura operativa manda `.github/workflows/skills-audit.yml` y para el plan de recursos manda `.github/ci/resource-catalog.json`. El workflow actual tiene 11 jobs físicos: `audit-scope`, siete jobs de dominio (`security-static`, `database-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core`, `graph-explorer`), el productor de apoyo `app-build`, `candidate-validation` y `finalize-review`. El alias lógico `security-contracts` se descompone en `security-static` + `database-contracts`; no es un job físico. El full audit #906 en `main` terminó success, `complete_audit=true`, `candidate_eligible=true`. Consulte `docs/gestion/ESTADO-TRABAJO.md` para identidad y artifacts exactos. Las tablas que describen runs anteriores siguen siendo historia, no telemetría actual.

> **Nota de vigencia del pipeline:** este documento es específico de P.P.S. y conserva secciones históricas de iteraciones anteriores. Para los jobs físicos vigentes, prevalece .github/workflows/skills-audit.yml; para dependencias y alias, prevalece .github/ci/resource-catalog.json. En el snapshot documentado, el workflow principal tiene 11 jobs: audit-scope, security-static, database-contracts, skills-integrity, app-build, app-quality, skills-probes, kge-core, graph-explorer, candidate-validation y finalize-review. El lint está en audit-workflow-lint.yml y el despliegue en deploy.yml. El alias lógico security-contracts que todavía aparece en algunos registros no es un job físico actual.

# P.P.S · Skills, auditoría y aprobación GPT-6

## Alcance

Esta infraestructura separa tres responsabilidades:

1. GitHub Actions instala y verifica las Skills originales fijadas por SHA, prepara runtimes y navegadores, ejecuta pruebas/probes deterministas, compila y publica artifacts con procedencia.
2. El agente de IA recupera el paquete de revisión, lee las Skills seleccionadas, inspecciona código/capturas/findings del SHA evaluado y emite una valoración semántica. La CI no invoca a ChatGPT ni lee esta conversación.
3. La publicación del sitio P.P.S. está separada en `deploy.yml`: un preflight read-only valida auditoría full, candidato exacto, Pages y Environment; solo después el job publish revalida el mismo artifact y espera el control humano del Environment `github-pages`. No es parte del pipeline de auditoría y nunca se debe exportar por defecto a otro proyecto.

El sistema no depende de que GitHub Actions invoque un modelo. La acción de interpretar Skill instructions y resolver hallazgos pertenece al agente de IA que recibe el paquete de revisión; los gates humanos siguen siendo independientes.

## Workflow de auditoría

Archivo: `.github/workflows/skills-audit.yml`

La arquitectura vigente es modular y sustituye el diseño anterior de un único job. Los identificadores de job son estables y las unidades sin dependencias se ejecutan en paralelo:

```mermaid
flowchart TD
  AS[audit-scope] --> SS[security-static]
  AS --> DB[database-contracts]
  AS --> SI[skills-integrity]
  AS --> AB[app-build - supporting producer]
  AS --> AQ[app-quality]
  AS --> SP[skills-probes]
  AS --> KG[kge-core]
  AS --> GE[graph-explorer]
  AB --> AQ
  SI --> SP
  AB --> SP
  SS --> CV[candidate-validation]
  DB --> CV
  SI --> CV
  AB --> CV
  AQ --> CV
  SP --> CV
  KG --> CV
  GE --> CV
  AS --> FR[finalize-review]
  SS --> FR
  DB --> FR
  SI --> FR
  AB --> FR
  AQ --> FR
  SP --> FR
  KG --> FR
  GE --> FR
  CV --> FR
```

- `audit-scope`: identifica suite y archivos cambiados; ejecuta el selector conservador y el resolvedor del catálogo de recursos antes de iniciar dominios.
- `security-static`: ejecuta pruebas de seguridad estática, integridad, selector, contracts de procedencia y verificación de artifacts/candidato. No requiere un servicio PostgreSQL.
- `database-contracts`: levanta PostgreSQL 16 efímero, aplica fixtures/migraciones seleccionadas y ejecuta contratos SQL. No escribe en Supabase remoto.
- `skills-integrity`: instala las Skills declaradas por el manifiesto en `RUNNER_TEMP/pps-skills`, prueba el router/probes estáticos, verifica originales/inventarios y publica el bundle ligado al SHA/run/attempt.
- `app-build`: job productor de apoyo; prepara Node, ejecuta tests unitarios/build y publica un `dist` inmutable con procedencia exacta. No es un octavo dominio de aceptación.
- `app-quality`: descarga/verifica el dist de app-build, restaura Chromium, ejecuta E2E y recoge evidencia de escenarios visuales registrados.
- `skills-probes`: consume el bundle verificado y el mismo dist de app-build; ejecuta probes de Skills, compatibilidad, CLS y Flow D contra el preview de P.P.S.
- `kge-core`: ejecuta tests KGE, construye snapshot actual y snapshot previo para diff/impacto, y publica paquete de grafo con SHA/run/attempt.
- `graph-explorer`: valida servidor local, Execution Engine, build del viewer y pruebas Playwright dedicadas.
- `candidate-validation`: requiere suite `full`, `main`, evento permitido y éxito de los siete dominios requeridos más el productor app-build. Descarga el dist exacto, valida manifiesto/procedencia/archivo y vuelve a verificar el ZIP. Su conclusión no sustituye la revisión humana ni demuestra por sí sola que el candidato haya sido aprobado para publicación.
- `finalize-review`: corre con `if: always()`; recoge jobs y artifacts de todos los attempts del mismo run, distingue ejecución real de carried-forward y construye el review packet. No transforma job ausente, omitido, cancelado ni artifact inválido en éxito.

### Selector de suites

`workflow_dispatch` ofrece `full`, `security-contracts` (alias diagnóstico), `security-static`, `database-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core` y `graph-explorer`.

- `full` requiere siete dominios lógicos: `security-static`, `database-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core` y `graph-explorer`. `app-build` es productor obligatorio de apoyo; `audit-scope` y `finalize-review` son coordinación/evidencia. Solo si los dominios y prerequisitos pasan, y la ejecución cumple suite `full` en `main` y evento permitido, se habilita `candidate-validation`.
- `skills-probes` incluye automáticamente sus unidades lógicas necesarias `skills-integrity` y `app-quality`; ambas consumen el artefacto preparado por el job de soporte `app-build`.
- Las demás suites ejecutan las unidades seleccionadas y sus dependencias. El alias lógico `security-contracts` expande a `security-static` + `database-contracts`; no existe un job físico con ese nombre. No se ejecutan unidades no requeridas y el finalizador las registra como omitidas/no disponibles.
- Toda suite parcial es diagnóstica. No puede crear candidato, producir una aprobación ni satisfacer el Deploy gate.
- `push` sobre `main` ejecuta `full`. Los `push` en ramas de trabajo y los `pull_request` a `main` calculan el alcance por impacto; según los archivos modificados pueden activar desde una unidad hasta los siete dominios requeridos. Esas ejecuciones son diagnósticas y no producen candidatos. `workflow_dispatch` permite elegir `full` o una unidad; `candidate-validation` solo puede ejecutarse en `main` con `full` y un evento permitido.
- Una falla en KGE, Graph Explorer o una unidad independiente no detiene las pruebas de las demás. Sí bloquea el candidato final.

### Contrato de evidencias y reejecución selectiva

Cada unidad publica `pps-evidence-<job>-<run_number>-attempt-<attempt>`. Su `artifact-provenance.json` registra repositorio, SHA, run ID, número, attempt productor, ID/nombre del job, suite, rol, artefacto, fecha de creación e inventario SHA-256. El finalizador vuelve a enumerar los artefactos del run, comprueba su ID/digest y descarga cada ZIP para validar el inventario, rutas, enlaces simbólicos, nombres duplicados y contenido.

Los artefactos de rol conservan sus nombres específicos: Skills, `dist` probado y snapshot KGE. El candidato mantiene compatibilidad con `pps-pages-candidate-<run_number>` en el intento 1 y añade `-attempt-<N>` en los siguientes. Los paquetes agregados usan `pps-skills-evidence-<run_number>` y `pps-gpt6-review-packet-<run_number>`, con sufijo de intento para reejecuciones del finalizador.

GitHub puede repetir en la respuesta de un intento filas de jobs no seleccionados que conservan `started_at` y `completed_at` del intento anterior, incluso si cambia el ID observado. El recolector consulta `run_started_at` de cada intento y marca como ejecución efectiva solo una fila cuyo inicio o finalización cae dentro de ese intento. Si ambos tiempos preceden al inicio, la fila se registra como `carried-forward` y no sustituye al productor real. Si faltan tiempos para clasificarla, se falla cerrado. El índice registra `attempt_metadata`, `carried_forward_jobs` y el historial de ejecuciones efectivas. Los artefactos conservados se verifican contra el job ID y `run_attempt` originales de su procedencia, no contra el ID de una fila copiada. Todos los artefactos deben compartir repositorio, SHA y run ID; los intentos productores pueden diferir. Si un job se ejecuta de nuevo y falla, ese fallo más reciente reemplaza el éxito anterior. Un job realmente omitido, cancelado, ausente o sin artefacto no se interpreta como aprobado. No se combinan evidencias de runs diferentes.

El finalizador produce `audit-evidence-index.json`, `collection-summary.json`, el expediente `GPT6-REVIEW-PACKET.md` y `gpt6-review-manifest.json`. El índice schema 2 registra jobs, pasos, conclusiones, intentos, artefactos y digests, productores de artefactos de rol, candidato y elegibilidad. El gate exige ese índice, los siete dominios requeridos y los artefactos requeridos, el paquete GPT-6 del último intento del finalizador y el candidato exacto. Un paquete histórico o artefacto de nombre similar no basta.

### Reproducibilidad y límites

Se conservan Node.js 22, Python 3.12, Playwright 1.65.2, las acciones fijadas por SHA, Chromium compartido, checkout con 20 commits y `npm install`. No se añadió un lockfile artificial ni se cambió a `npm ci`. La sintaxis del workflow se valida en el workflow independiente `.github/workflows/audit-workflow-lint.yml` con actionlint.

## Skills y forma de uso

El inventario de origen es `.github/skills/manifest.json` y contiene 28 entradas en la revisión más reciente inspeccionada. El número no se debe fijar en código: deriva de la versión del manifiesto. Los commits upstream no se resuelven dinámicamente: cada fuente está fijada por SHA.

Los nombres `taste` y `react-best-practices` solicitados originalmente son etiquetas descriptivas; los nombres oficiales que declara el frontmatter son `design-taste-frontend` y `vercel-react-best-practices`. No se reescriben los `SKILL.md`.

Las Skills que contienen únicamente instrucciones se entregan a GPT-6 para lectura y revisión; no se afirman como ejecutadas por el runner. Las herramientas ejecutables que sí se invocan quedan registradas individualmente en `skill-probes.json`, con comando, tiempos, exit code, stdout, stderr y estado.


## Compatibilidad observada en el proyecto P.P.S. — registro histórico (runs #83/#86)

Los resultados y conteos que siguen describen ejecuciones históricas; no son el estado operativo actual ni deben trasladarse como evidencia al proyecto destino.

Las ejecuciones #83 y #86 completaron la cadena de auditoría. La #83 verificó el descargador seguro y el candidato con manifiesto; la #86 repitió la auditoría después de estabilizar el adaptador de layout. En #86: SHA `28c32f3cddf6d8f4c17bbe40a7c740b244b62926`, run ID `48976192939`, 10/10 Skills, build, Chromium, 6/6 Playwright, fixture Python, 25 pruebas del gate, 9 del manifiesto y 9 del archivo candidato. El ZIP candidato #86 se descargó por separado y se verificó: digest `sha256:103d0922299d8d3df05968b77b7e48cd39ac7c506aab941a77fe8fbc605a507d`, manifiesto `9a7e3cd70d8f1b1e0460ecac0827004279e9c6a6163e8ddb02f2314afa817012`, cinco archivos, incluido `.nojekyll`, todos con hash y tamaño coincidentes.

La compatibilidad no es uniforme:

- `design-taste-frontend`: `copy-lint` y `consistency` se ejecutan. `consistency` encontró alertas de navegación/CTA, contraste, foco y targets táctiles, además de reglas estéticas de la Skill. Esos hallazgos necesitan interpretación de GPT-6 frente al diseño real y los criterios WCAG; no deben aceptarse ciegamente ni descartarse.
- `design-taste-frontend` `assets/layout/check.mjs`: **compatibilidad parcial**. El checker original espera un contenedor `.wrap` y una colección de secciones que P.P.S no utiliza; termina con `sections.map`. Se conserva ese resultado como incompatibilidad. Además se ejecuta `taste-layout-adapter.mjs`, que inyecta un ancla invisible solo en el DOM de prueba, sin modificar archivos de la aplicación. En #86 informó 9 hallazgos desktop y 6 mobile, `overflowX=false` y cero errores de página; sus hallazgos de altura/edges/hero-fold siguen siendo heurísticos.
- `ui-ux-pro-max`: la validación del catálogo y las búsquedas por UX y stack React se ejecutan. La primera consulta exploratoria general devolvió una categoría de Citizen Science que no corresponde a P.P.S.; por eso se separaron y afinaron las consultas de producto educativo/votación estudiantil, UX y React. GPT-6 debe basarse en las consultas pertinentes y juzgar sus recomendaciones, no adoptar automáticamente el primer resultado.
- `impeccable`: su detector termina con un informe de advertencias heurísticas (entre ellas acentos laterales y cuadrícula decorativa). No son errores funcionales ni bloqueadores automáticos; requieren revisión contextual.
- Las seis Skills de instrucciones conservan estado `readable-instructions-gpt6-required`: la CI no las ejecuta como si fueran scripts. GPT-6 debe leer los originales y realizar las revisiones semánticas.

Por tanto, un workflow exitoso significa que la infraestructura se instaló y que las herramientas ejecutables completaron sus pruebas. No significa que el resultado visual ya esté aprobado por GPT-6, ni que todas las observaciones de los checkers sean errores confirmados.

## Cómo GPT-6 recupera la evidencia

1. Abrir el run de `P.P.S Skills and Quality Audit` y confirmar repositorio, SHA, run ID, run number, evento y conclusión del workflow.
2. Descargar el artefacto agregado `pps-skills-evidence-<run_number>[-attempt-N]` y el paquete `pps-gpt6-review-packet-<run_number>[-attempt-N]` del mismo run.
3. Leer primero `audit-evidence-index.json` schema 2 y `gpt6-review-manifest.json`. No dar por aprobada una unidad porque figure como ausente, omitida, cancelada o porque su artefacto no se pueda descargar.
4. Para cada unidad, revisar job ID, intento productor, conclusión, pasos internos, fallos, omisiones, URL de Actions, artefacto, digest y estado de verificación. Comparar el intento seleccionado con `attempt_history` y `attempt_job_records`.
5. Verificar que cada artefacto de rol y cada evidencia comparten el mismo repositorio, SHA y run ID. Los intentos pueden diferir entre jobs, pero deben corresponder al job productor concreto. Un intento fallido más reciente reemplaza el éxito anterior de ese mismo job.
6. Leer `GPT6-REVIEW-PACKET.md`, manifiestos, informes de Skills, probes, capturas, trazas, resultados de KGE y Graph Explorer. Leer los `SKILL.md` originales y referencias indicadas: la instalación no equivale a una revisión semántica ni ejecuta una Skill de instrucciones.
7. Recuperar el árbol y los archivos de código en el SHA exacto. El artefacto contiene los builds e informes, pero no sustituye la revisión del código fuente.
8. Distinguir ejecución completa, diagnóstico parcial y PR. Un PR puede demostrar calidad, pero nunca es candidato elegible. Una suite parcial siempre tiene `diagnostic_only: true`.
9. Si hay hallazgos, emitir correcciones priorizadas, implementarlas en una nueva revisión y revisar las nuevas evidencias. Solo después de la revisión humana/GPT-6 del SHA exacto puede considerarse un comentario de aprobación; la auditoría no lo publica automáticamente.

Este mecanismo utiliza la conexión de GitHub y el paquete de archivos del propio Actions. No necesita API key de OpenAI ni un servicio de modelo de pago. La acción humana necesaria es solicitar/realizar la revisión de GPT-6 desde ChatGPT y registrar el resultado desde la cuenta propietaria.

## Aprobación obligatoria y estado de Deploy

Workflow: `.github/workflows/deploy.yml`

**Estado del código: publicador implementado en dos fases; no se ha ejecutado un despliegue desde esta revisión.**

- El único trigger es `workflow_dispatch`; no hay publicación automática por `push`.
- El despacho exige cuatro identificadores concretos: SHA del candidato, ID del run de auditoría, ID del artefacto candidato y digest SHA-256 del artefacto.
- `preflight` solo tiene permisos de lectura. Comprueba que el run sea una auditoría `full` exitosa de `main`, que el SHA siga siendo el HEAD actual de `main`, que el paquete GPT-6 y el candidato sean los artefactos exactos ligados a ese run, y que el candidato pase la verificación de inventario y hashes.
- El preflight también comprueba la fuente y URL de GitHub Pages, el Environment `github-pages`, su reviewer obligatorio `rc3dl`, el bloqueo del bypass de administradores, la allowlist exclusiva de `main` y la ausencia de un deployment duplicado.
- `publish` solo se habilita si `preflight` termina correctamente. El job entra en el Environment `github-pages`, donde GitHub aplica la aprobación manual configurada; después vuelve a ejecutar el preflight en fase `publish`, recupera y verifica el mismo ZIP, y utiliza `actions/upload-pages-artifact` y `actions/deploy-pages`. No reconstruye la aplicación.
- Los permisos `pages: write` e `id-token: write` están limitados al job `publish`; el preflight conserva permisos de lectura.

El control efectivo está en `.github/scripts/deployment_preflight.py`. El workflow no consume un comentario de aprobación de Issue #1: el único mecanismo de aprobación humana de publicación configurado en el código es el reviewer requerido por el Environment `github-pages`. El paquete GPT-6 aporta evidencia y procedencia, pero el runner no ejecuta GPT-6 ni demuestra que el modelo haya leído o aprobado semánticamente el código. Esa revisión debe ocurrir fuera de Actions, y la aprobación del Environment debe realizarla la cuenta propietaria autorizada.

Por tanto, deben distinguirse tres estados: (1) el código del publicador existe; (2) la configuración real del Environment/Pages debe superar el preflight; (3) solo un run de publicación exitoso demuestra que el sitio fue actualizado. En esta revisión se ha verificado el código, pero no se ha ejecutado Deploy ni se ha confirmado el estado remoto del Environment.

## Limitaciones de seguridad de plataforma que requieren configuración del propietario

El preflight consulta en cada intento la configuración del repositorio, Pages y el Environment `github-pages`, y falla cerrado si no cumple los requisitos. Aun así, el YAML y el script no pueden impedir que un administrador cambie el propio control de publicación en una revisión posterior de `main`; esa protección debe reforzarse en GitHub con reglas de rama y revisión de workflows.

En la inspección disponible, la lectura de rulesets devolvió una lista vacía y el endpoint de branch protection de `main` respondió 403; tampoco se pudo confirmar por separado el Environment o la configuración de Pages. Esos resultados son límites de observación, no pruebas de que las protecciones estén activadas o desactivadas. El preflight es la comprobación operativa que debe verificarlas antes de permitir el paso a `publish`.

Antes del primer despliegue, el propietario debe comprobar/configurar:

1. **Settings → Rules → Rulesets** (o **Settings → Branches**): proteger `main`, exigir Pull Request y los seis checks obligatorios, bloquear force-push y borrado, y limitar bypass ordinarios. Comprobar también cómo quedan sujetos los administradores según el plan.
2. **Protección de workflows:** usar CODEOWNERS y revisión independiente para `.github/workflows/**`, `.github/scripts/**` y `.github/skills/**`. No inventar una cuenta revisora; debe ser una identidad real y distinta del propietario.
3. **Settings → Environments → github-pages:** exigir reviewer `rc3dl`, impedir autoaprobación/bypass de administradores y limitar las ramas de despliegue exclusivamente a `main`.
4. **Settings → Pages → Build and deployment:** seleccionar `GitHub Actions` como fuente.
5. **Settings → Actions → General:** mantener el permiso predeterminado de `GITHUB_TOKEN` en lectura y reservar permisos de Pages para el job `publish`.

No ejecutar un despacho de Deploy hasta tener un candidato elegible producido por una auditoría completa del SHA actual de `main` y confirmar que el preflight acepta la configuración. Incluso después del preflight, la publicación requiere la aprobación humana del Environment.

## Comandos locales útiles

```bash
npm install
npx playwright install --with-deps chromium
npm run build
npm run test:e2e
python .github/scripts/test_approval_gate.py
python .github/scripts/approval_gate.py --sha <40-character-sha> --self-test
```

El último comando valida solo el formato del payload; no prueba un comentario real ni autoriza publicar.

## Estado de despliegue durante esta implementación

No se ejecutó Deploy ni se modificó GitHub Pages, Supabase, autenticación, RLS, datos ni lógica de votación. El publicador de dos fases ya está versionado: `preflight` valida la auditoría/candidato exactos y el estado de Pages/Environment; `publish` queda condicionado a la aprobación del Environment y verifica otra vez el mismo artefacto antes de usar GitHub Pages. No hay trigger de publicación por `push`.

El estado de `main` y el de la rama de mejora deben mantenerse separados: esta rama de trabajo no se ha integrado. La configuración de branch protection, rulesets y Environment no se pudo confirmar con la conexión disponible; el preflight debe comprobarla antes de permitir una publicación.

## Actualización de auditoría — 12-12-2026

El run #94 (ID 48976864096) auditó el SHA 2b4b8b2efb7504834c967147103982123c9d24cc y finalizó con éxito. Se completaron los 22 pasos principales, con 10/10 Skills verificadas, build Vite, seis pruebas E2E, fixture Python Playwright y comprobación independiente del candidato.

Candidato #94:
- Artifact ID 16617558387; ZIP digest sha256:0dc28f741cafa3c8aef897493d7474b6bd74cea5670a0e69a967e832d0b5f1ea.
- Manifiesto SHA-256 30ebdc22cf88655dca4a3bf1240d7d40eb8d983c7fb701715a5c315aaa399699.
- Cinco archivos declarados y encontrados, incluidos los archivos ocultos; los tamaños y hashes individuales coinciden.
- Evidencia ID 16617338823; ZIP digest sha256:7f758c8f52a1f0f8c25de5ef3b10897f13b594cc403ed8247ea93bfcb27d58d3.

La revisión visual de #94 registró incumplimientos heurísticos y posibles defectos reales: contraste de texto y foco, enlaces de marca hacia #inicio sin destino, tamaños de objetivos táctiles y estructura de navegación. El adaptador Taste encontró 9 observaciones desktop y 6 mobile, sin overflow horizontal ni errores de página. El checker original de layout sigue siendo parcialmente incompatible con la estructura DOM de esta SPA. Impeccable produjo advertencias heurísticas. Ninguno de estos hallazgos fue corregido en la interfaz; requieren revisión y priorización separadas.

El run #91 falló por NameError: urllib no estaba importado en verify_uploaded_candidate.py. La importación fue corregida y la descarga/verificación volvió a pasar en #94.

## Plataforma y publicación

La API de ramas informó main.protected=false y skills-integration/bootstrap.protected=false; la consulta de rulesets del repositorio devolvió cero elementos. La lectura de branch protection clásica devolvió 403 por permisos de la integración. La configuración de Pages no pudo consultarse con la conexión disponible. Por tanto, no se puede afirmar que branch protection, required checks, Environment github-pages o la fuente de Pages estén correctamente configurados.

`deploy.yml` ya contiene los jobs `preflight` y `publish`: es un flujo manual con validación de auditoría/candidato exactos y aprobación del Environment `github-pages`. El código de publicación existe, pero no se ha ejecutado en este trabajo; no se afirma que el sitio haya sido actualizado. La aprobación de Issue #1 no forma parte del camino efectivo de publicación.

No se ha demostrado una serialización atómica entre un cambio/revocación de autorización y una publicación concurrente. El preflight repetido después de la revisión del Environment reduce la ventana de exposición, pero las pruebas unitarias no demuestran la ausencia de todas las condiciones de carrera.

record_candidate_artifact.py no forma parte del camino activo del workflow; el paso utilizado actualmente es verify_uploaded_candidate.py.


## Auditoría integral con candidato real — run #105

Fecha: 12-12-2026  
SHA auditado: `c9401bef079268f7a833d158cb40bf4f945a4c24`  
Run ID: `48985529272` · run number: `105` · attempt: `1`  
Resultado: **SUCCESS**.

### Candidato descargado y verificado

- Artifact: `pps-pages-candidate-105`; ID `16620764659`.
- Digest GitHub y descarga independiente: `sha256:0d78b4c61ca9e74dc8dfba824dee8c2f8b7f1afaab88d0d323d082dff449f104`.
- SHA-256 del manifiesto: `e58d45bfec161e9b20b44d791e1c13af676872b58375abf16417d1b5fd97431b`.
- Identidad: repositorio `rc3dl/P.P.S`, SHA `c9401bef079268f7a833d158cb40bf4f945a4c24`, run `48985529272`, attempt `1`.
- Cinco archivos declarados y cinco encontrados; nombres, tamaños y hashes individuales coinciden. Se incluye `.nojekyll`. No hay archivos extra ni faltantes.

### Evidencias

- Artifact `pps-skills-evidence-105`; ID `16621950533`.
- Digest GitHub: `sha256:0e0e6faa17f3187a7f259d6b163a435d14f2ef8814b6eb95df365fb6fef3ba83`.
- Incluye inventario de Skills, pruebas, resultados de herramientas, capturas, manifiesto, informe de verificación y `gate-simulation.json`.

### Pruebas y herramientas

- Skills: 10/10 instaladas y verificadas comparando cada archivo con el inventario SHA-256 fijado durante la instalación.
- Build Vite: correcto.
- Playwright/Chromium: correcto.
- E2E: 6/6.
- Fixture Python Playwright: correcto.
- Gate: 32 pruebas Python.
- Manifiesto: 12 pruebas Python.
- Archivo ZIP y descarga: 20 pruebas Python.
- 17 probes especializados sin errores de ejecución.
- Adaptador Taste: 9 observaciones desktop y 6 mobile; sin overflow horizontal ni errores de página. No modifica fuentes ni el DOM persistente.
- Taste consistency: 50 observaciones heurísticas desktop y 21 mobile. No todas son defectos; contraste, foco y enlaces se separan de recomendaciones estéticas.
- Impeccable: siete advertencias heurísticas de acento lateral y un advisory de fondo cuadriculado; no son bloqueadores automáticos.

### Simulación integrada del gate

`gate-simulation.json` documenta la aceptación positiva del candidato real y una aprobación sintética aislada, más 13 rechazos adversariales: SHA, digest, manifiesto, run ID, run attempt, candidato ausente, auditoría fallida, aprobación anterior a la auditoría, Skills incompletas, bloqueador pendiente, ID de artefacto manipulado, informe manipulado y revocación posterior.

La simulación volvió a descargar y verificar el ZIP real. No creó comentarios en Issue #1 ni publicó. El ZIP de evidencia usado dentro de la simulación positiva se ensambla sintéticamente con el manifiesto y el informe reales antes de subir el paquete final; no equivale a una aprobación real ni a la validación de un comentario real.

## Configuración externa pendiente del propietario

La API visible informó `main.protected=false` y ningún ruleset a nivel de repositorio. La consulta de branch protection clásica devolvió 403. Pages y Environment no pudieron verificarse. No se debe afirmar que GitHub está protegido.

Configurar manualmente antes de autorizar cualquier publicación:

1. **Settings → Rules → Rulesets → New branch ruleset**
   - Nombre: `P.P.S main protection`; Enforcement: `Active`; target: `main`.
   - Bypass list vacía.
   - Require a pull request before merging: activado; al menos 1 aprobación.
   - Dismiss stale approvals y Require conversation resolution: activados.
   - Require status checks: seleccionar ``security-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core` y `graph-explorer``.
   - Require branches to be up to date: activado.
   - Block force pushes y branch deletion: activados.
   - Incluir administradores; no conceder bypass administrativo.

2. **Settings → Environments → New environment**
   - Nombre exacto: `github-pages`.
   - Required reviewers: propietario autorizado.
   - Prevent self-review: activado.
   - Deployment branches: `Selected branches`, solo `main`.
   - Sin bypass.

3. **Settings → Pages**
   - Mantener Pages sin publicar durante esta fase.
   - Cuando exista autorización independiente, usar `GitHub Actions` como única fuente de publicación; no desplegar desde una rama.

4. **Settings → Actions → General**
   - Mantener permisos mínimos.
   - No conceder escritura a la auditoría.
   - Reservar `pages: write` e `id-token: write` exclusivamente para un futuro job protegido por el gate.

La integración actual no dispone de permisos suficientes para verificar ni modificar de forma fiable estos ajustes externos.


## Validación final del expediente — run #106

SHA final auditado: `7d6e72e95832703ab0aa74b53ea9b227e7328366`  
Run ID: `48986086819` · run number: `106` · attempt: `1`  
Resultado: **SUCCESS**.

- Node: 5/5 pruebas de integridad de Skills.
- Python: 32 pruebas del gate, 12 del manifiesto y 20 del ZIP/descarga.
- Playwright E2E: 6/6.
- Fixture Python Playwright: correcto.
- Build, Chromium y 17 probes: completados sin errores de ejecución.
- Candidate artifact ID: `16622095671`.
- Candidate ZIP digest: `sha256:0b83df2ed7da6a476bf396c0c5e953ba0d93d0974560c04ac6a71a2334365d56`.
- Manifest SHA-256: `f7eb2c2a19534d1a10c19b2d97e439bd91d2d43921ef520f1f1b84dd6dc713eb`.
- Evidence artifact ID: `16621637181`.
- Evidence ZIP digest: `sha256:569ee4aac9520e6d96b6f6c6a8bff30265b3b706c2ac21b412e03b1328b84657`.
- Simulación integrada: positiva aceptada; 13 casos adversariales rechazados; Issue #1 sin comentarios; Deploy no ejecutado.

El manifiesto y todos los cinco archivos del candidato se volvieron a comprobar independientemente. Esta auditoría valida también la actualización documental y la incorporación del test Node al workflow.


---

## Ingeniería y validación vigente — 12 de diciembre de 2026

Esta sección describe el código actual. Los runs históricos #94, #105 y #106 siguen siendo evidencia de sus respectivos SHA; no deben presentarse como prueba de que un commit posterior pasó la auditoría.

### Auditoría modular y paquete GPT-6

El workflow vigente contiene ocho jobs independientes, no existe un job monolítico `audit`:

- Los siete dominios requeridos `security-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core` y `graph-explorer` conservan sus suites completas. Las cuatro primeras necesidades independientes se ejecutan en paralelo; `skills-probes` depende de Skills y del build probado.
- `candidate-validation` solo se habilita en una auditoría `full` elegible de `main`, después del éxito de los siete dominios requeridos. Consume el `dist` verificado de `app-quality`, no reconstruye la app, y vuelve a descargar y verificar el ZIP final.
- `finalize-review` depende de todas las unidades y ejecuta `if: always()`. Recoge resultados y artefactos de cada intento, incluso con fallos, cancelaciones u omisiones, y genera el índice de evidencia, el resumen y el paquete GPT-6.
- La elegibilidad requiere tanto una auditoría completa con todas las evidencias verificadas como una simulación completa del gate aprobada. `complete_audit` no significa por sí solo `candidate_eligible`.

La ejecución #211 (SHA `3a54b467d375b7561177d11b7ad40f3d5e80b884`) terminó con todos los jobs en éxito, pero el expediente registró `complete_audit=true` y `candidate_eligible=false`: la simulación integrada del gate detectó una comparación de tipos entre el intento numérico del informe y el valor de texto del manifiesto. El candidato se bloqueó correctamente. La corrección y su regresión se incorporaron después de ese SHA; #211 se conserva únicamente como evidencia histórica.

La ejecución completa más reciente validada aquí es **#263**, run ID `49019176189`, intento `2`, SHA `5831b1214d38cbc5e9ca69135a2eb383501fa487`, evento `push` sobre `main`. El workflow terminó `success`; las seis unidades obligatorias, `candidate-validation` y `finalize-review` terminaron en éxito. El índice schema 2 y el resumen registran `complete_audit=true`, `candidate_eligible=true` y `diagnostic_only=false`. La simulación modular aceptó el candidato real descargado y verificado y rechazó ocho casos adversariales. La ejecución documenta una reejecución selectiva mixta: `app-quality`, `skills-probes` y `candidate-validation` seleccionaron el intento 2; `security-contracts`, `skills-integrity`, `kge-core` y `graph-explorer` conservaron sus productores del intento 1. Los cuatro registros copiados por el endpoint de GitHub fueron clasificados como `carried-forward`, sin alterar el job ID ni la procedencia de sus artefactos. El finalizador del intento 2 terminó con éxito, verificado por el estado terminal del run en GitHub; su propio índice se genera antes de que GitHub marque el job finalizador como completado, por lo que el campo autorreferente `finalizer.conclusion` aparece como `null` dentro del paquete. Esta evidencia pertenece únicamente a ese SHA; cualquier cambio posterior requiere su propia auditoría.

La reejecución selectiva real de #263 verificó el comportamiento contra GitHub, no solo con fixtures: el intento 2 comenzó en `2026-12-12T20:01:59Z`. Su endpoint contenía cuatro filas no seleccionadas cuyos tiempos seguían en el intento 1 (`19:56Z`); el recolector las clasificó como conservadas y retuvo los productores originales. El índice registró `attempt_metadata` (8 ejecutados en intento 1, 4 ejecutados y 4 conservados observados en intento 2), los siete productores de unidades requeridas y el candidato del intento 2. El candidato `pps-pages-candidate-263-attempt-2` (artifact ID `16636246898`, digest `sha256:4ea2bdf75c2ba1d8c0f8266b786c04e650cd984beff64e6fed125c23d9eea02a`) fue descargado otra vez y verificado; su origen `app-quality` coincide exactamente en SHA, run ID, job ID, intento, artifact ID, nombre y digest. Las cuatro regresiones de clasificación (fila copiada, fallo efectivo más nuevo, job omitido y timestamps ambiguos) pasaron en `security-contracts`; la suite modular ejecutó 26 pruebas. El workflow independiente de `actionlint` también pasó para el SHA auditado.

El primer expediente completo con candidato (#247) había detectado que el índice no vinculaba `candidate.source_app_build.run_attempt` al intento seleccionado del productor `app-quality`. La corrección posterior compara repositorio, SHA, run ID, job ID/nombre, intento, artifact ID/nombre/digest con el artefacto de rol verificado. Los runs #260 y #261 ejecutaron las regresiones nuevas y registraron el rechazo adversarial correspondiente.

El finalizador solo tiene `contents:read` y `actions:read`; no escribe Issues, cambia Settings ni publica. La revisión semántica GPT-6 permanece separada de las pruebas ejecutadas por CI y no crea una aprobación automáticamente.

### Playwright y navegadores

El proyecto usa Node.js 22; los runtimes Node.js 24 de las GitHub Actions son independientes. Python Playwright y `@playwright/test` usan la misma versión declarada y el workflow compara los ejecutables Chromium que resuelve cada cliente. Una discrepancia bloquea la auditoría.

El checkout usa 20 commits de historial para que KGE pueda observar una ventana Git mayor que un checkout superficial de un solo commit. No se presenta esa ventana como historial completo: la cobertura del adaptador documenta shallow state y referencias a padres que quedan fuera del rango.

### Skills

El instalador separa repositorios upstream por la identidad compuesta `repo@SHA`; evita reutilizar `FETCH_HEAD` de una revisión distinta. El destino de instalación es un directorio temporal dedicado y la ruta, extracción, recursos obligatorios e inventarios fijados se verifican antes de aceptar el resultado.

Los informes separan ejecución normal, ejecución con hallazgos, error, compatibilidad estructural parcial y revisión semántica pendiente. Las Skills de instrucciones no se etiquetan como ejecutadas por CI. Los scripts de Taste, Impeccable y UI UX Pro Max se ejecutan donde son compatibles; GPT-6 debe interpretar sus resultados y los recursos originales, no asumir que todos los comandos de agente se ejecutan en ChatGPT.

### Knowledge Graph Engine y Explorer

El KGE utiliza índices de identidad y adyacencia, recorridos iterativos y análisis de ciclos no recursivo. El adaptador distingue evidencia observada de inferencias; un nombre de suite o un componente no se convierte por sí mismo en validación de una capacidad. Los paquetes se validan contra su inventario, y la exportación Mermaid codifica caracteres estructurales y produce IDs estables por hash.

Graph Explorer sigue siendo una herramienta de desarrollo local independiente de la aplicación P.P.S. Incluye búsqueda en el grafo completo, alternativa textual paginada, límites de canvas, selección de nodos fuera del primer bloque, paneles de nodo/ruta/impacto/diff y un panel de ejecución declarativa.

El Execution Engine solo acepta herramientas registradas de lectura. El servidor HTTP se enlaza a loopback, valida Host/origen, método y Content-Type, limita el cuerpo JSON a 128 KiB y carga un snapshot acotado. El API local ofrece `GET /api/tools`, `POST /api/plan` y `POST /api/execute`; no acepta shell, imports dinámicos, escritura de archivos, Supabase ni acciones de Deploy. Los planes se ligan al digest del grafo y se verifican antes de ejecutar. Estos hashes aportan integridad y trazabilidad, no autorización criptográfica.

El test que falló en el run #149 no reveló un defecto del cálculo contextual: la búsqueda parcial `App` seleccionó `Application module` en vez del componente `App`. El test ahora selecciona el botón accesible exacto `App component`, comprueba `aria-current=true` y verifica `loadData` como botón del panel Impacto. El arreglo quedó validado por la suite E2E dedicada de `graph-explorer` en los runs completos #260 (SHA `e6d2ad3b51ecdf78c58dbf48ae9b2dad71584f1b`) y #261 (SHA `3265065341ae04666692c0e7452078289e35686d`).

### Gate de aprobación, ZIP y manifiesto

El gate recupera todas las páginas de comentarios del Issue y artefactos del run; si alcanza el límite duro sin agotar la colección, falla cerrado. Esto evita pasar por alto una revocación o una evidencia anterior que comparte nombre.

La extracción del ZIP comprueba con `lstat` todos los componentes existentes del destino y rechaza archivos o enlaces simbólicos, incluidos enlaces a directorios vacíos. El verificador del manifiesto rechaza raíces de candidato que atraviesen enlaces simbólicos. Los tests nuevos cubren comentarios más allá de 20 páginas, paginación de artefactos, agotamiento del límite, directorios simbólicos, destinos que son archivos y raíces simbólicas de manifiesto.

El gate sigue verificando el SHA, la identidad exacta de run/attempt, el artifact ID/digest, el paquete de evidencia, el manifiesto y el informe de candidato. La simulación sintética no es una aprobación real ni escribe comentarios en Issue #1.

### Reproducibilidad y estado externo

El repositorio no contiene un `package-lock.json` raíz versionado y el workflow usa `npm install`. El lockfile producido dentro del runner se conserva como evidencia, pero no hace que la resolución de dependencias sea reproducible entre ejecuciones. No se debe afirmar que el workflow usa `npm ci`; su adopción requiere incorporar un lockfile raíz revisado y repetir la auditoría.

La API visible informó `main.protected=false` y cero rulesets a nivel del repositorio; la consulta de protección clásica devolvió 403. La configuración de Pages y del Environment no quedó confirmada. Son límites de observación, no pruebas de que estén configurados correctamente. `deploy.yml` contiene ahora un publicador manual con preflight y Environment gate, pero no se ejecutó ni se habilitó una publicación desde esta auditoría; no se modificó Pages ni la UI pública.

## Registro de la modularización — 12-12-2026

El SHA `0475618e30d1aba79437c7140cb861b922ae47a0` es el primer estado con las correcciones inmediatas posteriores a la ejecución modular #179: el descargador ahora rechaza rutas Windows con prefijo de unidad, Playwright usa el `vite.config.js` relativo a su directorio de trabajo real y el generador GPT-6 usa `fileSha256` para no colisionar con el parámetro `sha`.

Resultados históricos ligados a sus SHA (no trasladables al HEAD posterior):

- #179, SHA `b8ba50a81e1571aa686261fa110ab2ab732581e3`: falló. `security-contracts` detectó la ruta Windows `C:/absolute`; `graph-explorer` no pudo arrancar Vite por duplicar la ruta de configuración; `finalize-review` recogió y subió los artefactos pero falló al calcular el manifiesto por una colisión de nombres. `app-quality`, `skills-integrity`, `skills-probes` y `kge-core` sí finalizaron correctamente. `candidate-validation` quedó omitido como exige el bloqueo por fallos.
- Workflow de diagnóstico #3, SHA `0475618e30d1aba79437c7140cb861b922ae47a0`: `actionlint` terminó correctamente.
- La auditoría #185, SHA `0475618e30d1aba79437c7140cb861b922ae47a0`, estaba en ejecución al iniciar esta actualización. No se declara completa ni aprobada hasta que termine y se inspeccione el paquete de evidencias.

Durante esa modularización no se cambió la UI pública, la lógica de votaciones ni Supabase. No se ejecutó Deploy ni se cambió la configuración de Pages; el estado de publicación debe interpretarse según el workflow de dos fases descrito en la sección de estado actual.

## Auditoría selectiva por impacto — rama de mejora

El workflow ahora separa la **clasificación del cambio** de la ejecución de las unidades. El job inicial `audit-scope` compara el SHA exacto del evento con la base correspondiente y genera salidas explícitas para cada unidad. La selección es conservadora y está probada en `.github/scripts/test_select_audit_scope.py`.

- Un cambio en la aplicación, sus estilos o recursos públicos activa `app-quality`; las comprobaciones visuales se incorporan cuando el cambio puede afectar la interfaz.
- Los cambios de Supabase/migraciones activan contratos de seguridad y calidad de la aplicación.
- Los cambios de KGE activan el motor y el Explorador cuando ambos dependen del código modificado; un cambio únicamente del visor no obliga a reconstruir el motor.
- Los cambios en Skills activan la integridad y las sondas que dependen de ellas.
- Los cambios en workflows, acciones, contratos de evidencia, procedencia y el propio selector amplían la selección a las seis unidades obligatorias.
- Una ruta desconocida o un diff vacío se trata como cambio de alcance completo, nunca como una exclusión automática.

Las ejecuciones de ramas y PR se etiquetan como `impact` (diagnósticas): aunque por impacto se ejecuten las seis unidades, no producen elegibilidad para publicar. La rama `main` y una ejecución manual `full` mantienen la auditoría completa y el gate de candidato. `candidate-validation` sigue exigiendo las seis unidades completas y exitosas, y consume el mismo artefacto de build verificado.

Las ejecuciones nuevas del mismo ref cancelan las anteriores para evitar acumular trabajo obsoleto. Esto no elimina validaciones del SHA vigente: la evidencia y cualquier candidato siguen ligados al SHA, run, job, intento, artifact ID y digest exactos. El workflow independiente de `actionlint` también valida pushes de ramas y PRs.

## Mejoras de eficiencia en la aplicación y herramientas

La rama de mejora separa las páginas de Votaciones y Resultados en chunks diferidos; mantiene Inicio en la carga inicial y carga el panel administrativo después de que la sesión tenga permisos. Los componentes públicos compartidos se cargan en un módulo común.

En la aplicación, las actualizaciones de sesión comparten la llamada de reclamación de invitación en curso, las verificaciones de permisos descartan resultados obsoletos y los eventos de foco/visibilidad se agrupan. El panel evita volver a cargar el directorio de participantes después de mutaciones que no lo alteran, descarta respuestas administrativas obsoletas y reutiliza índices de votos, propuestas y participantes. Las cargas de participantes relacionados se ejecutan en paralelo en lotes limitados.

Los resultados públicos se ensamblan con índices por propuesta y opción. El Explorador de grafos conserva una adyacencia de impacto calculada al indexar el snapshot, en vez de reconstruirla cada vez que se selecciona un nodo; el inventario KGE cuenta tipos y dimensiones en un solo recorrido.

## Estado operativo actualizado — 15 de diciembre de 2026

- El repositorio versiona `package-lock.json`; `.github/actions/setup-node-deps` ejecuta `npm ci --no-audit --no-fund`. Las instalaciones son por runner; la caché comparte paquetes, no `node_modules`.
- `app-build` es productor de apoyo y publica un único `dist` ligado al SHA/run/attempt. `app-quality` y `skills-probes` verifican y consumen el build exacto según el grafo del workflow.
- `security-static` y `database-contracts` son jobs físicos separados. El alias histórico/de selección `security-contracts` se expande a ambos.
- El catálogo usa unidades lógicas que no siempre equivalen uno a uno con jobs físicos; las dependencias, alias y productores se deben leer desde `.github/ci/resource-catalog.json`.
- El run #906, SHA `b3f78c21e18847e82d08fd8e2deb00aa6c354694`, completó los once jobs. App Quality informó 68/68 escenarios visuales `PASSED_CLEAN`.
- La validación SQL de CI corre en PostgreSQL efímero. No certifica que las migraciones estén aplicadas en el proyecto Supabase remoto.
- La RPC `public.admin_vote_dashboard_summary()` proporciona agregados administrativos de solo lectura según permiso efectivo de resultados. El panel utiliza una ruta paginada compatible como fallback.
- La migración `20261214183900_owner_staff_permission_center.sql` introduce permisos delegables por cuenta para Admin y Co-owner. El Centro de permisos es exclusivo del Owner; la base de datos vuelve a comprobar cada capacidad.
- El run #906 conservó una memoria visual latest-only: 65 escenarios, 261 capturas; los pares comparativos antes/después solo se retienen si la decisión sigue pendiente de revisión.
- No se ejecutó Supabase remoto ni deployment como parte de la revisión del 15/12/2026.

Los registros de #582 y #800, las mediciones del 14/12 y otras cifras históricas permanecen útiles para comparar su propio contexto, pero no deben presentarse como el estado operativo más reciente. Las propuestas de agrupación física marcadas como no implementadas deben contrastarse con el workflow y el catálogo actuales antes de retomarse.
