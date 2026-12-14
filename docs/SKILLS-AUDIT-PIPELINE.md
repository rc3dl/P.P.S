# P.P.S · Skills, auditoría y aprobación GPT-6

## Alcance

Esta infraestructura separa tres responsabilidades:

1. GitHub Actions instala las Skills oficiales fijadas por SHA, instala Chromium, compila y ejecuta validadores deterministas y pruebas de navegador.
2. GPT-6 recupera el artefacto de evidencia desde GitHub, interpreta las instrucciones originales de las Skills, inspecciona el código del SHA auditado y emite su dictamen.
3. El control de publicación permanece deliberadamente fail-closed: `deploy.yml` no es todavía un publicador y rechaza todas las ejecuciones. Antes de habilitarlo, debe incorporarse un job de Deploy que vuelva a descargar y verificar el artefacto exacto aprobado, consuma el gate y publique sin reconstruir.

El runner no invoca a ChatGPT ni tiene acceso a esta conversación. No se utiliza Codex, Claude Code, otro agente ni una API de modelo externa.

## Workflow de auditoría

Archivo: `.github/workflows/skills-audit.yml`

La arquitectura vigente es modular y sustituye el diseño anterior de un único job. Los identificadores de job son estables y las unidades sin dependencias se ejecutan en paralelo:

```mermaid
flowchart TD
  SC[security-contracts] --> CV[candidate-validation]
  SI[skills-integrity] --> SP[skills-probes]
  AQ[app-quality] --> SP
  SI --> CV
  AQ --> CV
  SP --> CV
  KG[kge-core] --> CV
  GE[graph-explorer] --> CV
  SC --> FR[finalize-review]
  SI --> FR
  AQ --> FR
  SP --> FR
  KG --> FR
  GE --> FR
  CV --> FR
```

- `security-contracts`: ejecuta `test-skill-integrity.mjs`, pruebas del gate, manifiestos, ZIP, contratos de intentos/artefactos y una lectura real del Deploy gate que debe rechazar el SHA sin aprobación. No escribe en Issue #1.
- `skills-integrity`: instala las diez Skills desde identidades y SHA fijados en `RUNNER_TEMP/pps-skills`, valida el contenido original e inventarios, y publica `pps-skills-bundle-<run_number>-attempt-<attempt>`.
- `app-quality`: conserva `npm install` (el repositorio no tiene `package-lock.json` raíz), Node.js 22, Chromium, `npm run build` y `npm run test:e2e`. Publica el directorio `dist` exacto que superó el build/E2E como `pps-app-dist-<run_number>-attempt-<attempt>`.
- `skills-probes`: depende únicamente de `skills-integrity` y `app-quality`. Descarga y verifica ambos artefactos exactos, conserva Python Playwright 1.65.2, comprueba que Node/Python resuelven el mismo Chromium, exporta `CHROME_PATH`, ejecuta el flujo original de `webapp-testing` y las probes visuales.
- `kge-core`: ejecuta la suite completa `npm run kge:test`, crea el snapshot con SHA/run/attempt y publica `pps-knowledge-graph-<run_id>-<attempt>`.
- `graph-explorer`: independiente de `kge-core`; valida sintaxis E2E, prueba servidor local y Execution Engine, construye Graph Explorer y ejecuta su Playwright dedicado. Conserva capturas, trazas e informes.
- `candidate-validation`: solo corre cuando los seis jobs obligatorios han terminado con éxito, en `main`, y para una ejecución completa `full` de tipo `push` o `workflow_dispatch`. Descarga el `dist` de `app-quality`; no reconstruye la aplicación. El manifiesto schema 2 liga el productor candidato y `source_app_build` al productor seleccionado de `app-quality`: repositorio, SHA, run ID, job ID/nombre, `run_attempt`, ID/nombre/digest del artefacto `app-dist`. El índice vuelve a comparar esos campos con el artefacto de rol verificado; el intento de App Quality puede diferir del de Candidate Validation, pero no puede sustituirse independientemente. Después sube el ZIP y vuelve a descargarlo para verificarlo.
- `finalize-review`: declara dependencia de todas las unidades y usa `if: always()`. Consolida evidencia incluso si un job falla, se cancela, queda omitido o no tiene artefacto; no transforma un resultado ausente en éxito. Como el finalizador no puede consultar su propio estado terminal antes de terminar, su fila dentro del paquete refleja el estado observado durante la recolección; la conclusión terminal del propio job se confirma en la página/API del workflow run. Los demás jobs se registran con su resultado terminal observado.

