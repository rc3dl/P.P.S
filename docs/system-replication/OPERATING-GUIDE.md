# Guía operativa — cómo se usa y cómo funciona el sistema fuente

**Estado: INACTIVO.** Esta guía solo se carga después de activar la capacidad de exportación según OWNER-ACTIVATION.md. Describe el comportamiento real del snapshot P.P.S.; los comandos son ejemplos de la fuente, no una receta que se copie sin adaptar al destino.

## 1. Orden de operación del agente

El ciclo real tiene responsabilidades separadas:

1. El propietario define el objetivo y los límites.
2. El agente inspecciona repositorio, rama, SHA y cambios previos.
3. El manifiesto y el router ofrecen Skills y flujos candidatos.
4. El instalador descarga los originales desde commits upstream fijados.
5. El verificador compara inventarios, recursos y hashes.
6. El planificador selecciona Skills y secuencia de pasos; no ejecuta su contenido.
7. El agente lee los archivos originales, interpreta pertinencia, aplica el método y registra sus decisiones.
8. CI ejecuta pruebas y probes deterministas, compila y produce artifacts.
9. Los recolectores verifican procedencia y consolidan evidencia por job/attempt.
10. El agente revisa el paquete final, diferencia éxito de elegibilidad de candidato y registra lo pendiente.

La IA no se ejecuta dentro de GitHub Actions. CI y modelo colaboran mediante artifacts; CI no toma decisiones semánticas por sí sola.

## 2. Fuentes de verdad

| Necesidad | Archivo autoritativo |
|---|---|
| Skills activas, fuentes, pins y recursos | .github/skills/manifest.json |
| Triggers, dominios, fallback y recetas A–D | .github/skills/task-routing.json |
| Contratos de probes de Skills | manifest.json: static_probe_policy y static_probe_contracts |
| Recursos, unidades lógicas, alias y dependencias | .github/ci/resource-catalog.json |
| Jobs físicos y sus dependencias reales | .github/workflows/skills-audit.yml |
| Lint de workflows | .github/workflows/audit-workflow-lint.yml |
| Preflight/publicación P.P.S. | .github/workflows/deploy.yml |
| Superficies visuales del producto | .github/quality/visual-surface-registry.json |
| Memoria y validación de baselines | .github/scripts/visual-baseline-memory.mjs y scripts build/persist |
| Knowledge Graph | tools/knowledge-graph/ y docs/knowledge-graph/ |

No uses README, un reporte histórico o un alias como única fuente para decidir qué se ejecuta.

## 3. Los cuatro flujos de composición

El router declara cuatro recetas ordenadas. No son workflows de GitHub Actions ni se ejecutan automáticamente como un único comando; el planificador elige una o varias según los triggers y el agente valida semánticamente cada selección.

| ID | Nombre | Propósito | Pasos |
|---|---|---|---:|
| A | Build Something New | Crear una superficie nueva y comparar/probar su dirección | 5 |
| B | Fix an Existing App | Auditar movimiento existente, proponer/corregir y medir | 5 |
| C | Build for Mobile | Elegir capacidades, implementar gestos y validar mobile/performance | 4 |
| D | Polish Your Product | Auditoría y refinamiento visual/de interacción de todo el producto | 12 |

Las secuencias exactas, dependencias, conflictos, precondiciones, inputs/outputs, pruebas y gates humanos están en `.github/skills/task-routing.json`. Lee ese archivo al preparar cada plan; no dupliques su contenido como una segunda fuente de verdad. El Flow D runner actual es específico de P.P.S.; no es una implementación genérica de las doce etapas.

## 4. Instalar y verificar Skills en la fuente

Requisitos del instalador: Node.js, Git, tar y acceso a los repositorios upstream fijados. El instalador acepta tres argumentos posicionales:

- ruta de manifiesto;
- ruta de destino temporal;
- ruta del inventario de instalación.

**Advertencia:** la herramienta borra y recrea el destino antes de instalar. Su guard de seguridad solo admite un directorio llamado pps-skills directamente bajo RUNNER_TEMP, sin solaparse con el workspace. No apuntes a una carpeta de usuario ni a datos existentes.

Ejemplo controlado en Bash:

```bash
export RUNNER_TEMP="$(mktemp -d)"
mkdir -p "$RUNNER_TEMP"
node .github/scripts/install-skills.mjs \
  .github/skills/manifest.json \
  "$RUNNER_TEMP/pps-skills" \
  artifacts/skills-audit/skills-install.json

node .github/scripts/verify-skills.mjs
export SKILLS_ROOT="$RUNNER_TEMP/pps-skills"
```

