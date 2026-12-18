# PROGRESS

## Auditoría Votaciones/Resultados + exportaciones (18-dic-2026) · HECHA
Fuente: `PPS-auditoria-votaciones-exportaciones-corregido.md` (Descargas). Hallazgos y prioridades: `research/audit-votaciones/HALLAZGOS.md`; capturas antes/después en `research/audit-votaciones/`.
- **Votaciones y Resultados:** cambiar de categoría ya no sube al principio (`navigate(..., { keepScroll: true })` en `App.jsx`); cabecera más corta con regla de voto en una línea; Resultados con título por categoría; encabezado de sección único; sin «27», flechas «↗», filetes ni eyebrows numerados; Ideas libres recta; cifras de resultados arrancan al 12 % visible.
- **Iconos:** familia SVG propia 48×48 (`CategoryIconGlyph` en `public-shared.jsx`): camiseta, etiqueta colgante y bombilla; trazo redondo, un acento oro, relleno que se enciende al activarse. Microanimaciones CSS (`motion.css`): balanceo al elegir (solo elección manual), rayos de la bombilla, hover/foco solo con puntero fino; `prefers-reduced-motion` las desactiva. Portada sin foto: patrón sereno + prenda centrada + «Sin foto».
- **Movimiento:** medallón de cabecera 280 ms (antes escala 0,6 + giro + rebote), máscara del título 420 ms, secciones solo opacidad, sin «lift» en tarjetas; seda del acceso sin salto a los 10 min (`SilkScene.jsx`, ciclo de tiempo según precisión del shader).
- **Exportaciones:** 10/10 generadas, validadas (ZIP/XML/PDF), abiertas en Excel 16 y revisadas visualmente; correcciones E1–E4 de HALLAZGOS (anchos de Resumen de Votos, insignia una sola vez por Excel, eje entero y singular en Auditoría, separador de miles).
- **Verificado:** Playwright 1440×900 y 390×844 (táctil), teclado, reduced-motion, CLS 0, scroll conservado, voto con comentario, modos visitante/inactivo; descarga de los 10 archivos desde los botones con el fixture `?preview=admin`; build OK; sin fixtures en `dist/`.
- **No verificado:** sesión admin real con Supabase, teléfono físico, Safari/Firefox. Sin commits ni pushes.

## Cascada de seda + acceso primero (18-dic-2026) · HECHA (pendientes abajo)
Fuente: `PPS_PROMPT_CASCADA_SEDA_LOCAL.md` (Descargas) + imagen de referencia adjunta (seda marino y oro).
- **Diagnóstico del cambio anterior (portada Taste 2.6):** ocho secciones, papeleta de práctica, FAQ y gráfico de ejemplo ante un usuario que pedía *entrar primero*; la apertura no mostraba el acceso sin scroll; sin relación con la referencia (sin oro satinado ni seda); la identidad volvía a ser amarillo/«27». **Qué se conservó:** lógica de autenticación intacta, sistema de movimiento de Votaciones/Resultados, cabecera `flex-wrap`, retirada de reglas del hero antiguo en `motion.css`. **Archivado, no borrado:** `design-source/taste-2.6-portada/` (HomeSections.jsx, home.css, App.jsx.patch).
- **Código nuevo:** `src/silk/` (shader.js, SilkScene.jsx, SilkBackdrop.jsx, SilkFallback.jsx), `src/styles/theme-night.css`; reescritos `home.css` y la vista `Home` de `App.jsx` (solo el marcado de la portada); tokens de seda en `tokens.css`; `SiteHeader` con `variant="overlay"`; intro de la insignia retirada (`IntroSplash`, `data-intro`); tema `data-theme` night/paper.
- **No tocado:** autenticación, Supabase, roles, permisos, reglas de voto, contratos; sin imágenes nuevas (todo es código; la insignia existente va pequeña en la tarjeta).
- **Medido** (detalle y límites en `DESIGN.md` § Presupuesto): JS inicial 143 kB gzip (antes 146) + 5,4 kB diferidos; CSS 10,7 kB (antes 11,9); shader ≈5,7 ms/fotograma a 1152×720 y ≈10 ms a 1440×900 a escala 1 (GPU integrada AMD, sin verificar en móvil real); hilo principal 2,3 % (escritorio) y 10,1 % (CPU ×4); 0 tareas largas; 31 fps activo / 0 en pausa; Lighthouse móvil simulado, 3 pasadas finales: 75, 76 y 64 (esta última por un TBT de 410 ms; el LCP ronda 4,5 s con WebGL por software; antes 77 con LCP 4,1 s), CLS 0.
- **Verificado:** capturas Playwright 1440×900 y 390×844 en `research/silk-captures/` (acceso, registro, sesión, votaciones, resultados, puerta del equipo, panel); sin errores de consola ni desbordes horizontales; pantalla de acceso = 1 viewport sin scroll (el registro de cuatro nombres hace scroll en móvil, esperado); botón de pausa (0 fotogramas en pausa, reanuda); reduced-motion = un fotograma; alternativa SVG sin WebGL.
- **Pendiente / no medido:** GPU de teléfono real (solo se emuló CPU ×4), Safari y Firefox, batería, flujo real Google/OTP (en desarrollo solo fixtures). Sin commits ni pushes.
- **Agentes:** `pps-visual-reviewer` (Opus) e `impeccable-motion-reviewer`, ambos de solo lectura; hallazgos aplicados: entrada de la tarjeta a la espera de la seda, reduced-motion sin reacción al puntero, redibujado tras redimensionar, adaptación que ignora los primeros 30 fotogramas, paleta más oscura y cinta del hero sin corte. Quedan sin resolver: la etiqueta del botón tras la pausa por inactividad (45 s) puede quedar desfasada, la recuperación tras pérdida de contexto WebGL se queda en la alternativa SVG, y el panel de administración conserva su marca anterior («P») y tema claro.

