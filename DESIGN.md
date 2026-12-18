# DESIGN — P.P.S. · Promoción 2027 (sistema objetivo)

## Dirección
**"Institucional contemporáneo".** Marino profundo y papel claro, amarillo de cinta como único acento de acción, rotulación condensada pesada que hereda las letras de la insignia. Solemne por el himno y los 81 años (1946 → 2027); cercano por el tuteo. Registros: **brand** en la portada, **product** en votaciones, resultados y admin (ver `PRODUCT.md`).

### Opciones obvias rechazadas (anti-reflejo)
1. Inter / DM Sans / Onest (la actual) para todo: neutras, sin relación con la rotulación de la insignia.
2. Serif de moda (Playfair, Fraunces) en cursiva sobre fondo beige: cliché de "marca premium" y choca con la insignia grotesca.
3. Azul eléctrico + amarillo limón con degradado y tarjeta blanca flotante: el patrón SaaS actual.
4. Marino con partículas doradas y brillo que sigue al puntero (glassmorphism "premium"): decoración sin propósito, costosa en gama media.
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
Sin degradados de texto, sin sombras difusas grandes. Elevación: borde 1 px + sombra corta (`0 1px 0` y `0 8px 24px -16px`) solo en tarjetas interactivas.

## Tipografía (autoalojada con `@fontsource-variable`, `font-display: swap`; los subconjuntos latinos se precargan en `index.html` para que el titular no cambie de alto al cargar: CLS 0)
- **Archivo Variable** (eje `wdth`): títulos y etiquetas. Títulos de portada en `wdth 75–85`, `wght 800`, mayúsculas, tracking −0.01em. Echa la rotulación de la cinta.
- **Atkinson Hyperlegible Next Variable**: cuerpo, formularios, tablas. Diseñada para legibilidad; buen soporte de tildes y ñ.
- Escala producto (rem, base 16 px): 0.8125 (meta, mínimo) · 0.9375 · 1 · 1.125 · 1.375 · 1.75 · 2.25. Portada: título fluido `clamp(2.75rem, 11vw, 6.5rem)`. Nada por debajo de 12 px; kickers 12 px con tracking .08em, nunca monoespaciado.
## Espaciado, forma
Base 8 px (4/8/12/16/24/32/48/64/96). Radios: 8 (controles) · 12 (tarjetas) · 999 (insignias). Objetivos táctiles ≥ 44 px. Ancho de contenido 72 rem; lectura 40 rem.
## Componentes
- **Botón primario:** amarillo `--yellow`, texto marino, 48 px alto, peso 700. **Secundario:** borde marino/papel. **Texto:** subrayado fino.
- **Entradas:** 48 px, borde 1.5 px, etiqueta visible siempre, foco con anillo amarillo 3 px + borde marino.
- **Tarjeta de propuesta:** borde, imagen (prendas), estado como texto + icono, nunca solo color.
- **Cinta:** banda amarilla con filo marino para encabezados de sección (recurso de la insignia, una por pantalla).
## Imagen
Insignia en WebP (640 px, 88 kB) **solo en la intro** (una vez por sesión); la identidad en pantalla es tipográfica ("27", stickers, cinta). Ilustraciones de categoría: SVG en línea, formas simples marino/amarillo, con piezas animables. Prendas sin foto: portada SVG generada a partir del id (patrón de rayas, puntos o anillos + iniciales + "Prenda · 0N"), nunca un hueco plano. Sin fotos de archivo ni de personas: el alumnado es menor de edad; solo fotos del colegio sin personas, aportadas o aprobadas por la promoción. Inventario: `research/INFORME_CAMPANA2_MOTION.md`.
## Voz
Tuteo, español de Panamá, frases cortas con orgullo: "La promoción decide." "Tu voto cuenta cuando se aprueba." Verbos claros en botones: Entrar y votar · Enviar voto · Ver resultados.
## Estructura de páginas
- **Portada:** encabezado · héroe (insignia + titular + CTA) · acceso/registro (tarjeta + 3 pasos) · categorías · insignia y lema · pie.
- **Votaciones / Resultados:** navegación pública · cabecera compacta · selector de categoría · rejilla de propuestas.
- **Admin:** puerta de acceso sobria; panel con paleta re-tokenizada.
## Sistema de movimiento
El movimiento explica (causa → efecto, de dónde viene algo, qué cambió); no decora en bucle. **Nada se mueve solo indefinidamente** (WCAG 2.2.2): lo ambiental responde al scroll o al puntero. Diagnóstico y especificación de origen: `research/REVISION_OPUS_MOTION.md`.

