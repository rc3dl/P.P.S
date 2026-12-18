# PLAN MAESTRO V2 — Rediseño web profesional

> **TODO ES LOCAL.** Claude Code se abre dentro de la carpeta del proyecto, en la computadora del usuario. Chrome, con Instagram ya abierto, está en esa misma computadora. Las herramientas se instalan ahí. Internet se usa libremente para investigar y consultar referencias.

> Documento de trabajo para **Claude Code**. Reemplaza al plan anterior.
> Léelo **completo una vez**, y después sigue las fases en orden. Es tu mapa, no tu jaula: puedes investigar,
> decidir y cambiar estructura, textos y secciones, siempre que lo dejes justificado en `DESIGN.md`.

---

## A. Para el usuario (solo la primera vez, ~2 minutos)

1. Deja abierto **tu Chrome de esta computadora, donde ya tienes Instagram abierto**, con la extensión **Claude in Chrome** instalada. Claude Code usará esa sesión local tal como está: no pide usuario ni contraseña.
2. En la terminal, dentro del proyecto, ejecuta: `claude --chrome` (o dentro de Claude Code, `/chrome`).
   - Requisitos de Chrome: Claude Code compatible con Claude in Chrome, extensión ≥ 1.0.36, sesión iniciada con `/login` (con API key no funciona) y Chrome visible (no headless). No funciona en WSL.
   - Requisitos de modelos 5.5: Claude Code ≥ 2.1.293 para Haiku 5.5; Sonnet 5.5 requiere ≥ 2.1.284 y Opus 5.5 ≥ 2.1.280. Usa como mínimo común recomendado ≥ 2.1.293. Comprueba la compatibilidad real con el proveedor y la cuenta.
3. Pega el contenido de **`PROMPT_MAESTRO_PPS.md`**. Eso es todo.

**Opcional (evita interrupciones durante la Fase 0):** antes del paso 2, pega este bloque en la terminal, dentro de la carpeta del proyecto. Usa una sola modalidad por herramienta: el instalador oficial de Impeccable, las instalaciones de skills ya definidas para Taste y Emil, y Playwright CLI instalado globalmente en esta computadora.

```bash
npx impeccable install
npx skills add Leonxlnx/taste-skill --skill design-taste-frontend -a claude-code -y
npx skills@latest add emilkowalski/skills -a claude-code -y
npm install -g @playwright/cli@latest
playwright-cli install
playwright-cli install --skills
```

En el instalador de Impeccable, selecciona **Claude Code** y la instalación para **este proyecto**. `playwright-cli install` prepara el espacio de trabajo y el navegador configurado; `playwright-cli install --skills` instala la skill en `.claude/skills/playwright-cli`. No combines estos comandos con otra instalación local de Playwright ni antepongas `npx` a `playwright-cli`.

Si no ejecutas este bloque, Claude Code realizará la instalación en la Fase 0. Después de instalar Impeccable o skills, recarga Claude Code si los comandos no aparecen; si hace falta, cierra y ejecuta `claude --continue --chrome` para retomar.

---

## B. Misión y nivel de calidad

**Misión:** rediseñar la web existente en esta carpeta para que parezca hecha por un estudio profesional, con identidad propia basada en la marca real, y que funcione fluida en **teléfono y computadora**.

**Prioridades, en este orden:** (1) calidad visual y claridad → (2) fluidez real en móvil → (3) ahorro de tokens → (4) tiempo.

**"Profesional" significa:**
- Se entiende de qué trata la web en menos de 5 segundos.
- Una jerarquía visual evidente: un solo foco por pantalla.
- Paleta corta y tipografía con criterio, derivadas de la marca real (no genéricas).
- Textos reales y específicos de la marca. Nada de "Lorem ipsum", ni "Bienvenido a nuestra plataforma".
- Espaciado consistente (base de 8 px), alineaciones limpias, estados completos (hover, foco, vacío, error, carga).

**Estética "hecha con IA" que debes evitar** (lista de Impeccable y de la comunidad): fuente Inter por defecto, degradados morados, texto con degradado, tarjetas dentro de tarjetas, rejillas de tarjetas idénticas con sombras exageradas, emojis decorativos, combinación "serif en cursiva + titular en mayúsculas + etiqueta pequeña encima + fondo beige", glassmorphism sin motivo.

---

## C. Reglas de operación (así se usa Claude Code de forma óptima)