El instalador:
- valida IDs, repositorios, SHA completos y rutas seguras;
- obtiene cada commit upstream con fetch superficial/filtrado;
- comprueba que FETCH_HEAD coincide exactamente con el SHA fijado;
- extrae solo la ruta declarada para cada Skill;
- rechaza enlaces simbólicos y archivos no regulares;
- calcula SHA-256 de cada archivo y escribe SOURCE.json;
- recoge archivos raíz upstream declarados por repository_files.

El verificador exige SKILL.md, comprueba el name del frontmatter, required_paths, repositorio/commit/ruta y compara el inventario SHA-256. Su reporte es artifacts/skills-audit/skills-verification.json. Que la instalación pase no significa que el agente haya leído o aplicado las Skills.

## 5. Crear un plan de tarea

```bash
node .github/scripts/plan-task-skills.mjs \
  --task-file <descripcion-de-tarea.md> \
  --skills-root "$SKILLS_ROOT" \
  --out artifacts/skills-audit/task-plan.json
```

El planificador valida que cada Skill del manifiesto aparezca exactamente una vez en el router; valida dependencias, orden topológico, conflictos y referencias de las recetas; normaliza el texto de la tarea, compara triggers y añade los pasos de flujos seleccionados. También revisa datos limitados del package.json (por ejemplo React/Vite, Expo y Sonner) para algunas reglas de aplicabilidad.

El resultado crea JSON y Markdown, liga la tarea a repository/branch/starting HEAD y contiene:
- estado general ready, needs-review o blocked;
- workflows seleccionados y secuencia;
- Skills seleccionadas, exclusiones y recursos faltantes;
- expected_tests;
- obligaciones para el agente y condiciones de finalización.

El router es determinista y conservador, no un sustituto del juicio del modelo. Debe hacerse revisión semántica: añadir una Skill relevante que el matching no encontró o justificar por qué una selección no aplica. Si no hay coincidencia, fallback es needs-review; una tarea sensible de seguridad sin ruta específica puede quedar bloqueada. El planificador no ejecuta Skills ni aprueba cambios.

## 6. Crear el contexto verificable para el revisor IA

```bash
python .github/scripts/prepare-gpt6-skills-context.py \
  --bundle-root <bundle-verificado> \
  --out-dir <directorio-contexto>
```

El bundle requiere manifest.json, skills-install.json, skills-verification.json y artifact-provenance.json. El preparador compara IDs y conteos dinámicamente, comprueba estado instalado-and-integrity-verified y valida identidad de repositorio, SHA, run, attempt, productor y rol. Produce context.json y GPT6-SKILLS-CONTEXT.md. Solo status=verified permite utilizarlo como contexto verificado; missing/invalid son bloqueos, no éxitos parciales.

## 7. Aplicar Skills de forma honesta

Por cada Skill elegida:
1. Lee íntegramente SKILL.md y todos los required_paths.
2. Comprueba licencia, herramienta original y runtime compatible.
3. Ejecuta el toolkit original únicamente después de leer cómo se usa, si la tarea lo necesita y si el entorno es seguro.
4. Registra path y SHA-256 de lo leído.
5. Describe qué decisión/cambio concreto se vio influido por la Skill.
6. Completa SKILL-APPLICATION-REPORT.template.md.

Los estados read-and-applied, read-not-applicable, blocked y not-selected deben usarse con su significado exacto. No marques como aplicada una Skill porque se haya descargado o porque su probe esté verde.

## 8. Qué hacen los probes y Flow D

- skill-static-probes.mjs ejecuta únicamente probes declarados en static_probe_contracts; exige que la herramienta pertenezca a required_paths y limita comandos a python3/sh, concurrencia y salida según política.
- skill-probes.mjs ejecuta probes de compatibilidad y evaluación visual/técnica de las Skills disponibles contra el build local.
- Flow D en task-routing.json es la receta «Polish Your Product», una secuencia de 12 Skills.
- skill-flow-d.mjs verifica la secuencia exacta, el SHA de HEAD, el dist, las fuentes, el bundle y ejecuta screenshots/tests con Playwright.

**Límite importante:** el ejecutor skill-flow-d.mjs es específico de P.P.S. Usa mockSupabase, URL /P.P.S/, archivos src/ y tests/e2e de este producto. No es el motor genérico de flujos. En un destino se reutiliza la receta/contrato como referencia, pero se escribe un executor nuevo con los tests y fixtures propios del destino.

## 9. Cómo funciona la auditoría modular