## Portada premium con Taste 2.6 (18-dic-2026) · HECHA
Petición: «hacer la web premium usando /taste-skill:design-taste-frontend». Dirección elegida con `style.mjs` (`sentence`): frase con objeto en la pausa. Detalle en `DESIGN.md` § Estructura de páginas.
- Código: nuevo `src/pages/HomeSections.jsx`; `src/App.jsx` (Home usa las secciones; acceso sin cambios de lógica); `src/styles/home.css` reescrito; `motion.css` sin las reglas del hero antiguo (se conservó `light-bloom`, que usa Votaciones); `shell.css` cabecera con `flex-wrap`. `HeroScene.jsx` movido (no borrado) a `design-source/`. `.taste-skill/` en `.gitignore`.
- Verificado: build OK (JS inicial ≈78 kB gzip index + 68 kB public-shared; Motion sigue diferido); `look.mjs` a 1440/1024/768/390/320 y reduced-motion, sin titulares de más de 2 líneas; papeleta de práctica con teclado (flechas, envío, foco de vuelta); CTA lleva el foco a `#student-email`; fila de categoría navega a `#votaciones/nombre`; consola sin errores.
- Pendiente: con texto al 200 % en 320 px quedaba un desborde leve en la papeleta de práctica (se redujo el relleno; no se volvió a medir). Votaciones, Resultados y admin no se rediseñaron. Sin commits.

## Implementación del sistema de movimiento (Opus, 18-dic-2026) · HECHA
A petición expresa del usuario ("continua con opus ora todo lo que queda"), la misma sesión Opus implementó todo el plan de `research/REVISION_OPUS_MOTION.md` (P0 D1–D7, P1 sistema, P2 páginas, P3 D8–D10). Informe: `research/INFORME_CAMPANA2_MOTION.md`. Sistema: `DESIGN.md` § "Sistema de movimiento".
- **Código:**
  - `motion@^15.0.3` solo en los chunks diferidos;
  - `src/motion/`, `src/pages/public-motion.jsx` y `src/styles/motion.css`;
  - ediciones en App, Votaciones, Resultados, public-shared, `main.jsx`, `index.html` (precarga de fuentes) y los CSS de tokens, shell, home y public.
  - Sin commits ni pushes, sin Supabase remoto, sin cambios de contratos ni de reglas de voto.
- **Build OK.** JS inicial ≈145 kB gzip (index 77,1 + public-shared 67,9); Motion 45,5 kB solo en diferido.
- **Verificado:**
  - Playwright a 375, 768, 1280 y 1440: intro, hero, pasos, categorías, legado, votaciones (3 categorías), flujo de voto, resultados y transiciones;
  - la intro se cierra con Tab;
  - reduced-motion emulado;
  - consola sin errores.
