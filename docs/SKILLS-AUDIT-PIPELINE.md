# P.P.S · Skills, auditoría y aprobación GPT-6

## Alcance

Esta infraestructura separa tres responsabilidades:

1. GitHub Actions instala las Skills oficiales fijadas por SHA, instala Chromium, compila y ejecuta validadores deterministas y pruebas de navegador.
2. GPT-6 recupera el artefacto de evidencia desde GitHub, interpreta las instrucciones originales de las Skills, inspecciona el código del SHA auditado y emite su dictamen.
3. El control de publicación permanece deliberadamente fail-closed: `deploy.yml` no es todavía un publicador y rechaza todas las ejecuciones. Antes de habilitarlo, debe incorporarse un job de Deploy que vuelva a descargar y verificar el artefacto exacto aprobado, consuma el gate y publique sin reconstruir.

El runner no invoca a ChatGPT ni tiene acceso a esta conversación. No se utiliza Codex, Claude Code, otro agente ni una API de modelo externa.

## Workflow de auditoría

Archivo: `.github/workflows/skills-audit.yml`

Se ejecuta en push a `main`, en `pull_request` cuyo destino es `main` y mediante `workflow_dispatch`. El check de auditoría queda disponible para Rulesets/Branch protection en PR; una ejecución `pull_request` nunca puede autorizar Deploy, porque el gate solo acepta runs `main` de tipo `push` o `workflow_dispatch`.

- Node.js 22 y Python 3.12.
- Dependencias existentes del proyecto.
- Chromium de Playwright para Node y Python.
- Las diez Skills se extraen por carpetas desde seis repositorios originales fijados a commits inmutables. El instalador usa `git fetch --filter=blob:none` y `git archive` para hidratar/copiar solo los blobs de las Skills, referencias, scripts y avisos seleccionados, en lugar de hacer un checkout completo.
- Se validan nombres oficiales, recursos obligatorios y hashes SHA-256.
- Se ejecuta `npm run build`, la suite E2E existente, dos nuevos recorridos de navegación pública y validación de formularios (1440×900 y 390×844), y un fixture de navegador separado para la Skill `webapp-testing`. Los formularios reales solo se prueban con correos inválidos para verificar que el navegador no emite una petición OTP; no se autentican usuarios ni se escriben datos.
- Se ejecutan los checkers originales de Taste, los validadores y búsquedas de UI/UX Pro Max (diseño de producto, criterios UX y stack React) y el detector de Impeccable. Los hallazgos se conservan; una herramienta que haya terminado con hallazgos no se etiqueta como ausencia de problemas.
- Se genera `pps-artifact-manifest.json` dentro de `dist/`, con SHA-256 y tamaño de cada archivo del build, además del SHA auditado y el ID del run. El SHA-256 del manifiesto y el digest SHA-256 del ZIP de GitHub Actions se registran en `pages-artifact-manifest.txt` dentro del paquete de evidencia.
- Se generan reportes, capturas y un paquete de lectura GPT-6.
- El artefacto candidato `pps-pages-candidate-<run_number>` se genera cuando la compilación y las pruebas pasan y los checkers pertinentes terminan sin errores de ejecución. Los hallazgos visuales y las compatibilidades parciales se mantienen en el informe para revisión de GPT-6; **la existencia del candidato no es aprobación ni autoriza Deploy**. La aprobación semántica requiere revisar las evidencias y el SHA exacto.
- El artefacto `pps-skills-evidence-<run_number>` se conserva incluso cuando las comprobaciones fallan.

Las carpetas instaladas se mantienen en `RUNNER_TEMP/pps-skills`, nunca en el árbol versionado del proyecto. El artefacto incluye la carpeta `_temp/pps-skills`, inventarios, comprobaciones, scripts, capturas y reportes. Los dos artefactos tienen retención de 30 días.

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

1. Abrir la ejecución de `P.P.S Skills and Quality Audit` correspondiente al SHA que se desea revisar.
2. Descargar el artefacto `pps-skills-evidence-<run_number>` desde GitHub Actions.
3. Leer `GPT6-REVIEW-PACKET.md`, `gpt6-review-manifest.json`, `skills-install.json`, `skills-verification.json` y `skill-probes.json`.
4. Leer el `SKILL.md` original de cada Skill. Cargar también las referencias que ese archivo indica para la tarea (por ejemplo, `STANDARDS.md` para revisión de animaciones o `references/command.md` para Web Design Guidelines).
5. Recuperar desde GitHub el árbol y los archivos de código del repositorio en el mismo SHA auditado. El artefacto contiene el build y la evidencia de navegador; no debe tratarse como sustituto del código fuente.
6. Revisar las capturas de Chromium, los informes Playwright, los registros de consola/red, resultados de los checkers y hallazgos de UI/UX/React/animación. Separar falsos positivos justificados de bloqueadores reales y justificar cada excepción.
7. Si hay hallazgos, GPT-6 emite una lista priorizada de correcciones. Las correcciones se implementan en una nueva revisión, se vuelve a ejecutar la auditoría y se revisan las nuevas evidencias.
8. Solo tras aprobar el SHA final exacto, preparar el comentario de aprobación de Issue #1.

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