La restricción de fondo: la ventana de contexto se llena rápido y el rendimiento baja a medida que se llena. Todo lo siguiente sale de ahí.

| # | Regla | Por qué |
|---|---|---|
| 1 | **Antes de cada fase, escribe en `PROGRESS.md` un plan de 5–10 líneas.** Después ejecuta. | Separar planificar de ejecutar evita resolver el problema equivocado. |
| 2 | **El estado vive en disco** (`PROGRESS.md`), no en la conversación. | Sobrevive a la compactación automática y a los reinicios. Tras compactar, lo primero que haces es leerlo. |
| 3 | **Delegación selectiva:** usa subagentes Haiku solo para trabajo auxiliar, independiente y delimitado; sus resúmenes tendrán **≤ 300 palabras**. | Evita cargar contexto repetido sin delegar decisiones que requieren visión global. |
| 4 | **`CLAUDE.md` corto** (< 40 líneas, plantilla en la sección G). Nunca importes documentos grandes con `@archivo`. | Un `@archivo` se carga completo en cada sesión. |
| 5 | **Una skill de diseño "pesada" por paso.** No mezcles Taste e Impeccable en la misma edición. | Cuestan contexto y pueden contradecirse. |
| 6 | **Primero los chequeos deterministas, luego los de LLM.** Orden: `build` → `lint` → `npx impeccable detect src/` → capturas → `/impeccable critique`. | `impeccable detect` aplica 25 reglas sin LLM: cuesta cero tokens de razonamiento. |
| 7 | **Bucle de verificación en cada paso:** implementar → comprobar → inspeccionar → corregir → volver a comprobar. No existe un límite rígido de iteraciones: detente cuando se cumplan los criterios de aceptación; si una corrección no funciona, identifica la causa y cambia de enfoque. | La eficiencia no justifica dejar defectos conocidos ni reducir la calidad. |
| 8 | **Capturas con economía:** solo viewport (no página completa) salvo en checkpoints; mira como máximo 3 imágenes por paso (en la investigación de la Fase 2, las que necesites); nunca recapturar por un cambio mínimo. | Las imágenes consumen mucho contexto. |
| 9 | **No leas todo el proyecto.** `glob`/`grep` primero, abre solo lo que vas a tocar. | Ahorra contexto. |
| 10 | **Modelo:** aplica la asignación de la sección C.1. No delegues la ejecución rutinaria de comandos o pruebas: usa directamente las herramientas y deja que Sonnet interprete el resultado. | Cada modelo tiene un cometido definido; delegar por sistema añade coste y coordinación. |
| 11 | **Sin permisos entre fases.** Detente solo en los casos de la sección D. | El usuario quiere autonomía. |
| 12 | **Instala solo las skills nombradas aquí, desde sus fuentes oficiales.** Nada de skills de terceros sin revisar. | Una skill son instrucciones que ejecutas con permisos. |
| 13 | **Si el contexto se pone pesado:** `/compact` y relee `PROGRESS.md`, `PRODUCT.md` y `DESIGN.md`. | Retomas con solo lo esencial. |


### C.1. Asignación obligatoria de modelos

**Modelo principal de toda la campaña: Claude Sonnet 5.5** (`claude-sonnet-5-5`).
Sonnet conserva el contexto global, coordina las fases y realiza el trabajo principal.

| Función | Modelo asignado | Alcance |
|---|---|---|
| Comprender requisitos, documentación y reglas del producto | **Sonnet 5.5** | Lectura de documentos centrales, síntesis y resolución de prioridades. |
| Planificar fases y coordinar el trabajo | **Sonnet 5.5** | Mantiene el criterio global y actualiza `PROGRESS.md`. |
| Investigar en web y Claude in Chrome | **Sonnet 5.5** | Investiga marca, identidad institucional, referencias y experiencias visuales. |
| Diseñar la experiencia y definir la dirección visual | **Sonnet 5.5** | Decide estructura, jerarquía, interacción y sistema de diseño. |
| Implementar React, CSS, JavaScript, responsive y animaciones | **Sonnet 5.5** | Responsable principal de la implementación. |
| Depurar, refactorizar e integrar cambios normales | **Sonnet 5.5** | Resuelve problemas habituales y mantiene la coherencia entre fases. |
| Ejecutar pruebas y analizar sus resultados | **Sonnet 5.5** | Ejecuta las herramientas directamente e interpreta fallos y evidencias. |
| Exploración de archivos/dependencias y extracción repetitiva | **Haiku 5.5** (`claude-haiku-5-5`) | Subagentes; solo cuando el trabajo sea independiente y acotado. |
| Clasificación de referencias/componentes y lectura de logs | **Haiku 5.5** | Subagentes con salida breve, verificable y sin conclusiones de arquitectura. |
| Resúmenes técnicos y cambios mecánicos delimitados | **Haiku 5.5** | Solo con resultado y límites definidos previamente por Sonnet. |
| Decisiones importantes de arquitectura o contradicciones técnicas difíciles | **Opus 5.5** (`claude-opus-5-5`) | Escalamiento especializado cuando la decisión pueda afectar varias fases. |
| Problemas complejos que Sonnet no logra resolver | **Opus 5.5** | Investiga la causa y propone/valida una solución; después devuelve el trabajo a Sonnet. |
| Evaluación visual o funcional de especial profundidad | **Opus 5.5** | Solo cuando una evaluación ordinaria de Sonnet no sea suficiente o el impacto sea alto. |