### Selector de suites

`workflow_dispatch` ofrece `full`, `security-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core` y `graph-explorer`.

- `full` ejecuta las seis unidades obligatorias y habilita `candidate-validation` solo si todas pasan.
- `skills-probes` incluye automáticamente sus prerrequisitos `skills-integrity` y `app-quality`.
- Las demás suites ejecutan la unidad seleccionada. No se ejecutan unidades no requeridas y el finalizador las registra como omitidas/no disponibles.
- Toda suite parcial es diagnóstica. No puede crear candidato, producir una aprobación ni satisfacer el Deploy gate.
- `push` y `pull_request` ejecutan la cobertura completa. Un PR nunca es candidato aprobable: la elegibilidad exige `refs/heads/main` y un evento permitido.
- Una falla en KGE, Graph Explorer o una unidad independiente no detiene las pruebas de las demás. Sí bloquea el candidato final.

### Contrato de evidencias y reejecución selectiva

Cada unidad publica `pps-evidence-<job>-<run_number>-attempt-<attempt>`. Su `artifact-provenance.json` registra repositorio, SHA, run ID, número, attempt productor, ID/nombre del job, suite, rol, artefacto, fecha de creación e inventario SHA-256. El finalizador vuelve a enumerar los artefactos del run, comprueba su ID/digest y descarga cada ZIP para validar el inventario, rutas, enlaces simbólicos, nombres duplicados y contenido.

Los artefactos de rol conservan sus nombres específicos: Skills, `dist` probado y snapshot KGE. El candidato mantiene compatibilidad con `pps-pages-candidate-<run_number>` en el intento 1 y añade `-attempt-<N>` en los siguientes. Los paquetes agregados usan `pps-skills-evidence-<run_number>` y `pps-gpt6-review-packet-<run_number>`, con sufijo de intento para reejecuciones del finalizador.

GitHub puede repetir en la respuesta de un intento filas de jobs no seleccionados que conservan `started_at` y `completed_at` del intento anterior, incluso si cambia el ID observado. El recolector consulta `run_started_at` de cada intento y marca como ejecución efectiva solo una fila cuyo inicio o finalización cae dentro de ese intento. Si ambos tiempos preceden al inicio, la fila se registra como `carried-forward` y no sustituye al productor real. Si faltan tiempos para clasificarla, se falla cerrado. El índice registra `attempt_metadata`, `carried_forward_jobs` y el historial de ejecuciones efectivas. Los artefactos conservados se verifican contra el job ID y `run_attempt` originales de su procedencia, no contra el ID de una fila copiada. Todos los artefactos deben compartir repositorio, SHA y run ID; los intentos productores pueden diferir. Si un job se ejecuta de nuevo y falla, ese fallo más reciente reemplaza el éxito anterior. Un job realmente omitido, cancelado, ausente o sin artefacto no se interpreta como aprobado. No se combinan evidencias de runs diferentes.

El finalizador produce `audit-evidence-index.json`, `collection-summary.json`, el expediente `GPT6-REVIEW-PACKET.md` y `gpt6-review-manifest.json`. El índice schema 2 registra jobs, pasos, conclusiones, intentos, artefactos y digests, productores de artefactos de rol, candidato y elegibilidad. El gate exige ese índice, los seis jobs y los artefactos requeridos, el paquete GPT-6 del último intento del finalizador y el candidato exacto. Un paquete histórico o artefacto de nombre similar no basta.

### Reproducibilidad y límites

Se conservan Node.js 22, Python 3.12, Playwright 1.65.2, las acciones fijadas por SHA, Chromium compartido, checkout con 20 commits y `npm install`. No se añadió un lockfile artificial ni se cambió a `npm ci`. La sintaxis del workflow se valida en el workflow independiente `.github/workflows/audit-workflow-lint.yml` con actionlint.