1. **Settings → Rules → Rulesets → New branch ruleset** (o **Settings → Branches** si usa la protección clásica). Apuntar a la rama `main`, activar la regla, exigir Pull Request, exigir el check `Install Skills, run specialized probes and verify Chromium`, bloquear force-push y borrado, y dejar vacía la lista de bypass ordinarios. Verificar que administradores también queden sujetos a la regla si la configuración del plan lo permite.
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
   - Require status checks: seleccionar `Install Skills, run specialized probes and verify Chromium`.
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

### Auditoría y paquete GPT-6

`.github/workflows/skills-audit.yml` mantiene dos jobs separados:

- `audit`: instala y verifica diez Skills fijadas por SHA; ejecuta build Vite sin modificar el sitio público; ejecuta E2E Playwright, el flujo Python Playwright original y probes de herramientas; valida el KGE, genera el snapshot y compila/prueba Graph Explorer.
- `finalize-review`: depende del resultado terminal de `audit` y corre con `if: always()`. Descarga `pps-skills-evidence-<run_number>`, vuelve a consultar por API el run, jobs y artefactos paginados, y publica `pps-gpt6-review-packet-<run_number>`.

El finalizador solo tiene `contents:read` y `actions:read`; no escribe Issues, no cambia Settings y no publica. El artefacto bruto de evidencia se conserva aunque una prueba falle para que el error pueda investigarse. El paquete final diferencia build generado, build probado, auditoría completa, candidato verificado, candidato elegible, aprobación y autorización de publicación. No marca una aprobación de GPT-6: la revisión semántica permanece pendiente hasta que el modelo lea el paquete y las fuentes originales.

El finalizador conoce la conclusión del job de auditoría, pero el workflow completo sigue en progreso mientras carga el paquete final. La conclusión global debe comprobarse en GitHub antes de tratar la auditoría como terminada.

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

El test que falló en el run #149 no reveló un defecto del cálculo contextual: la búsqueda parcial `App` seleccionó `Application module` en vez del componente `App`. La captura E2E mostró ese nodo seleccionado y cero relaciones, que era el resultado correcto para el nodo equivocado. El test ahora selecciona el botón accesible exacto `App component`, comprueba `aria-current=true` y verifica `loadData` como botón del panel Impacto. La nueva ejecución de auditoría del SHA posterior debe confirmar este arreglo; no se considera validado hasta que el run termine con éxito.

### Gate de aprobación, ZIP y manifiesto

El gate recupera todas las páginas de comentarios del Issue y artefactos del run; si alcanza el límite duro sin agotar la colección, falla cerrado. Esto evita pasar por alto una revocación o una evidencia anterior que comparte nombre.

La extracción del ZIP comprueba con `lstat` todos los componentes existentes del destino y rechaza archivos o enlaces simbólicos, incluidos enlaces a directorios vacíos. El verificador del manifiesto rechaza raíces de candidato que atraviesen enlaces simbólicos. Los tests nuevos cubren comentarios más allá de 20 páginas, paginación de artefactos, agotamiento del límite, directorios simbólicos, destinos que son archivos y raíces simbólicas de manifiesto.

El gate sigue verificando el SHA, la identidad exacta de run/attempt, el artifact ID/digest, el paquete de evidencia, el manifiesto y el informe de candidato. La simulación sintética no es una aprobación real ni escribe comentarios en Issue #1.

### Reproducibilidad y estado externo

El repositorio no contiene un `package-lock.json` raíz versionado y el workflow usa `npm install`. El lockfile producido dentro del runner se conserva como evidencia, pero no hace que la resolución de dependencias sea reproducible entre ejecuciones. No se debe afirmar que el workflow usa `npm ci`; su adopción requiere incorporar un lockfile raíz revisado y repetir la auditoría.

La API visible ha informado `main.protected=false` y cero rulesets a nivel del repositorio. La consulta de protección clásica devolvió 403; Pages y el Environment no pudieron verificarse. Son límites de observación, no señales de que estén configurados correctamente. `deploy.yml` permanece como interlock fail-closed; no se habilitó publicación, no se modificó Pages, no se escribió en Issue #1 y la UI pública quedó fuera del alcance de esta auditoría.
