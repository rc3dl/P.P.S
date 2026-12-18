# DESIGN — P.P.S. · Promoción 2027 (sistema objetivo)

## Dirección
**"Seda nocturna" (18-dic-2026, referencia: cascada de seda marino y oro aportada por el usuario).** Azul marino profundo y negro azulado, oro satinado con reflejos cálidos, curvas orgánicas, superficies en capas y luz ambiental. Rotulación condensada pesada heredada de la insignia; solemne por el himno y los 81 años (1946 → 2027), cercano por el tuteo. Registros: **brand** en la pantalla de acceso (cascada de seda en WebGL), **product** en votaciones, resultados y equipo (noche con cinta de seda ligera en SVG); el panel de administración con sesión conserva superficie clara de trabajo con cabecera marino y acentos de oro (ver `PRODUCT.md`).
**Reemplaza** la portada larga «Taste 2.6» (8 secciones, papeleta de práctica, FAQ…), que no cumplía la petición de «primero el login»; su código quedó archivado en `design-source/taste-2.6-portada/` (no se perdió).

### Opciones obvias rechazadas (anti-reflejo)
1. Inter / DM Sans / Onest (la actual) para todo: neutras, sin relación con la rotulación de la insignia.
2. Serif de moda (Playfair, Fraunces) en cursiva sobre fondo beige: cliché de "marca premium" y choca con la insignia grotesca.
3. Azul eléctrico + amarillo limón con degradado y tarjeta blanca flotante: el patrón SaaS actual.
4. ~~Marino con partículas doradas~~ — **superada por la petición expresa del usuario** (cascada de seda marino y oro con polvo dorado). Se mantiene lo que sí se descartó: brillo que sigue al puntero, glassmorphism con `backdrop-filter`, efectos en bucle en páginas internas.
5. Escudo heráldico genérico con pergamino y ornamento recargado: estética de colegio de los 90.

## Tokens (CSS, `oklch`)
| Token | Valor | Uso |
|---|---|---|
| `--navy-950` | `oklch(0.20 0.06 265)` | pie, fondos más profundos |
| `--navy-900` | `oklch(0.26 0.075 265)` `#10204F` | portada, texto de marca, botón secundario |
| `--navy-700` | `oklch(0.36 0.09 265)` | hover sobre marino, bordes sobre oscuro |
| `--yellow` | `oklch(0.84 0.17 85)` `#FCC411` | acción primaria, foco sobre oscuro, cifras |
| `--gold` | `oklch(0.70 0.12 80)` `#C8993E` | filetes, detalles, números de sección |
| `--red` | `oklch(0.54 0.19 27)` `#CE302E` | error y rechazo; la hormiga. Muy poco |
| `--laurel` | `oklch(0.62 0.14 142)` `#4C9748` | éxito/aprobado |
| `--paper` | `oklch(0.98 0.008 90)` | fondo de páginas de trabajo |
| `--paper-2` | `oklch(0.94 0.015 90)` | superficies hundidas, tablas |
| `--ink` | `oklch(0.24 0.06 265)` | texto principal sobre papel |
| `--ink-muted` | `oklch(0.45 0.04 265)` | texto secundario (≥ 4,5:1 sobre papel) |
**Seda (nuevo):** `--night-950/900/800` (fondos), `--silk-gold-hi/-gold/-gold-lo` (oro pálido/medio/oscuro), `--silk-hair` y `--silk-hair-strong` (filo dorado de tarjetas), `--gold-satin` y `--gold-satin-hover` (relleno de botón primario y marcas), `--surface-night` (superficie de tarjeta). `--yellow` pasó de amarillo vivo a oro satinado (`oklch(0.83 0.125 86)`), así que todo lo que lo usaba (admin incluido) lo hereda.
Sin degradados de texto: el oro de un titular es color sólido (`--silk-gold-hi`). Las tarjetas oscuras no usan `backdrop-filter` (coste con un canvas animado detrás): superficie opaca con filo dorado. Elevación: borde 1 px + `inset 0 1px 0` de luz + sombra larga y oscura.
**Temas.** `<html data-theme="night">` (todo lo público y la puerta del equipo) o `"paper"` (panel de administración con sesión), conmutado en `App.jsx`. `src/styles/theme-night.css` remapea `--paper/--ink/--line` y las superficies de las páginas públicas.