## Skills y forma de uso

El inventario de origen es `.github/skills/manifest.json`. Los commits no se resuelven dinámicamente en tiempo de ejecución: cada repositorio está fijado por SHA.

Los nombres `taste` y `react-best-practices` solicitados originalmente son etiquetas descriptivas; los nombres oficiales que declara el frontmatter son `design-taste-frontend` y `vercel-react-best-practices`. No se reescriben los `SKILL.md`.

Las Skills que contienen únicamente instrucciones se entregan a GPT-6 para lectura y revisión; no se afirman como ejecutadas por el runner. Las herramientas ejecutables que sí se invocan quedan registradas individualmente en `skill-probes.json`, con comando, tiempos, exit code, stdout, stderr y estado.


## Compatibilidad observada en el proyecto P.P.S.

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

**Estado actual: interlock fail-closed. No es todavía un publicador protegido.**

- Solo tiene trigger `workflow_dispatch`; no tiene trigger `push`.
- Tiene únicamente `contents: read`.
- No solicita `pages: write` ni `id-token: write`.
- No construye la aplicación, no sube un Pages artifact y no ejecuta `actions/deploy-pages`.
- Su único job imprime `BLOCKED` y termina con error. No puede publicar aunque se invoque manualmente.

El contrato de autorización está implementado en `.github/scripts/approval_gate.py` y probado por `test_approval_gate.py`:

- Lee comentarios de Issue #1 con identidad autenticada de GitHub y considera solo los marcadores escritos por `rc3dl`.
- Exige `<!-- GPT6_APPROVAL_V1 -->`, SHA completo, lista exacta de diez Skills, diez revisiones, cinco áreas, cero bloqueadores, reviewer declarado, URL canónica, digest SHA-256 del candidato y SHA-256 del manifiesto.
- Comprueba que el run referenciado sea el workflow correcto, para `main` y el SHA exacto, esté completado con `success`, sea posterior a la aprobación y conserve los artefactos esperados.
- Compara el digest GitHub del artefacto candidato con el valor declarado en la aprobación.
- La última acción marcada por el propietario prevalece: una revocación posterior invalida la aprobación anterior.
- El comentario `reviewer: "ChatGPT GPT-6"` es una declaración del dictamen, no una firma criptográfica del modelo.

La auditoría construye `pps-artifact-manifest.json` dentro de `dist/`, sube el candidato con archivos ocultos incluidos y luego `verify_uploaded_candidate.py` vuelve a descargar el ZIP real desde GitHub. `verify_candidate_archive.py` compara el digest del ZIP, valida rutas, SHA de código, ID del run, SHA del manifiesto, inventario exacto de archivos y hashes de cada archivo. El informe `candidate-verification.json` registra el resultado.

El gate descarga también el ZIP de evidencia y verifica su digest GitHub, el registro `pages-artifact-manifest.txt` y `candidate-verification.json`: SHA, run ID, artifact ID/nombre, digest del candidato, hash del manifiesto y estado `verified` deben coincidir. El auditor descarga por separado el ZIP candidato y comprueba cada archivo contra el manifiesto. **El futuro job de Deploy deberá volver a descargar ese mismo candidato del run aprobado y ejecutar otra vez `verify_candidate_archive.py` justo antes de transferirlo a Pages.** El workflow actual permanece deshabilitado, por lo que esa segunda verificación dentro de un publicador aún no existe ni se afirma como implementada.

Las pruebas positivas integradas simulan un payload y respuestas de GitHub sin crear un comentario real ni publicar. Las pruebas negativas cubren identidad, SHA, estados de revisión, bloqueadores, auditoría, digest, artefactos y revocación. La prueba remota de Actions confirma que Issue #1 sin aprobación devuelve `BLOCKED`.

### Esquema que GPT-6 debe registrar en Issue #1

El comentario debe contener el marcador `<!-- GPT6_APPROVAL_V1 -->` y un bloque JSON con el esquema descrito en el Issue. `report` debe ser el URL de la ejecución de auditoría que GPT-6 descargó y revisó. El comentario solo puede emitirse después de que GPT-6 haya leído el artefacto y los archivos del SHA exacto. No emitirlo cuando una Skill o área no se ha revisado, una prueba falla o queda un bloqueador.