**Reglas de uso:**

1. Sonnet es el modelo principal y predeterminado. No cambies a Opus por la duración de una tarea ni por preferencia; exige uno de los motivos anteriores.
2. Haiku se usa mediante subagentes con `model: haiku` o el identificador completo `claude-haiku-5-5`. No delegues tareas simples, secuenciales, dependientes entre sí ni decisiones que requieran el contexto completo.
3. No crees subagentes únicamente para ejecutar comandos como `npm run build`, pruebas o capturas. Ejecuta las herramientas directamente y analiza sus resultados con Sonnet.
4. Los resúmenes auxiliares deben tener ≤ 300 palabras. Para cambios de código, informa archivos modificados, cambio efectuado, comprobaciones ejecutadas y resultado; no omitas evidencia por alcanzar ese límite.
5. Opus interviene solo ante una decisión de arquitectura relevante, un problema complejo no resuelto, una contradicción técnica difícil o una evaluación profunda de alto impacto. Al resolverlo, Sonnet retoma la coordinación e implementación.
6. No dupliques investigaciones, auditorías ni verificaciones ya realizadas y vigentes. Reutiliza sus resultados documentados.
7. La calidad y los criterios de aceptación prevalecen sobre el ahorro de tokens. No reduzcas pruebas, accesibilidad, validaciones ni iteraciones necesarias para cerrar defectos.

**Verificación de modelo:** usa `/model` para seleccionar y `/status` para comprobar la sesión principal. Revisa la definición/configuración de cada subagente para confirmar su campo `model`. `/tasks` muestra tareas, pero por sí solo no demuestra qué modelo ejecutó cada una. Prefiere los identificadores completos cuando el proveedor los admita; los alias `sonnet`, `haiku` y `opus` pueden resolver a versiones distintas según el proveedor. No declares una asignación verificada sin evidencia.

---

## D. Límites de seguridad y cuándo detenerte

**Trabajo local, investigación libre:** trabaja en esta carpeta y en el Chrome local. **Puedes usar Internet libremente** para investigar y consultar referencias (búsqueda web, lectura de páginas, documentación). No uses servicios en línea del proyecto ni ejecutes nada contra bases de datos remotas.

**Detente y pregunta SOLO si:**
- Aparece una pantalla de login, CAPTCHA o aviso de "actividad inusual" en cualquier sitio. **Para ese sitio de inmediato** y continúa con lo recopilado.
- Un paso requeriría borrar datos, gastar dinero o instalar algo fuera de este plan.

**Instagram — reglas estrictas (el usuario lo autorizó; la sesión ya está abierta en su Chrome local):**
- **Usa esa sesión tal como está.** No pidas ni escribas contraseñas, no cierres ni abras sesión, no cambies de cuenta.
- **Solo lectura.** Prohibido: dar like, seguir, comentar, enviar mensajes, guardar, publicar, cambiar ajustes, abrir DMs.
- Aprovecha la ventana de Instagram abierta para conocer la **identidad, historia, actividades, promociones anteriores y estética** de P.P.S. Solo contenido **público** de la marca y de cuentas relacionadas. Ninguna cuenta privada.
- **No recopiles datos personales de individuos** (nombres de comentaristas, seguidores, etc.). Interesan la marca, su estética y el tono.
- Ritmo humano: espera unos segundos entre páginas.
- Prefiere **leer el texto de la página** antes que capturar pantalla. Captura solo para estilo visual.
- Las imágenes son **referencia visual**. No copies ni descargues fotos al sitio, salvo que sean de la propia marca y el usuario lo confirme en el informe final.