## Tipografía (autoalojada con `@fontsource-variable`, `font-display: swap`; los subconjuntos latinos se precargan en `index.html` para que el titular no cambie de alto al cargar: CLS 0)
- **Archivo Variable** (eje `wdth`): títulos y etiquetas. Títulos de portada en `wdth 75–85`, `wght 800`, mayúsculas, tracking −0.01em. Echa la rotulación de la cinta.
- **Atkinson Hyperlegible Next Variable**: cuerpo, formularios, tablas. Diseñada para legibilidad; buen soporte de tildes y ñ.
- Escala producto (rem, base 16 px): 0.8125 (meta, mínimo) · 0.9375 · 1 · 1.125 · 1.375 · 1.75 · 2.25. Portada: título fluido `clamp(2.75rem, 11vw, 6.5rem)`. Nada por debajo de 12 px; kickers 12 px con tracking .08em, nunca monoespaciado.
## Espaciado, forma
Base 8 px (4/8/12/16/24/32/48/64/96). Radios: 8 (controles) · 12 (tarjetas) · 999 (insignias). Objetivos táctiles ≥ 44 px. Ancho de contenido 72 rem; lectura 40 rem.
## Componentes
- **Botón primario:** oro satinado `--gold-satin` con luz interior, texto marino, 48 px alto, peso 700. **Secundario:** borde marino/papel. **Texto:** subrayado fino.
- **Entradas:** 48 px, borde 1.5 px, etiqueta visible siempre, foco con anillo de oro 3 px (sobre noche: borde y anillo `--silk-gold`).
- **Tarjeta de propuesta:** borde, imagen (prendas), estado como texto + icono, nunca solo color.
- **Cinta:** banda amarilla con filo marino para encabezados de sección (recurso de la insignia, una por pantalla).
## Imagen
Insignia en WebP (640 px) **pequeña (36 px) en la cabecera de la tarjeta de acceso**; ya no hay intro. La identidad en pantalla es tipográfica ("27" en oro satinado) y la seda. Las cabeceras internas llevan una cinta SVG en línea (variable `--silk-ribbon`, estática). Ilustraciones de categoría: SVG en línea, formas simples marino/amarillo, con piezas animables. Prendas sin foto: portada SVG generada a partir del id (patrón de rayas, puntos o anillos + iniciales + "Prenda · 0N"), nunca un hueco plano. Sin fotos de archivo ni de personas: el alumnado es menor de edad; solo fotos del colegio sin personas, aportadas o aprobadas por la promoción. Inventario: `research/INFORME_CAMPANA2_MOTION.md`.
## Voz
Tuteo, español de Panamá, frases cortas con orgullo: "La promoción decide." "Tu voto cuenta cuando se aprueba." Verbos claros en botones: Entrar y votar · Enviar voto · Ver resultados.
## Estructura de páginas
- **Acceso (inicio, 18-dic-2026):** una sola pantalla de `100dvh`, sin scroll en escritorio ni en móvil. Composición: fondo GhostFibers (React Bits) a pantalla completa (`src/ghost-fibers/`: fibras de oro sobre marino, velocidad 0,28), titular «La promoción decide.» a la izquierda (arriba en móvil), tarjeta de acceso a la derecha (abajo en móvil, dejando una ventana de seda en medio), pie con «Pausar animación» y «Equipo de la promoción». La tarjeta conserva intacta la lógica de autenticación (Google, código de seis dígitos, registro de cuatro nombres + grupo, perfil, estados de cuenta) y la insignia en pequeño. Veladura oscura (`.login-screen::before`) para garantizar contraste del texto sobre el oro.
- **Votaciones / Resultados:** navegación pública · cabecera compacta · selector de categoría · rejilla de propuestas.
- **Admin:** puerta de acceso sobria; panel con paleta re-tokenizada.
## Sistema de movimiento
El movimiento explica (causa → efecto, de dónde viene algo, qué cambió); no decora en bucle. **Nada se mueve solo indefinidamente** (WCAG 2.2.2): lo ambiental responde al scroll o al puntero. Diagnóstico y especificación de origen: `research/REVISION_OPUS_MOTION.md`.