- **Lighthouse móvil:**
  - portada 99 y 100 en las dos últimas pasadas, CLS 0 (el CLS de 0,08 por la fuente quedó corregido);
  - Votaciones 90 y Resultados 91 en carga en frío;
  - accesibilidad, buenas prácticas y SEO 100.
- **Procesos:**
  - Vite dev :5173 (PID 13308) y el daemon de Playwright reutilizados, no reiniciados;
  - las pestañas auxiliares se cerraron (queda la 0);
  - `vite preview` :4173 lo arrancó esta sesión y ya está parado.
- **Pendiente:**
  - fotos del colegio sin personas (decisión del usuario);
  - Safari, Firefox y táctil reales;
  - flujo real Google/OTP;
  - imágenes sin uso en `public/` (ver inventario; no se borraron).

## Revisión especializada Opus (17-dic-2026) · HECHA
Diagnóstico completo: `research/REVISION_OPUS_MOTION.md` (defectos D1–D10, qué conservar, fondos, especificación de motion, biblioteca y prioridades P0–P3). Capturas nuevas en `research/opus-review/`.
- Estado verificado al empezar: `main` = `origin/main` (efc5fbc; `git fetch --dry-run` sin novedades). Cambios sin commit iguales al inicio de la sesión (15 rastreados modificados o borrados, sin rastrear: docs, `.claude/`, `research/`, `src/styles/`, `src/dev/`, favicons…). Esta sesión solo añadió `research/REVISION_OPUS_MOTION.md` y `research/opus-review/`, y editó este archivo y `CONTEXTO_SESION.md`. Sin cambios de código, sin commits ni pushes, sin Supabase.
- Procesos reutilizados (no reiniciados): Vite en :5173 (PID 13308, padre npm 20764; HTTP 200; LAN `--host`) y el daemon de Playwright CLI (PID 22820, navegador `default`, Chrome sin interfaz). Se abrió una pestaña auxiliar y se cerró al terminar. No hay `.env.local` (solo `.env.example`), así que DEV no llama al Supabase remoto; las capturas usaron `?preview=votante`.
- Hallazgos clave: (D1) `rise … both` en `.public-proposal-grid > *` anula `transform`: **el tilt de Ideas libres y el hover/press de las tarjetas de propuesta nunca se ven** (medido a 1440). (D2) la intro tapa la entrada del hero. (D3) el sello se anima en cada carga. (D4) barras y CountUp desincronizados. Intro comprobada visualmente (`opus-review/intro-t0.png`). "1946" pequeño y skip-link visible de `v2-home-full.png` = captura desfasada, no son defectos.
- Decisión de bibliotecas: Motion for React (LazyMotion) + CSS scroll-driven + View Transitions; GSAP, Three.js/WebGL y smooth scroll descartados (motivos en el documento).
- No ejecutado: `pps-visual-reviewer` (la revisión la hizo directamente esta sesión Opus, para no duplicarla); Explore no se usó. Lighthouse no se repitió (no hubo cambios de código).

## Campaña 2 · Evolución visual y motion (17–18-dic-2026; motion completado el 18-dic, ver primera sección)
Fuente: PROMPT_MAESTRO_PPS_ACTUALIZADO.md (Descargas).
- Subagentes: ver tabla "Subagentes de proyecto · estado real" más abajo.
- Implementado: insignia retirada de cabecera, hero, sección de legado y admin; solo aparece en una intro de ~1,5 s una vez por sesión (IntroSplash, omitible con clic, respeta reduced-motion). Marca tipográfica "27". Hero tipográfico "27" + stickers. Reveal al scroll (acceso), CountUp y barras animadas en resultados, hover/press en tarjetas, entrada escalonada de propuestas.
- Verificado (Playwright): portada 375/1440, resultados 1440; build OK; sin fixtures en dist.
- Segunda tanda: Nombres (tarjeta-cartel marino con título condensado), Ideas libres (notas amarillas, borde punteado, leve inclinación en escritorio — **corrección Opus: la inclinación no se aplica, ver D1**), sello de voto y mensajes con entrada animada. Verificados 1440 y 375. Lighthouse móvil tras cambios: Rendimiento 96, Accesibilidad 100, CLS 0.
- Fotos HD de Internet: NO se descargaron. Motivo: no pude verificar licencias de forma fiable y ninguna sección lo exige (las propuestas reales llevan sus propias imágenes). Decisión abierta si el usuario quiere fotografía editorial concreta.
- ~~NO hecho aún~~ (18-dic): revisión Opus, composición propia de Nombres e Ideas, transiciones, Lighthouse, inventario, sistema de movimiento e intro quedaron hechos (primera sección). Solo sigue abierta la fotografía: únicamente fotos del colegio sin personas, aportadas o aprobadas por el usuario.
Fase actual: 8 — Entrega (17-dic-2026)
Estado: fases 3–7 completadas; ver research/INFORME_FINAL.md.