**Otras reglas:**
- Sin dependencias nuevas fuera de las del plan sin justificarlo en `PROGRESS.md`.
- No cambies logo, marca, textos legales ni datos del cliente sin dejarlo anotado.
- No dejes claves, tokens ni datos privados en `research/`.

---

## E. Herramientas: qué hace cada una y cuándo se usa

| Herramienta | Comando clave | Úsala en | No la uses |
|---|---|---|---|
| **Claude in Chrome** | `claude --chrome` / `/chrome` | Fase 2 (Instagram, referencias) y pruebas en navegador real | Para capturas rutinarias (usa Playwright) |
| **Playwright CLI** | `playwright-cli` (instalado globalmente; consulta `playwright-cli --help` una vez y anota los comandos exactos en `CLAUDE.md`) | Líneas base, checkpoints, QA | Tras cada micro-cambio |
| **Impeccable** | `/impeccable init`, `shape`, `audit`, `critique`, `polish`, `harden`, `document`; CLI `npx impeccable detect src/` | Fases 3, 4, 6 y 7 | Mientras ejecutas Taste |
| **Taste Skill** | `design-taste-frontend` (incluye `redesign-existing-projects`) | Solo Fase 5 | Fuera de la implementación |
| **Emil Kowalski** | `review-animations` (y `emil-design-eng` como guía de movimiento) | Fase 6, sobre el código de animación y UI | Para rediseñar |
| **Lighthouse** | `npx lighthouse` | Fase 7 | — |

**Modalidad de ejecución:** Playwright CLI se instala globalmente mediante `npm install -g @playwright/cli@latest` y se ejecuta directamente como `playwright-cli`; no uses `npx playwright-cli` ni instales `@playwright/cli` como dependencia del proyecto. Impeccable se instala con `npx impeccable install`, y sus comandos de terminal (por ejemplo, `npx impeccable detect src/`) se ejecutan con `npx`. Si `npm ci` se ejecuta durante la preparación del proyecto, no necesitas reinstalar Playwright: su CLI global permanece disponible.

**Comandos de Impeccable que más te sirven (todos bajo `/impeccable`):**
`init` (contexto, una vez) · `shape` (entrevista + brief antes de código) · `craft` (del brief a la implementación) · `audit` · `critique` · `polish` · `typeset` (tipografía) · `layout` (espaciado y composición) · `animate` · `colorize` · `bolder` / `quieter` · `delight` · `harden` (vacíos, errores, primer uso) · `distill` (simplificar) · `document` (genera DESIGN.md desde el código) · `overdrive` (efectos extraordinarios, beta).

**Registro de diseño (Impeccable):** *brand* = webs de marketing, catálogos, portafolios (el diseño es el producto). *product* = interfaces de app (el diseño sirve a la tarea). **Decide cuál es este proyecto y anótalo en `PRODUCT.md`**; los comandos ajustan su criterio según el registro.

**Taste Skill — diales** (escala 1–10; variance, motion, density). Valores iniciales sugeridos por este plan: variance 5–6, motion 3 (sobrio, con movimiento solo con propósito), density 4. Ajusta según `BRAND.md`. Si la v2 (experimental, por defecto) se comporta de forma inestable, usa `design-taste-frontend-v1`. Costo de referencia: en una prueba aislada Taste tardó más del doble y costó más del doble que la versión sin skill, así que **úsala solo en la Fase 5**.

---

## F. Fases (orden obligatorio)

Cada fase tiene **Acciones → Salida → Criterio de paso**. Al terminar: actualiza `PROGRESS.md`.

### Fase 0 — Preparación (automática, ~5 min)