**Arquitectura.** El fondo del acceso es la única pieza 3D: GhostFibers (WebGL2, sin dependencias; `src/ghost-fibers/GhostFibers.jsx` es el original de React Bits, `FibersScene.jsx` fija la paleta oro/marino y el movimiento lento), cargado diferido (chunk ≈ 10 kB gzip), con degradado CSS inmediato como póster y como alternativa sin WebGL2, y estado `bgStatus` (`loading | live | static | fallback`) en `Home`. El resto de la aplicación usa CSS y JS ligero (0 kB de biblioteca). Motion for React (`motion/react`: `LazyMotion` + `m` + `domAnimation`, ≈45 kB gzip) vive solo en los chunks diferidos de Votaciones y Resultados. Scroll-driven y View Transitions son mejora progresiva dentro de `@supports`.
**Cascada de seda (estrategia de coste).** Un triángulo, un programa, un búfer, creados una vez; compilación sin bloquear (`KHR_parallel_shader_compile`; sin ella, a reposo); seis cintas en un bucle del shader (compila ≈ 4× más rápido que seis copias) con salida temprana fuera de cada cinta; polvo y bokeh por celdas (sin partículas JS); resolución interna = escala × DPR ≤ 1,5 con cinco niveles (1, 0,8, 0,64, 0,5, 0,4) que **solo baja** si el intervalo medio entre fotogramas supera 44 ms (sin oscilar); tope ≈ 30 fps; el bucle se detiene con la pestaña oculta, fuera de vista (`IntersectionObserver`), tras 45 s sin actividad, con el botón «Pausar animación» (WCAG 2.2.2) y al salir de la pantalla de acceso (desmontaje: libera programa y búfer); con `prefers-reduced-motion` pinta un único fotograma y no abre bucle; puntero fino desplaza capas ≤ 7 px y la luz (suavizado en JS, sin re-render de React). Sin WebGL o con contexto perdido: SVG estático.
- `src/motion/tokens.js`: springs, curvas, duraciones, `prefersReducedMotion()`, `hasFinePointer()`.
- `src/motion/MotionProvider.jsx`: `LazyMotion strict` + `MotionConfig reducedMotion="user"` (envuelve cada página que usa Motion).
- `src/motion/hooks.js`: `useInViewOnce`, `usePauseOffscreen`.
- `src/motion/AnimatedNumber.jsx`: contador sin re-render por fotograma.
- `src/motion/view-transition.js`: `withViewTransition()` con `flushSync` y caída a actualización directa.
- `src/pages/public-motion.jsx`: `CategoryJumpNav` (indicador deslizante) y `PublicVoteStamp`.
- `src/styles/motion.css`: CSS de movimiento de las páginas internas (se importa el último). `HeroScene.jsx` y la intro de la insignia se retiraron (el primero, archivado en `design-source/`).

**Tokens.**
| Spring (Motion) | visualDuration / bounce | Uso |
|---|---|---|
| `press` | 0.15 / 0 | pulsación |
| `lift` | 0.3 / 0.2 | elevación de tarjetas |
| `indicator` | 0.38 / 0.14 | indicador de pestaña |
| `stamp` | 0.45 / 0.38 | sello de voto |
| `drop` | 0.6 / 0.32 | ilustración de categoría que cae |
| `release` | 0.5 / 0.42 | soltar algo arrastrado |

CSS: `--ease-out` cubic-bezier(.23,1,.32,1) · `--ease-in-out` (.65,0,.35,1) · `--ease-spring` `linear()` (≈10 % de rebote) · `--ease-spring-bouncy` `linear()` (≈19 %). Duraciones: salida 150 ms · entrada 320 ms · cambio de bloque 340 ms · contador 900 ms (1400–1800 ms en cifras de cabecera). Escalonado 60–90 ms, como mucho 6 elementos.