**Arquitectura.** La portada se anima con CSS y JS ligero (0 kB de biblioteca). Motion for React (`motion/react`: `LazyMotion` + `m` + `domAnimation`, ≈45 kB gzip) vive solo en los chunks diferidos de Votaciones y Resultados, que se precargan en reposo. Scroll-driven (`animation-timeline`) y View Transitions son mejora progresiva dentro de `@supports`.
- `src/motion/tokens.js`: springs, curvas, duraciones, `prefersReducedMotion()`, `hasFinePointer()`.
- `src/motion/MotionProvider.jsx`: `LazyMotion strict` + `MotionConfig reducedMotion="user"` (envuelve cada página que usa Motion).
- `src/motion/hooks.js`: `useInViewOnce`, `usePauseOffscreen`, `setIntroPhase` (`html[data-intro]`).
- `src/motion/AnimatedNumber.jsx`: contador sin re-render por fotograma (escribe `textContent`), cifras tabulares y valor final en `sr-only`; el prop `play` lo sincroniza con otras piezas.
- `src/motion/view-transition.js`: `withViewTransition()` con `flushSync` y caída a actualización directa.
- `src/motion/HeroScene.jsx`: luces, collage con stickers arrastrables, cinta y `useHeroPointer` (parallax).
- `src/pages/public-motion.jsx`: `CategoryJumpNav` (indicador deslizante) y `PublicVoteStamp`.
- `src/styles/motion.css`: todo el CSS de movimiento (se importa el último).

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
- **Intro** (una vez por sesión): el sello sube y gira, el telón sube (640 ms) y libera la entrada del hero. Se omite con cualquier tecla o clic.
- **Hero:** las palabras suben desde su máscara (90 ms entre palabras); el "27" sube; los stickers caen con spring rebotado (+320/420/520 ms); la luz de antorcha florece detrás del 27; parallax de puntero por capas (−26 a 22 px); stickers arrastrables con ratón (elástico 0,6 y vuelta con rebote en 760 ms). Grano estático.
- **Cinta** "1946 · Por una patria grande · 2027": avanza con el scroll, nunca sola.
- **Pasos:** la línea se dibuja con el scroll y cada número se enciende al cruzarla.
- **Categorías:** aparición escalonada; las piezas de cada ilustración se mueven con hover o foco; al pulsar, la ilustración viaja hasta la cabecera de Votaciones (`cat-art`, 560 ms).
- **Legado:** banda de años 1946…2027 desplazada por el scroll; contador 1946 → 2027 al entrar en vista.
- **Cambio de página:** la cabecera se queda quieta (`site-header`), el subrayado del menú viaja (`nav-underline`) y la página nueva sube 18 px por encima de la vieja (360 ms, mezcla normal: sin velo gris). Sin View Transitions: entrada `rise`.
- **Votaciones:** el indicador se desliza entre pestañas; el bloque de categoría sale y entra (`AnimatePresence mode="wait"`); la palabra de categoría sube; la ilustración cae; una luz por categoría cambia de color (`@property --cat-accent`); las tarjetas entran escalonadas y se elevan 4 px; Ideas libres va inclinada y se endereza. Al votar: el formulario se convierte en sello con altura animada, el sello se estampa solo si el voto es nuevo y un anillo recorre la tarjeta (2,6 s).
- **Resultados:** al entrar en vista, barra, número y porcentaje arrancan a la vez (900 ms); "Mayor recuento" aparece después, y solo si hay más de una propuesta; el total de la cabecera cuenta.
- **Portadas generadas:** el patrón se desplaza y la prenda gira un poco con hover.

**Presupuesto.** JS inicial ≈145 kB gzip (sin Motion). CLS 0. Lighthouse móvil (build local, 18-dic-2026): portada 99 y 100 en las dos últimas pasadas (seis en total, entre 64 y 100: las bajas se deben a tareas largas «Unattributable» de la máquina, que no aparecen en la traza de la página), Votaciones 90 y Resultados 91 en carga en frío; accesibilidad, buenas prácticas y SEO 100.
## Sí / No
**Sí:** marino + amarillo con jerarquía clara, un foco por pantalla, texto legible en móvil, insignia grande y nítida. **No:** degradados de texto, tarjetas anidadas, texto de 9–11 px, mono con tracking, `!important`, restos de paleta verde, ornamentos heráldicos.