En skills-audit.yml:
- audit-scope selecciona suites por evento/archivos cambiados y genera selection.json y resource-plan.json.
- Los siete dominios lógicos requeridos en el snapshot son security-static, database-contracts, skills-integrity, app-quality, skills-probes, kge-core y graph-explorer.
- app-build es productor de apoyo; no sustituye un dominio de aceptación.
- candidate-validation se ejecuta solo bajo condiciones de suite full/main/evento permitidas y depende de los dominios y del build requeridos.
- finalize-review recoge resultados incluso si algún job falla o se omite.

El workflow principal tiene 11 jobs físicos. «security-contracts» persiste como alias/selección diagnóstica lógica que se expande a security-static + database-contracts; no lo describas como job físico.

El catálogo de recursos es una capa independiente: representa recursos físicos, versiones, cierre de dependencias, productores/consumidores y procedencia. Un plan puede validar el contrato, pero no marca por sí mismo unidades ni recursos como PASSED.

## 10. Evidencia, attempts y revisión final

collect-modular-evidence.py:
- consulta todas las ejecuciones (attempts) de un mismo workflow run;
- clasifica jobs ejecutados de verdad frente a filas carried-forward;
- verifica run, commit, workflow identity y artifacts exactos;
- extrae ZIP bajo límites y rechaza rutas peligrosas/enlaces simbólicos;
- valida inventarios y procedencia de cada artifact;
- diferencia missing, invalid, verified, not-created y otros estados.

generate-modular-review-packet.mjs genera GPT6-REVIEW-PACKET.md e índices/manifiestos con los resultados. Un job omitido no equivale a PASSED. Evidencia de otro SHA/run no se puede mezclar. Un hash SHA-256 no es una firma ni una aprobación humana. Solo el dictamen final que verifique candidate_eligible y los gates humanos pertinentes puede hablar de candidato apto; deploy sigue siendo un proceso manual separado.

## 11. Memoria visual

La cobertura se registra desde la matriz route × role × module × state × fixture × viewport. collect-visual-coverage-evidence.mjs liga los escenarios con los resultados reales y capturas. PASSED_CLEAN requiere un solo intento exitoso, sin retries y capturas exactas completas. Un test skipped es BLOCKED; un test que pasa tras retry es REVIEW_REQUIRED.

visual-baseline-memory.mjs calcula fingerprints; build-visual-baseline-index.mjs valida evidencia de app-quality, app-build y skills-probes; persist-visual-baseline-index.mjs conserva solo entradas validadas con procedencia. Los estados incluyen NOT_RUN, RUNNING, PASSED_CLEAN, FAILED, REVIEW_REQUIRED, REUSED_VALID, INVALIDATED, EXPIRED y BLOCKED. No se traslada un baseline del origen al destino.

## 12. Knowledge Graph Engine

KGE soporta dos adaptadores principales: P.P.S. y genérico. En la CLI actual, el adaptador por defecto es P.P.S.; para un repositorio genérico se declara explícitamente `--adapter generic`.

Ejemplo de build P.P.S.:

```bash
node tools/knowledge-graph/cli.mjs build \
  --root . --project pps --repository rc3dl/P.P.S \
  --out artifacts/knowledge-graph
```

Ejemplo genérico (ajusta identificador y repositorio):

```bash
node tools/knowledge-graph/cli.mjs build \
  --root . --project <project-id> --repository <owner/repo> \
  --adapter generic --out artifacts/knowledge-graph
```

Consultas disponibles:
- query node / connections / deps / tests / artifacts / evidence / path / unvalidated / unimplemented;
- impact --changed ID[,ID];
- diff --before SNAPSHOT --after SNAPSHOT;
- plan --request requests.json y execute --plan plan.json.

El ExecutionEngine acepta máximo 100 pasos declarativos, valida inputs/IDs/dependencias y ata el plan al digest del grafo. Solo expone handlers registrados de lectura. Nunca ejecuta shell, código descubierto, package scripts ni acciones de escritura. Graph Explorer es opcional, loopback-only y no debe exponerse en red pública.

## 13. Qué no debe ejecutarse en una réplica base

No copies ni ejecutes automáticamente:
- deploy.yml, approval_gate.py o deployment_preflight.py, porque corresponden al sitio Pages y su gate;
- pruebas/migraciones SQL de la app P.P.S.;
- Flow D executor ni pruebas que importan mockSupabase/rutas src/ sin adaptarlos;
- visual-surface-registry.json sin redescubrir el destino;
- artifacts, baselines y memorias históricas como si validaran el destino;
- secretos, registros privados, usuarios o votos.

La equivalencia se demuestra con pruebas nuevas del destino, no con una ejecución verde del origen.