## Subagentes de proyecto · estado real (verificado 17-dic-2026)
| Agente | Archivo | Definido | Validado | Reconocido | Ejecutado | Modelo |
|---|---|---|---|---|---|---|
| Explore | .claude/agents/Explore.md (model: haiku; Read/Grep/Glob) | sí | sí (`claude plugin validate .claude/agents`) | sí (la herramienta Agent lo acepta) | sí (2 ejecuciones de solo lectura) | 1.ª ejecución (antes de que el archivo estuviera registrado) se autoinformó claude-sonnet-5-5; 2.ª y 3.ª ejecución se autoinformaron claude-haiku-5-5 (la 3.ª, larga, lanzada para que el usuario la viera en /tasks; el resultado de /tasks no se me comunicó). Autodeclaración, no prueba: falta confirmar con /tasks (no accesible para mí). |
| pps-visual-reviewer | .claude/agents/pps-visual-reviewer.md (model: opus; Read/Grep/Glob) | sí | sí | sí (apareció en la lista de tipos de agente) | NO. La revisión visual la hizo directamente la sesión Opus del 17-dic, así que invocarlo habría duplicado el trabajo | configurado `opus`; sin ejecución observada |
Revisión 17-dic (sesión Opus): archivos presentes y sin alterar (`model: haiku` / `opus`; los pps-* de la campaña 1 con IDs completos). No se recrearon, no se editaron ni se volvieron a probar. Modelo de Explore en /tasks: sigue sin observar (no se ejecutó en esta sesión y /tasks no es accesible para el agente).
Notas: no se tocó ~/.claude/agents (no existe). Se conservan pps-auxiliar-haiku y pps-especialista-opus (campaña 1, verificados con ID completo) y los 5 impeccable-*. La autodeclaración de modelo de un subagente no es prueba fiable.

## Fases 3–8 (resumen)
- Fase 3–4: PRODUCT.md, research/AUDITORIA.md, DESIGN.md.
- Fase 5: CSS público reconstruido en src/styles/ (tokens, base, shell, home, public, gate); admin re-tokenizado (0 !important salvo reduced-motion, fuentes ≥12px, insignia en la barra). Portada, votaciones, resultados y admin verificados a 375/1440.
- Dependencias nuevas: @fontsource-variable/archivo y @fontsource-variable/atkinson-hyperlegible-next.
- Archivos movidos (no borrados): public/Insignia-promocion-2027.png → design-source/; src/styles.css → design-source/legacy-styles.css.
- src/lib/supabase.js: en DEV ya no usa el Supabase remoto por defecto (producción conserva los valores por defecto del despliegue). src/dev/preview-client.js: datos sintéticos solo DEV (?preview=...), verificado que no entra en dist/.
- Fase 7 QA: build OK; Lighthouse móvil (build local): Accesibilidad 100, Buenas prácticas 100, SEO 100 (con robots.txt), Rendimiento 85–96 según ejecución (LCP ~2.2 s; TBT variable). Impeccable detect: sin hallazgos de reglas de página salvo avisos de kicker/crema, ya corregidos.
- Fase 8: og-image 1200×630, favicons, README e INFORME_FINAL.

Resultado Fase 2: `research/BRAND.md`, `STYLE.md` (paleta medida en la insignia), `REFS.md`. Lagunas: sin cuenta oficial de IG identificada, sin referencias visuales abiertas, sin colores de uniforme; `research/ig/` vacío (ninguna captura, solo había personas). La cuenta abierta en la sesión de Chrome es del propio usuario y no se usó. Pestaña de Chrome cerrada.