La propiedad `reviewer` es una declaración de procedencia en el dictamen. GitHub autentica la cuenta propietaria que publica el comentario; GitHub no firma criptográficamente que el texto del dictamen haya sido producido por el modelo GPT-6. La validación de identidad se obtiene de la cuenta autora `rc3dl`, no de esa cadena.

## Limitaciones de seguridad de plataforma que requieren configuración del propietario

El control de workflow comprueba el único publicador Pages que existe en el código, y no publica en push. Sin embargo, el control de un archivo YAML no puede protegerse de un administrador que cambie o elimine el propio control en una nueva revisión de `main`.

Durante la implementación, la conexión pudo leer la colección de rulesets y devolvió una lista vacía, pero no tuvo permiso para leer el endpoint de branch protection de `main` (403); tampoco se pudo verificar la configuración del Environment `github-pages`. Por lo tanto, no se afirma que las protecciones de plataforma estén activadas.

Antes de habilitar una publicación real, el propietario debe completar estos pasos en la interfaz de GitHub:

1. **Settings → Rules → Rulesets → New branch ruleset** (o **Settings → Branches** si usa la protección clásica). Apuntar a la rama `main`, activar la regla, exigir Pull Request, exigir el check ``security-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core` y `graph-explorer``, bloquear force-push y borrado, y dejar vacía la lista de bypass ordinarios. Verificar que administradores también queden sujetos a la regla si la configuración del plan lo permite.
2. **Protección de workflows:** añadir un segundo reviewer de confianza mediante CODEOWNERS para `.github/workflows/**`, `.github/scripts/**` y `.github/skills/**`. No inventar el usuario: debe ser una cuenta real y distinta de la del propietario. Exigir esa revisión en el ruleset. Si no existe un segundo revisor disponible, documentar que no hay independencia frente a cambios maliciosos del propietario.
3. **Settings → Environments → github-pages:** crear o abrir el Environment, exigir revisores cuando el plan lo permita, impedir autoaprobación, y limitar las ramas de despliegue a `main`. Si GitHub no ofrece required reviewers en el plan actual, dejarlo explícito como limitación.
4. **Settings → Pages → Build and deployment:** seleccionar `GitHub Actions` como fuente. No usar publicación desde una rama o carpeta.
5. **Settings → Actions → General:** dejar los permisos predeterminados del `GITHUB_TOKEN` en lectura y comprobar que ningún workflow reciba permisos de Pages salvo el publicador futuro después de la aprobación.

Al terminar, volver a consultar el ruleset, branch protection, Environment y Pages. La API conectada devolvió cero rulesets, 403 al leer branch protection y no permitió leer Environment/Pages; por ello no se puede confirmar ninguno de esos ajustes desde esta sesión.

No se debe habilitar un Deploy real hasta completar esa configuración de plataforma y volver a ejecutar una auditoría sobre el SHA de `main`.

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

No se ejecutó Deploy ni se modificó Supabase, autenticación, RLS, datos ni lógica de votación. La infraestructura está integrada en `main` mediante el PR #2 y las correcciones posteriores. El inventario de `.github/workflows` devuelve exactamente dos archivos: `skills-audit.yml` y `deploy.yml`. El primero solo instala/audita y tiene permisos de lectura; el segundo permanece bloqueado con un job que rechaza la publicación. No hay otro workflow de Pages detectado en ese directorio. La conexión devuelve cero rulesets, pero el endpoint de protección de `main` devuelve 403 y no se puede leer el Environment `github-pages`; por tanto la protección de rama queda inaccesible y la configuración del Environment no verificada. El propietario debe configurarlos manualmente antes de habilitar publicación. La rama de trabajo autorizada es `main`.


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

deploy.yml sigue siendo un interlock que falla siempre, con workflow_dispatch y solo contents:read. No hay job de publicación ni reconstrucción durante Deploy; tampoco existe todavía un publicador protegido que recupere el candidato aprobado. El Issue #1 continúa sin comentarios de aprobación. No se ha publicado ni habilitado Pages.