1. `node -v` (recomendado ≥ 22).
2. Instala (si no están ya) los comandos del bloque opcional de la sección A.
3. **Verifica que las skills cargaron:** comprueba que existen en `.claude/skills/` (o en `~/.claude/skills/`) `impeccable`, `design-taste-frontend`, `playwright-cli` y las de Emil, y que `/impeccable` aparece. Comprueba también que `playwright-cli --help` responde en la terminal. Si no cargan: guarda estado en `PROGRESS.md` y di al usuario: *"Cierra y ejecuta `claude --continue --chrome`, luego escribe: continúa"*.
4. Verifica Chrome: `/chrome` debe mostrar "Status: Enabled" y "Extension: Installed".
5. Crea: `CLAUDE.md` (plantilla en G), `.claude/settings.json` con permisos de comandos seguros (plantilla en G), `PROGRESS.md`, y las carpetas `research/`, `research/baseline/`, `research/ig/`.
6. Si el proyecto usa Prettier u otro formateador, no añadas hooks nuevos; si no existe ninguno, no instales uno.

**Salida:** entorno listo. **Paso:** skills visibles, Chrome conectado.

### Fase 1 — Reconocimiento del proyecto (barata)

1. Detecta el stack (`package.json`, `index.html`, framework, bundler, gestor de paquetes) y cómo se arranca (`dev`, `build`, `preview`).
2. Lista rutas/páginas y secciones principales (máximo 6 rutas a capturar).
3. Arranca el servidor local. **Capturas línea base** (viewport, 375×812, 768×1024, 1440×900) de las rutas principales → `research/baseline/`.
4. Lee el README, el `<title>`, el pie de página y los enlaces sociales para **identificar la marca** y sus cuentas.

**Salida:** `research/PROYECTO.md` (≤ 30 líneas: stack, rutas, comandos, marca detectada). **Paso:** la web arranca y hay capturas base.

### Fase 2 — Investigación de la marca (Chrome + Instagram + web)

Respeta **estrictamente** las reglas de privacidad de la sección D. **Usa Internet con libertad** para investigar y consultar referencias, y apóyate en la ventana de Instagram abierta en Chrome para conocer mejor la **identidad, historia, actividades, promociones anteriores y estética** de P.P.S. Hazla en este orden:

1. **Cuenta principal de Instagram** de la marca: biografía, enlace, nombres de las historias destacadas, publicaciones (recientes y anteriores, para ver su historia y actividades) y portadas de reels. Anota qué tipo de publicación recibe más respuesta (contadores visibles).
2. **Etiquetados y hashtags** propios de la marca (solo los más recientes).
3. **3–5 cuentas relacionadas** (mismo sector, aliadas o que la marca sigue/menciona) para entender el territorio visual.
4. **Sitios web de referencia** (búsqueda web libre): mismo sector o admirados por su narrativa y diseño; además, historia y símbolos de la institución. Anota por qué funcionan (estructura, tipografía, espacio, ritmo).
5. Extrae: **paleta** (colores dominantes, hex aproximados), **tipografía** (estilo de letra reconocible), **estilo fotográfico/gráfico**, **tono y vocabulario**, **motivos recurrentes**, **uso del logo**, **qué evita la marca**.
6. Si no se identifica la cuenta de Instagram, continúa solo con la web y los archivos del proyecto, y repórtalo al final.

**Salida (todo en `research/`):** `BRAND.md` (quién es, público, tono, objetivo; ≤ 60 líneas) · `STYLE.md` (paleta con hex, tipografías, imagen, tono, qué sí / qué no) · `REFS.md` (referencias con enlace y qué tomar de cada una) · `ig/` (capturas con nombres descriptivos).
**Paso:** `BRAND.md` y `STYLE.md` existen y son específicos de esta marca.

### Fase 3 — Contexto de diseño y auditoría de lo existente

1. `/impeccable init`. Cuando haga sus preguntas (público, personalidad de marca, anti-referencias, dirección estética), **respóndelas tú con `BRAND.md` y `STYLE.md`**; pregunta al usuario solo si algo es imposible de deducir. Genera `PRODUCT.md`. Indica el **registro** (brand o product).
2. Auditoría barata primero: `npx impeccable detect src/` (sin LLM).
3. Luego, **una sola vez**, `/impeccable audit` y `/impeccable critique` sobre las capturas base.
4. Decide con argumentos: **¿rediseño incremental o reconstrucción de secciones?**

**Salida:** `PRODUCT.md` · `research/AUDITORIA.md` (7 problemas principales por impacto + decisión incremental/reconstrucción). **Paso:** el documento explica por qué la web actual se ve genérica o floja.

### Fase 4 — Dirección de diseño

