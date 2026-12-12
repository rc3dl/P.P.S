# P.P.S · Skills, auditoría y aprobación GPT-6

## Alcance

Esta infraestructura separa tres responsabilidades:

1. GitHub Actions instala las Skills oficiales fijadas por SHA, instala Chromium, compila y ejecuta validadores deterministas y pruebas de navegador.
2. GPT-6 recupera el artefacto de evidencia desde GitHub, interpreta las instrucciones originales de las Skills, inspecciona el código del SHA auditado y emite su dictamen.
3. El workflow de publicación valida que el propietario haya registrado una aprobación estructurada para el mismo SHA y para un run de auditoría satisfactorio. Después descarga el artefacto `dist` exacto que fue probado; no vuelve a compilar otra revisión.

El runner no invoca a ChatGPT ni tiene acceso a esta conversación. No se utiliza Codex, Claude Code, otro agente ni una API de modelo externa.

## Workflow de auditoría

Archivo: `.github/workflows/skills-audit.yml`

Se ejecuta en push a `main`, push a `skills-integration/bootstrap` y `workflow_dispatch`.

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

La ejecución de Skills del SHA `4e60441f3a4f91437fbab96d7b1308f176611a04` (workflow run #29) terminó correctamente en GitHub Actions: instalación 10/10, verificación 10/10, build, Playwright E2E, fixture Python de `webapp-testing`, checkers de diseño y carga de los artefactos de evidencia y candidato Pages.

La compatibilidad no es uniforme:

- `design-taste-frontend`: `copy-lint` y `consistency` se ejecutan. `consistency` encontró alertas de navegación/CTA, contraste, foco y targets táctiles, además de reglas estéticas de la Skill. Esos hallazgos necesitan interpretación de GPT-6 frente al diseño real y los criterios WCAG; no deben aceptarse ciegamente ni descartarse.
- `design-taste-frontend` `assets/layout/check.mjs`: **compatibilidad parcial**. Chromium arranca, pero la utilidad espera un contenedor `.wrap` y una estructura de secciones propia de sus plantillas; P.P.S usa una SPA React con otra estructura y el checker termina intentando acceder a `sections.map`. La limitación queda registrada y no se declara como auditoría de layout completa.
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

## Aprobación obligatoria y Deploy

Workflow: `.github/workflows/deploy.yml`

- No tiene trigger `push`; es exclusivamente `workflow_dispatch`.
- Solo continúa cuando se ejecuta desde `main`.
- Lee los comentarios de Issue #1 usando el token de GitHub con permisos de lectura de Issues y Actions.
- Exige marcador `<!-- GPT6_APPROVAL_V1 -->` publicado por `rc3dl`.
- Exige SHA completo exacto, los diez identificadores oficiales, diez revisiones individuales aprobadas, cinco áreas aprobadas, reviewer declarado `ChatGPT GPT-6`, cero bloqueadores, URL canónica del run y un comentario posterior a la finalización de la auditoría.
- Comprueba que el run referenciado corresponda al workflow y SHA exactos, a `main`, tenga conclusión `success` y conserve tanto el artefacto de evidencia como el candidato Pages. Exige el digest SHA-256 del ZIP candidato y el SHA-256 del manifiesto interno; la descarga se debe verificar contra ese manifiesto antes de transferir el contenido a Pages.
- Un comentario posterior `<!-- GPT6_REVOKE_V1 -->` revoca la aprobación anterior.
- La publicación protegida debe descargar el artefacto Pages exacto del run aprobado y verificar todos los archivos contra `pps-artifact-manifest.json`. No crea otro build. En el estado actual el workflow Pages permanece deliberadamente deshabilitado mientras se termina la prueba integrada del nuevo contrato de digest y se configuran las protecciones de plataforma.
- El deploy vuelve a comprobar la aprobación y que `main` no se haya movido antes de publicar.
- Todos los runs de Deploy comparten un grupo de concurrencia sin cancelación para evitar publicaciones simultáneas.

La prueba positiva unitaria simula un payload completo y una ejecución/artefactos satisfactorios sin desplegar nada. Las pruebas negativas cubren SHA, autor, lista de Skills, áreas de auditoría, estados de revisión, bloqueadores, artefacto ausente, digest incorrecto, manifiesto ausente, conclusión fallida, SHA de auditoría incorrecto, aprobación anterior a la auditoría y revocación posterior. El self-test local valida el contrato del payload, no una aprobación remota ni un comentario real de Issue #1.

### Esquema que GPT-6 debe registrar en Issue #1

El comentario debe contener el marcador `<!-- GPT6_APPROVAL_V1 -->` y un bloque JSON con el esquema descrito en el Issue. `report` debe ser el URL de la ejecución de auditoría que GPT-6 descargó y revisó. El comentario solo puede emitirse después de que GPT-6 haya leído el artefacto y los archivos del SHA exacto. No emitirlo cuando una Skill o área no se ha revisado, una prueba falla o queda un bloqueador.

La propiedad `reviewer` es una declaración de procedencia en el dictamen. GitHub autentica la cuenta propietaria que publica el comentario; GitHub no firma criptográficamente que el texto del dictamen haya sido producido por el modelo GPT-6. La validación de identidad se obtiene de la cuenta autora `rc3dl`, no de esa cadena.

## Limitaciones de seguridad de plataforma que requieren configuración del propietario

El control de workflow comprueba el único publicador Pages que existe en el código, y no publica en push. Sin embargo, el control de un archivo YAML no puede protegerse de un administrador que cambie o elimine el propio control en una nueva revisión de `main`.

Durante la implementación, la conexión pudo leer la colección de rulesets y devolvió una lista vacía, pero no tuvo permiso para leer el endpoint de branch protection de `main` (403); tampoco se pudo verificar la configuración del Environment `github-pages`. Por lo tanto, no se afirma que las protecciones de plataforma estén activadas.

Antes de habilitar una publicación real, el propietario debe configurar en GitHub Settings una regla para `main` que requiera Pull Request y los checks obligatorios de auditoría, prohíba force-push y borrado, y no conceda un bypass ordinario a cambios de workflows de publicación. Añadir un segundo reviewer de confianza para revisar los archivos `.github/**` mejora la protección frente a cambios en el gate. El entorno `github-pages` debe revisarse y restringirse según la política del repositorio.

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

No se ejecutó Deploy ni se modificó Supabase, autenticación, RLS, datos ni la lógica de votación. La infraestructura fue integrada en `main` mediante el PR #2. El workflow Pages en `main` está deshabilitado de forma fail-closed y no tiene trigger `push`, permisos Pages ni acción de publicación. En esta sesión, las herramientas conectadas no exponen operaciones de lectura/escritura para branch protection, rulesets ni Environment protection; por ello el estado actual de esas protecciones queda **no verificado**, no se asume que estén activas ni ausentes. Deben comprobarse manualmente en GitHub Settings antes de activar un Deploy real. La rama de trabajo es `skills-integration/bootstrap`.