No se ha demostrado una serialización atómica entre una revocación y una publicación concurrente. La prueba de revocación unitaria no demuestra una condición de carrera real; esa garantía queda pendiente mientras Deploy siga bloqueado.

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

- Las seis unidades obligatorias `security-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core` y `graph-explorer` conservan sus suites completas. Las cuatro primeras necesidades independientes se ejecutan en paralelo; `skills-probes` depende de Skills y del build probado.
- `candidate-validation` solo se habilita en una auditoría `full` elegible de `main`, después del éxito de las seis unidades. Consume el `dist` verificado de `app-quality`, no reconstruye la app, y vuelve a descargar y verificar el ZIP final.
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

La API visible ha informado `main.protected=false` y cero rulesets a nivel del repositorio. La consulta de protección clásica devolvió 403; Pages y el Environment no pudieron verificarse. Son límites de observación, no señales de que estén configurados correctamente. `deploy.yml` permanece como interlock fail-closed; no se habilitó publicación, no se modificó Pages, no se escribió en Issue #1 y la UI pública quedó fuera del alcance de esta auditoría.

## Registro de la modularización — 12-12-2026

El SHA `0475618e30d1aba79437c7140cb861b922ae47a0` es el primer estado con las correcciones inmediatas posteriores a la ejecución modular #179: el descargador ahora rechaza rutas Windows con prefijo de unidad, Playwright usa el `vite.config.js` relativo a su directorio de trabajo real y el generador GPT-6 usa `fileSha256` para no colisionar con el parámetro `sha`.

Resultados históricos ligados a sus SHA (no trasladables al HEAD posterior):

- #179, SHA `b8ba50a81e1571aa686261fa110ab2ab732581e3`: falló. `security-contracts` detectó la ruta Windows `C:/absolute`; `graph-explorer` no pudo arrancar Vite por duplicar la ruta de configuración; `finalize-review` recogió y subió los artefactos pero falló al calcular el manifiesto por una colisión de nombres. `app-quality`, `skills-integrity`, `skills-probes` y `kge-core` sí finalizaron correctamente. `candidate-validation` quedó omitido como exige el bloqueo por fallos.
- Workflow de diagnóstico #3, SHA `0475618e30d1aba79437c7140cb861b922ae47a0`: `actionlint` terminó correctamente.
- La auditoría #185, SHA `0475618e30d1aba79437c7140cb861b922ae47a0`, estaba en ejecución al iniciar esta actualización. No se declara completa ni aprobada hasta que termine y se inspeccione el paquete de evidencias.

Durante esta modularización no se cambió la UI pública, la lógica de votaciones ni Supabase. Issue #1 no recibió comentarios, no se cambió la configuración de Pages y `deploy.yml` continúa como interlock fail-closed deshabilitado.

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

**Límites actuales que siguen pendientes:** el repositorio todavía no incluye un `package-lock.json` raíz, por lo que `npm install` no es completamente reproducible entre ejecuciones. La preparación Node/npm de los jobs de aplicación, Skills Probes, KGE y Graph Explorer está centralizada en `.github/actions/setup-node-deps`, que reutiliza la caché de paquetes npm sin cambiar la resolución de dependencias ni presentarla como reproducible. La rama incorpora ahora `public.admin_vote_dashboard_summary()` como RPC de solo lectura, con `SECURITY INVOKER`, comprobación de Owner, `search_path` vacío y permisos restringidos; el panel usa sus agregados exactos cuando la función existe y dispone de un fallback paginado compatible mientras la migración no se aplique. La cola de revisión consulta 100 votos por página y carga los nombres de esos votantes; las estadísticas no dependen de los registros de la página. La exportación recupera todas las filas por lotes limitados y comprueba el total antes y después, por lo que no se sustituye un historial completo por una muestra truncada.

La migración `supabase/migrations/20261214000100_admin_vote_dashboard_summary_rpc.sql` y su contrato de seguridad son únicamente archivos de esta rama. **No se ejecutó SQL ni se modificó el proyecto Supabase desplegado.** Hasta que el propietario aplique y valide esa migración por separado, el código seguirá usando el fallback de lectura existente.