Plan Fase 2 (en curso): (1) leer la insignia y fijar paleta; (2) búsqueda web: historia y símbolos del colegio, prensa; (3) Instagram con Chrome, solo lectura y contenido público, sin personas ni rostros, parar ante login/CAPTCHA; (4) 3–5 referencias de calidad; (5) escribir BRAND.md, STYLE.md, REFS.md. Nada de Instagram sale de research/ig/.

Plan Fase 1 (ejecutado): detectar stack/rutas/marca; arrancar dev SIN tráfico al Supabase remoto; capturar 4 rutas × 3 tamaños; escribir `research/PROYECTO.md`.
Resultado: 12 capturas en `research/baseline/`, `research/PROYECTO.md` creado, servidor dev detenido. Fase 0 completada antes (detalle abajo).

## Verificado en Fase 0
- Claude Code 2.1.352 · Node v24.21.0 · npm 11.19.0 (Node ≥ 22.12 OK).
- Modelos probados con subagentes: `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5` respondieron su ID.
- `npm ci` OK (0 vulnerabilidades). `npm run build` OK en 2,19 s: bundle principal 514,77 kB (146,39 gzip), AdminDashboard 109,72 kB, CSS 183,58 kB. Coincide con la línea base de CONTEXTO §3. Aviso de chunk > 500 kB persiste.
- Playwright CLI 0.1.27 global (`playwright-cli`), `install` y `install --skills` hechos; usa Chrome del sistema.
- Impeccable 4.13.16 instalado en `.claude/` (proyecto, Claude Code, con `--no-hooks`). `npx impeccable detect src/` responde (solo regex: 16 archivos, sin parseo de página).
- Skills en `.claude/skills/`: impeccable, design-taste-frontend, playwright-cli, review-animations, emil-design-eng y el resto del paquete emilkowalski/skills.
- Subagentes del proyecto: `.claude/agents/pps-auxiliar-haiku.md` (model: claude-haiku-5-5, solo lectura) y `pps-especialista-opus.md` (model: claude-opus-5-5).
- `.claude/settings.json` con la plantilla de permisos del plan. Carpetas `research/baseline/` y `research/ig/` creadas.
- Chrome: extensión conectada, grupo de pestañas de la sesión creado (pestaña en blanco). No se visitó Instagram.

## Decisiones / notas
- Se conserva el `CLAUDE.md` real (más completo que la plantilla del plan).
- Impeccable instaló además 5 agentes `impeccable-*` con `model: inherit` (heredan Sonnet). Se mantienen; no usarlos para ejecutar comandos rutinarios.
- Emil: `npx skills add emilkowalski/skills` instaló todo su paquete (más de lo estrictamente necesario). Solo se usan review-animations y emil-design-eng; el resto queda inerte.
- Playwright añadió `.playwright-cli/` a `.gitignore` (único archivo rastreado modificado). También creó `.playwright/` y `skills-lock.json` (decidir al hacer commit si se versionan).
- Código de la aplicación, Supabase, commits y pushes: sin tocar.

## Hallazgo Fase 1
- `src/lib/supabase.js` incluye URL y clave publishable remotas como valor por defecto: `npm run dev` sin `.env` consulta el Supabase real. En pruebas usar `VITE_SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_PUBLISHABLE_KEY=placeholder npm run dev`. Revisar en Fase 5 (quitar el valor por defecto sin romper el despliegue).

## Pendiente inmediato
- Fase 2: investigación de marca (Instagram solo lectura, web). Skills y agentes ya visibles tras recargar.

## Problemas abiertos
- Las skills recién instaladas no se pueden confirmar como comandos hasta recargar la sesión.
- esbuild tiene un script postinstall sin aprobar (`npm install-scripts`); el build funciona igualmente.

## Comandos exactos de Playwright CLI
`playwright-cli open [url]` · `goto <url>` · `resize <w> <h>` · `screenshot --filename=<ruta>` (viewport; `--full-page` solo en checkpoints) · `snapshot` · `close` / `close-all` · `list`.
Tamaños: 375×812, 768×1024, 1440×900. Verificar flags exactos con `playwright-cli <cmd> --help` antes de usar.