1. `/impeccable shape`: entrevista y brief. Respóndete con los archivos de investigación.
2. **Procedimiento anti-reflejo:** antes de elegir tipografías y colores, escribe 5 opciones "obvias" que un modelo elegiría por defecto y **recházalas por escrito**. Elige después.
3. Escribe **`DESIGN.md`** (el sistema *objetivo*), con: color de fondo, de texto y de acento + neutros (en tokens CSS, preferiblemente `oklch`); 2 familias tipográficas como máximo con escala definida (fija para interfaz de app, fluida solo en páginas de marketing); espaciado base 8 px; radios; elevación; estilo de imagen; tono de voz; estructura de páginas y secciones; qué sí y qué no.
4. Tipografías: preferir autoalojadas o con `font-display: swap`; que tengan buen soporte para español (tildes y ñ).

**Salida:** `DESIGN.md` con decisiones claras y justificadas. **Paso:** `DESIGN.md` cubre colores, tipografía, espaciado, componentes.

### Fase 5 — Implementación (Taste Skill)

Usa `design-taste-frontend` con su modo de **rediseño de proyectos existentes** (audita primero; corrige layout, espaciado y jerarquía). Respeta `DESIGN.md` y `PRODUCT.md`.

| Subpaso | Qué se hace | Verificación |
|---|---|---|
| 5.1 Fundaciones | Tokens (variables CSS), fuentes, escala de espaciado, componentes base (botón, enlace, tarjeta, formulario, navegación) | build + `detect` |
| 5.2 Inicio | Parte visible sin scroll, narrativa de la página, textos reales | captura 3 tamaños |
| 5.3 Resto de páginas | Reutiliza componentes; consistencia total | captura de cada ruta (viewport) |
| 5.4 Responsive | Revisa 375, 768, 1440 y teléfono en horizontal | sin desbordes horizontales |
| 5.5 Imágenes y rendimiento | Tamaños correctos, WebP/AVIF, `alt` real, carga diferida bajo el primer pantallazo, `preload` solo de lo crítico | Lighthouse parcial |

En cada subpaso: bucle de verificación (regla C-7). Sin dependencias nuevas sin justificarlo en `PROGRESS.md`.

### Fase 6 — Pulido y movimiento

1. `/impeccable polish` (incluye alineación con el sistema de diseño), luego `/impeccable harden` (estados vacíos, de error y de carga).
2. Movimiento: `review-animations` de Emil sobre el código de animación (UI). Criterios: animar solo lo que aporte; duraciones cortas; curvas con intención; **respetar `prefers-reduced-motion`**; respuesta táctil en botones; sin animaciones sobre propiedades costosas (anima `transform` y `opacity`).
3. Revisa todo el copy: títulos con intención, botones con verbos claros, cero relleno.
4. `/impeccable document` para **sincronizar `DESIGN.md` con lo construido**.

**Paso:** `critique` sin problemas graves.

### Fase 7 — QA final

| Prueba | Cómo | Criterio |
|---|---|---|
| Capturas finales | 375 / 768 / 1440 vs `research/baseline/` | Mejora evidente y sin roturas |
| Navegador real | Con Chrome conectado, navega el flujo principal | Sin errores en consola |
| Teclado | Tab por toda la web | Foco visible, orden lógico |
| Contraste | `/impeccable audit` | Texto normal ≥ 4.5:1 |
| Rendimiento | `npm run build && npm run preview`; `npx lighthouse <url> --form-factor=mobile` | Rendimiento y Accesibilidad ≥ 90 (o causa documentada) |
| Anti-patrones | `npx impeccable detect src/` | 0 hallazgos graves |
| Build limpio | `npm run build` | Sin errores ni avisos nuevos |

### Fase 8 — Entrega

1. Deja el servidor accesible en la red local (por ejemplo, `--host`) e **imprime la URL** para que el usuario la abra en su teléfono real. La prueba en dispositivo real es la que cuenta para fluidez.
2. Entrega **`research/INFORME_FINAL.md`** (≤ 1 página): qué cambió (antes/después), decisiones clave, resultados de QA, y qué no se pudo hacer.
3. Lista **qué debe revisar el usuario** (por ejemplo, si alguna imagen de la marca puede usarse en el sitio).

---

## G. Plantillas

### `PROGRESS.md`
```markdown
# PROGRESS
Fase actual: N — nombre
Estado: en curso | completa
Decisiones tomadas: (lista corta)
Pendiente inmediato: (3 líneas máximo)
Problemas abiertos: (si hay)
Comandos exactos de Playwright CLI: (los anotas aquí tras `--help`)
```