**Reglas.**
- Solo `translate`/`rotate`/`scale` (propiedades individuales) y `opacity`. Excepción acotada: la altura `auto` del bloque de voto al pasar de formulario a sello.
- Entradas con `animation-fill-mode: backwards`, nunca `both`: al acabar no dejan un `transform` fijado que anule hover o inclinación (defecto D1).
- Las propiedades individuales componen con el `transform` de Motion: la inclinación de Ideas libres es `rotate` y la elevación de Motion es `y`.
- Salidas más rápidas que entradas. Todo interrumpible: transiciones CSS (se reorientan), springs de Motion y WAAPI para la vuelta del sticker.
- Hover solo con `(hover: hover) and (pointer: fine)`; en táctil, `:active` con escala.
- **Reduced motion:** el contenido aparece al instante; sin parallax, scroll-driven ni View Transitions; Motion con `reducedMotion="user"`; la intro es un fundido de 150 ms; los números muestran ya el valor final.

**Catálogo.**
- **Acceso (coreografía de entrada, una vez por visita):** la cascada barre desde la derecha y aparece (1,7 s, ease-out-quint, en el shader) y el lienzo funde (700 ms) · el titular sube 8 px y aparece (700 ms, +120 ms) · la tarjeta de acceso aparece y sube 14 px (560 ms, +320 ms). Los campos del formulario no se mueven (los lleva la tarjeta). La seda deriva despacio hasta que el usuario se detiene 45 s o la pausa.
- **Cambio de página:** la cabecera se queda quieta (`site-header`), el subrayado del menú viaja (`nav-underline`) y la página nueva sube 18 px por encima de la vieja (360 ms, mezcla normal). Sin View Transitions: entrada `rise`.
- **Votaciones:** el indicador se desliza entre pestañas; el bloque de categoría sale y entra (`AnimatePresence mode="wait"`); la palabra de categoría sube; la ilustración cae; una luz por categoría cambia de color (`@property --cat-accent`; en noche todas las luces son oro o azul, sin rojo ni verde); las tarjetas entran escalonadas y se elevan 4 px; Ideas libres va inclinada y se endereza. Al votar: el formulario se convierte en sello con altura animada, el sello se estampa solo si el voto es nuevo y un anillo recorre la tarjeta (2,6 s).
- **Resultados:** al entrar en vista, barra, número y porcentaje arrancan a la vez (900 ms); «Mayor recuento» aparece después, y solo si hay más de una propuesta; el total de la cabecera cuenta.
- **Portadas generadas:** el patrón se desplaza y la prenda gira un poco con hover.
- **Páginas internas: sin más movimiento.** La cinta de seda de las cabeceras es estática a propósito: nada de segunda cascada ni bucles.

**Presupuesto.** JS inicial ≈ 143 kB gzip (índice 75,8 + compartido 63,9 + resto; antes 146) más el chunk diferido del shader 5,4 kB; CSS 10,7 kB gzip (antes 11,9). Medido el 18-dic-2026 en el PC de desarrollo (GPU AMD integrada, Chrome): shader ≈ 5,7 ms/fotograma a 1152×720 (≈ 4 ms a 922×576; ≈ 10 ms a 1440×900 a escala 1), hilo principal 2,3 % en escritorio y 10,1 % con CPU ×4 (móvil emulado), 0 tareas largas en ejecución, 31 fps con el bucle activo y 0 en pausa, heap 4 MB. Lighthouse móvil simulado (sin GPU, WebGL por software): tres pasadas finales 75 / 76 / 64 (la última por TBT 410 ms), LCP ≈ 4,5 s, CLS 0 (antes: 77, TBT 0 ms, LCP 4,1 s, CLS 0). **No medido:** GPU de gama media real de teléfono, Safari/Firefox, batería.
## Sí / No
**Sí:** marino + oro satinado con jerarquía clara, un foco por pantalla, texto legible en móvil sobre la seda, insignia pequeña y nítida. **No:** degradados de texto, `backdrop-filter` sobre el canvas, una segunda cascada o cinta animada en páginas internas, tarjetas anidadas, texto de 9–11 px, mono con tracking, `!important`, restos de paleta verde, ornamentos heráldicos.