### `CLAUDE.md` (máx. 40 líneas)
```markdown
# P.P.S. · Rediseño web profesional
- Plan operativo y reglas completas: `PLAN_REDISENO_WEB_V2.md`.
- Contexto y reglas específicas del proyecto: `CONTEXTO_PPS.md`.
- Estado y continuidad: lee `PROGRESS.md` al iniciar y después de compactar.
- Diseño e investigación: `PRODUCT.md`, `DESIGN.md` y `research/` cuando existan.
- Modelo principal: Sonnet 5.5 (`claude-sonnet-5-5`) para requisitos, investigación, diseño, implementación, coordinación y QA.
- Haiku 5.5 (`claude-haiku-5-5`): solo subagentes para tareas auxiliares independientes y delimitadas.
- Opus 5.5 (`claude-opus-5-5`): solo arquitectura importante, problemas complejos no resueltos, contradicciones difíciles o evaluación profunda de alto impacto.
- Tras una intervención de Opus, Sonnet retoma la coordinación. No cambies de modelo sin motivo ni dupliques trabajo.
- Verifica la sesión con `/model` y `/status`; confirma el modelo de cada subagente en su definición. No supongas alias/versiones.
- Ejecuta directamente build, pruebas y comandos; no crees agentes solo para ejecutar herramientas.
- Calidad primero: sin límite rígido de iteraciones; cierra cuando se cumplan los criterios y no queden defectos conocidos.
- Una skill de diseño pesada por paso; no mezcles Taste e Impeccable en una misma edición.
- Capturas de viewport; evita lecturas globales innecesarias y conserva evidencia suficiente.
- Comandos y resultados de Playwright: consulta `PROGRESS.md`.
- Prohibido: credenciales en el repositorio, datos reales de estudiantes, migraciones o SQL contra Supabase remoto.
- Instagram/Chrome: solo lectura, contenido público, ritmo humano; no recopiles personas ni rostros.
```

### `.claude/settings.json` (permisos para las herramientas y tareas previstas)
```json
{
  "permissions": {
    "allow": [
      "Bash(npm run *)",
      "Bash(npm ci)",
      "Bash(npx impeccable *)",
      "Bash(npx skills add Leonxlnx/taste-skill *)",
      "Bash(npx skills@latest add emilkowalski/skills *)",
      "Bash(npm install -g @playwright/cli@latest)",
      "Bash(playwright-cli *)",
      "Bash(npx lighthouse *)"
    ]
  }
}
```

---

## H. Cómo ampliar después sin romper nada

- **Nueva tarea:** abre una sesión y escribe *"Lee `PLAN_REDISENO_WEB_V2.md`, `PROGRESS.md`, `PRODUCT.md` y `DESIGN.md`. Nueva tarea: …"*. Todo el contexto de diseño ya está en disco.
- **Nueva skill:** añade una fila a la tabla E con su comando de instalación y en qué fase se usa. Instala una sola cada vez y mide si mejora.
- **Automatizar lo repetido:** convierte lo que hagas dos veces en un comando en `.claude/commands/` (por ejemplo `/verificar`: build + detect + capturas) o en un hook `PostToolUse` que formatee el código.
- **Mantener Impeccable al día:** `npx impeccable update` (consulta los cambios y vuelve a cargar Claude Code si se actualizan sus skills).
- **Iterar en el navegador:** `/impeccable live` (alpha) permite elegir un elemento y generar tres variantes que se aplican por HMR; solo en desarrollo.

---

## I. Archivos que se generan

`PROGRESS.md` · `CLAUDE.md` · `.claude/settings.json` · `PRODUCT.md` · `DESIGN.md` · `research/PROYECTO.md` · `research/BRAND.md` · `research/STYLE.md` · `research/REFS.md` · `research/AUDITORIA.md` · `research/INFORME_FINAL.md` · `research/baseline/` · `research/ig/`.

---

## J. Fuentes

- Mejores prácticas de Claude Code: code.claude.com/docs/en/best-practices
- Integración con Chrome: code.claude.com/docs/en/chrome
- Hilo y flujo de trabajo de Boris Cherny (creador de Claude Code), resumido en InfoQ y VentureBeat (enero de 2026)
- Impeccable: impeccable.style
- Taste Skill: Leonxlnx/taste-skill
- Emil Kowalski: emilkowalski/skills
- Playwright CLI: playwright.dev/agent-cli
