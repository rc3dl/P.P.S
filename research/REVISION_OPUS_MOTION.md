# Revisión especializada Opus · Estado visual y motion design (17-dic-2026)

Autor: sesión Claude Opus 5.5 (revisión directa; `pps-visual-reviewer` no se invocó para no duplicar la misma evaluación).
Destinatario: Sonnet 5.5, para la siguiente etapa de implementación.
Alcance: solo diagnóstico. No se modificó código, datos ni Supabase; sin commits.

Leyenda: **[D]** defecto observable y reproducible · **[R]** recomendación de diseño · **[P]** preferencia subjetiva.

---

## 0. Evidencia usada

- Capturas existentes `research/after/v2-*.png` (hechas entre las 23:12 y las 23:16, prácticamente al mismo tiempo que la última edición del código). Siguen siendo representativas, salvo lo indicado en §1.11.
- Capturas nuevas (Playwright, sesión `default` reutilizada) en `research/opus-review/`:
  - `intro-t0.png` / `intro-t1.png`: intro con insignia (t≈0) y hero justo después (1280×720).
  - `home-legacy-1440.png`: categorías y sección de legado actuales.
  - `votaciones-prenda-768.png`: tarjetas de propuesta a 768.
  - `resultados-375.png`: tarjeta de resultado en móvil.
- Medidas con `getComputedStyle` en el navegador (ver D1, D3 y §1.11).
- Lectura de `src/styles/*.css`, `src/pages/public-shared.jsx` (Reveal, CountUp, IntroSplash), `VotingPage.jsx` y `App.jsx`.

---

## 1. Defectos observables (arreglar primero, sin dependencias nuevas)

### D1 · Alta · La animación de entrada anula el tilt, el hover y el press de las tarjetas de propuesta
- `public.css`: `.public-proposal-grid > * { animation: rise … both; }`. Con `fill-mode: both` el último fotograma (`transform: none`) **sigue aplicado** y, en la cascada, gana a cualquier declaración normal de `transform`.
- Medido a 1440 en `#votaciones/libre`: `--tilt: -0.6deg`, pero `transform: matrix(1,0,0,1,0,0)`, también con el cursor encima. En `#votaciones/prenda`, al pasar el cursor, el transform sigue siendo la identidad (solo cambia el borde).
- Consecuencia: la "leve inclinación en escritorio" de Ideas libres que `PROGRESS.md` daba por hecha **no se ve**; el levantamiento al pasar el cursor (`translateY(-3px)`) y el press (`scale(.992)`) de todas las tarjetas de propuesta no funcionan.
- Arreglo: que `@keyframes rise` anime `translate` y `opacity` (propiedades individuales que no chocan con `transform`/`rotate`), o usar `animation-fill-mode: backwards`. Aplicar el mismo criterio a `.hero-copy > *`, `.page-transition > *` y `.auth-feedback`: hoy no rompen nada visible, pero tienen el mismo patrón y son frágiles.

### D2 · Alta · La intro tapa la coreografía de entrada del hero
- Tiempos actuales: texto del hero de 0 a ~500 ms, "27" de 120 a 680 ms, stickers de 360 a 1080 ms; la intro cubre de 0 a 1500 ms y después se desvanece en 380 ms.
- Consecuencia: en la primera visita, el usuario nunca ve la entrada del hero; cuando la intro desaparece, el hero ya está quieto (`intro-t1.png`). El movimiento más trabajado de la portada se pierde justo en la visita que más importa.
- Arreglo mínimo: que la entrada del hero empiece cuando sale la intro (por ejemplo, `data-intro="done"` en `<html>` y animaciones condicionadas a ese atributo). Arreglo completo: el traspaso de §4.1.

### D3 · Media · El sello de voto se anima en cada carga, no cuando se vota
- `VotingPage.jsx:273-274` renderiza `PublicVoteStamp` para cualquier `existingVote`; el `stamp-pop` (con `both`) se ejecuta en cada visita y en cada cambio de categoría (medido: `animationName: stamp-pop` en un voto preexistente).
- Consecuencia: el movimiento anuncia un acontecimiento que no acaba de ocurrir y pierde su valor de confirmación.
- Arreglo: animar solo en la transición de "sin voto" a "voto enviado" dentro de la sesión (marca local `justVoted` tras un envío correcto). Los votos existentes se muestran estáticos.

### D4 · Media · Barras y números de resultados van desincronizados
- Las barras (`bar-grow`) se animan al montarse, por CSS y sin IntersectionObserver; `CountUp` empieza al entrar en pantalla.
- En móvil, la barra de una tarjeta situada bajo el pliegue termina de animarse antes de verse, y el número cuenta después. Dos movimientos que expresan el mismo dato no comparten ni disparador ni curva.
- Arreglo: un solo disparador por tarjeta (IO, o `animation-timeline: view()` con `@supports`) que gobierne barra y número con la misma duración y la misma curva.

### D5 · Baja-media · CountUp parpadea, provoca un re-render por fotograma y cambia de ancho
- `useState(target)` y, ya pintado, `setN(0)` en `useEffect`: durante un fotograma se ve el valor final, después 0 y luego la cuenta.
- `setN` en cada `requestAnimationFrame` provoca un re-render de React por fotograma y por contador.
- No hay `font-variant-numeric: tabular-nums` en ningún CSS, así que el número cambia de ancho mientras cuenta (desplazamiento de la línea en "38 votos").
- Arreglo: escribir `textContent` mediante una `ref` (sin estado), arrancar desde 0 antes de pintar (`useLayoutEffect`) solo si hay movimiento y añadir `tabular-nums` a los números animados.

### D6 · Baja · Hover pegado en táctil en la marca "27"
- `shell.css`: `.brand:hover .brand-mark { rotate(-6deg) }` está fuera de `@media (hover: hover) and (pointer: fine)`. En móvil, la marca queda girada tras un toque.

### D7 · Baja · La intro no se puede omitir con el teclado
- `IntroSplash` es un `div role="presentation"` con `onClick`. No responde a Esc ni a otras teclas y, durante 1,5 s, tapa el enlace "Saltar al contenido" (ambos tienen `z-index: 100`).
- Arreglo: cerrarla con cualquier tecla o puntero y, mientras esté activa, dejar el fondo `inert`. Ya respeta reduced-motion (500 ms).

### D8 · Media · Ruido de etiquetas en Votaciones (jerarquía, no movimiento)
- "02 · IDENTIDAD" aparece tres veces en la misma pantalla: en el hero, en la cabecera de la categoría y en cada tarjeta ("02 · IDENTIDAD · PROPUESTA INDIVIDUAL"). El nombre de la categoría aparece dos veces en grande (en el hero y en la cabecera de la sección).
- En 375 el hero acumula cuatro líneas de kicker (`v2-nombres-m2.png`) antes del contenido.
- Recomendación: un kicker en el hero; cabecera de sección sin repetir el título del hero (o eliminarla y dejar el contador); en las tarjetas, solo el estado.

### D9 · Media · El marcador de imagen de propuesta parece un placeholder
- Las propuestas sin imagen muestran el mismo bloque marino plano "P.P.S. · PROPUESTA DE VESTUARIO" (`votaciones-prenda-768.png`, `resultados-375.png`). Con varias propuestas, la rejilla se ve como una plantilla vacía.
- Recomendación: una portada generativa por propuesta, en SVG, a partir de su `id` (patrón + ilustración de la categoría + iniciales del título), determinista y sin red. Ver §4.6.

### D10 · Media · Composiciones vacías
- Una categoría con una sola propuesta deja dos tercios de la fila vacíos a 1440 (Nombres, Ideas libres, Resultados).
- La columna de pasos del bloque de acceso termina unos 330 px antes que la tarjeta de acceso.
- Las tarjetas de categoría de la portada (15rem de alto) llevan una ilustración pequeña arriba a la izquierda y un gran vacío central.
- Recomendación: con 1 o 2 propuestas, una tarjeta destacada más ancha (`grid-column: span 2` o un diseño editorial horizontal); ilustraciones de categoría más grandes y con vida (§4.3); en la columna de pasos, una línea de progreso (§4.2).

### 1.11 · Descartados (la captura estaba desfasada, no son defectos)
- En `v2-home-full.png` el "1946" del legado aparece pequeño y blanco, y "Saltar al contenido" aparece visible. **No se reproduce en el estado actual**: `.legacy-year` mide 144 px en amarillo (`home-legacy-1440.png`) y `.skip-link` está en `top: -64px` sin foco.
- El cero con barra ("Ø propuestas", "0/500") es un rasgo de diseño de Atkinson Hyperlegible para la legibilidad. **[P]** Se puede mantener.

---

## 2. Lo que está bien resuelto y debe conservarse

- Identidad: paleta medida sobre la insignia, Archivo condensada para titulares y Atkinson Hyperlegible para el texto. El hero tipográfico "LA PROMOCIÓN DECIDE." con el "27" y los stickers es la mejor pieza: juvenil, con carácter y nada institucional. **Conservar la composición y darle movimiento, no sustituirla.**
- Asociación de color por categoría que ya existe en los stickers: Prendas en blanco, Nombres en rojo e Ideas libres en verde laurel. Es una base natural para los acentos por categoría (§4).
- Tarjeta-cartel de Nombres y concepto de "notas" de Ideas libres (falta que el tilt se vea, D1).
- Ilustraciones duotono de categoría (camiseta, cartas PN, órbita): coherentes y animables por partes en SVG.
- Insignia solo en la intro; admin sobrio y re-tokenizado; reduced-motion global en `base.css`; accesibilidad 100 y CLS 0 en Lighthouse; curva `--ease-out` (0.23, 1, 0.32, 1) bien elegida.
- La guardia de Supabase en DEV y el modo `?preview=` solo en DEV.

---

## 3. Diagnóstico de movimiento y fondos

### 3.1 Inventario actual
| Movimiento | Dónde | Tipo |
|---|---|---|
| `rise` (opacidad + 12 px) | hero, `page-transition`, rejilla de propuestas, avisos | entrada única |
| `sticker-in` y "27" | hero de la portada | entrada única (oculta por la intro, D2) |
| `Reveal` (IO, 18 px) | **solo** en `access-grid` | entrada al hacer scroll |
| `bar-grow` y `CountUp` | resultados | entrada (desincronizada, D4) |
| `stamp-pop` | sello de voto | entrada (en cada carga, D3) |
| `seal-in` | intro | entrada |
| hover/press | tarjetas de categoría, propuesta (rota, D1), nav, marca | transiciones CSS |

**Veredicto:** todo el movimiento es de entrada única (opacidad más 12-18 px) o un hover. No hay springs, transiciones de layout, animaciones de salida, transición entre páginas con continuidad, movimiento ligado al scroll ni fondos vivos. Es elegante, pero **no cumple el criterio de aceptación del usuario** (sección 10 del prompt: "las animaciones se limitan a fades y hovers", "fondos predominantemente planos"). Además, tres de las piezas existentes no se ven o están mal disparadas (D1, D2, D3).

### 3.2 Páginas que se sienten estáticas o vacías
1. **Votaciones (las tres categorías):** hero marino plano con la ilustración a la derecha, pestañas que cambian de golpe y una rejilla con huecos. Es la página donde ocurre la acción principal y la que tiene menos vida. **Máxima prioridad.**
2. **Resultados:** hero plano con un bloque "PROMOCIÓN 27 P.P.S." estático y tarjetas con barras. Es la oportunidad natural para un gráfico que se construya.
3. **Portada, por debajo del hero:** las secciones de pasos, categorías y legado son estáticas; solo el bloque de acceso tiene `Reveal`.
4. **Portada, hero:** tiene la mejor composición, pero un fondo plano y una entrada que no se ve.

### 3.3 Fondos: cuáles enriquecer y cuáles deben quedar tranquilos
| Superficie | Decisión | Por qué |
|---|---|---|
| Hero de la portada | **Enriquecer:** luz ambiental (dos radiales grandes, amarillo y marino claro, deriva lenta), grano estático y un "2027" gigante en contorno al fondo con parallax suave | Primera impresión; hoy es un marino plano |
| Cinta "1946 · POR UNA PATRIA GRANDE · 2027" | **Animar:** marquee lento | Pieza de identidad que ya pide continuidad |
| Heroes de Votaciones y Resultados | **Enriquecer por categoría:** luz de acento del color de su sticker y la ilustración con movimiento ambiental | Diferencia las categorías y quita el aspecto de plantilla |
| Legado (marino) | **Enriquecer con el scroll:** banda tipográfica de años (1946 … 2027) ligada al scroll | Cuenta "una promoción tras otra" |
| Pasos y categorías (papel) | **Suave:** solo patrón geométrico muy tenue o ninguno; el movimiento va en los componentes | Contraste de ritmo con las secciones oscuras |
| Tarjeta de acceso, formularios, comentario y botón de voto | **Tranquilo por diseño** | Introducción de datos y decisión: el movimiento ambiental compite con el foco |
| Números de resultados | **Tranquilo** tras la entrada | Dato funcional; no debe moverse mientras se lee |
| Admin completo | **Tranquilo** (solo feedback de estado) | Herramienta de trabajo; quedó fuera de la campaña 2 a propósito |
| Estados de error y vacíos | Tranquilo, salvo una ilustración con movimiento ambiental mínimo | Claridad |

---

## 4. Especificación para Sonnet: experiencias y componentes

Valores orientativos; ajustarlos al verlos en movimiento. Las springs se expresan como en Motion (`visualDuration` en s y `bounce`).

### 4.1 Intro → hero (secuencia y traspaso)
- 0–700 ms: `seal-in` de la insignia (se mantiene).
- 900 ms: el fondo de la intro sale con un barrido hacia arriba (`clip-path: inset(0 0 100% 0)`, 520 ms, `--ease-out`) mientras la insignia se escala a 0.6 y se desvanece.
- Durante el barrido empieza la entrada del hero (§4.2). Total ≤ 1,6 s. Omitible con cualquier tecla o toque (D7).
- Reduced-motion: insignia estática durante 500 ms y corte con fundido de 150 ms, sin barrido.

### 4.2 Hero de la portada
- **Revelado tipográfico con máscara:** cada línea (LA / PROMOCIÓN / DECIDE.) sube del 100 % a 0 dentro de un contenedor con `overflow: clip`; 650 ms, `--ease-out`, desfase de 80 ms entre líneas. El "27" sube desde su máscara 120 ms después.
- **Stickers con física:** caen con una spring (`visualDuration .6, bounce .3`, desfase de 90 ms) hasta su rotación `--r`. En puntero fino siguen el cursor con un parallax de ±8 px con muelle. **Se pueden arrastrar** (drag con `dragSnapToOrigin`) en escritorio y en táctil: un gesto juvenil que no estorba. `aria-hidden` se mantiene.
- **Fondo:** una capa `::before` con dos `radial-gradient` grandes; se anima solo su `transform` (deriva de 24 s, `alternate`), nunca `background-position` ni `filter`. El grano va como PNG o SVG estático. Se pausa fuera de pantalla con IO.
- **Cinta:** marquee "1946 · POR UNA PATRIA GRANDE · 2027 ·" duplicada, `translateX(-50%)` en 40 s lineal. Se pausa con hover o foco y fuera de pantalla; con reduced-motion queda estática y centrada (como ahora).
- **Pasos:** línea vertical que une 1 → 2 → 3 y se rellena con el scroll (`animation-timeline: view()` con `@supports`; sin soporte, IO). Cada círculo pasa de contorno a relleno al entrar.

### 4.3 Tarjetas de categoría (portada)
- Ilustración más grande (unos 9-10rem en escritorio), centrada en el vacío actual.
- Movimiento por partes al pasar el cursor o al enfocar, en SVG con transform y `transform-box: fill-box`: la camiseta se balancea ±4°, las cartas P y N se abren en abanico y la órbita gira y el nodo recorre su trayectoria. En táctil, un único ciclo ambiental al entrar en pantalla.
- Press con spring (`scale .97`, `visualDuration .15, bounce 0`).
- **Elemento compartido:** al pulsar una tarjeta, su ilustración viaja hasta la ilustración del hero de Votaciones (View Transition con `view-transition-name: cat-art-<id>`). Es la "animación compartida entre componentes" con más sentido del proyecto.

### 4.4 Transiciones entre páginas (rutas por hash)
- Envolver la navegación de `App.jsx` (`navigate` y `hashchange`) en `document.startViewTransition` cuando exista, con `flushSync` para el render de React. Sin soporte: el comportamiento actual.
- La cabecera queda fija (`view-transition-name: site-header`). El contenido saliente se desvanece en 150 ms y el entrante entra en 280 ms con 16 px. El título del hero se funde con un ligero desplazamiento.
- El subrayado amarillo de la nav activa se desliza entre "Votaciones" y "Resultados" (nombre de view transition propio o `layoutId`).
- Duración total < 400 ms. No bloquear el foco: después de la transición, el foco va a `#main-content` (como ahora).

### 4.5 Votaciones
- **Pestañas de categoría (`CategoryJumpNav`):** indicador móvil compartido (`layoutId`, `visualDuration .35, bounce .15`) en lugar del cambio instantáneo de fondo y borde. En móvil, las tres pestañas apiladas ocupan unos 250 px: evaluar un segmentado horizontal desplazable.
- **Cambio de categoría:** la rejilla sale y entra con `AnimatePresence mode="popLayout"`; las tarjetas entran escalonadas a 60 ms con spring.
- **Tarjetas:** lift con spring (y −4, `bounce .15`) y press (`scale .985`), una vez corregido D1. En Ideas libres, el tilt existe de verdad y al pasar el cursor se endereza con spring.
- **Secuencia de voto (solo en la transición real, D3):** el botón pasa a estado de carga sin cambiar de ancho, luego el panel de comentario colapsa con animación de altura (layout), el panel de estado se expande, el sello cae con spring (`scale .6→1`, `rotate -12→0`, `visualDuration .45, bounce .35`) y el borde de la tarjeta destella una vez en laurel o amarillo. Sin confeti.
- **Textarea de comentario:** crece con su contenido mediante animación de altura; el contador `0/500` usa `tabular-nums`.
- Composición con 1 o 2 propuestas: ver D10.

### 4.6 Portada generativa de propuesta (sustituye al marcador plano, D9)
- Componente `ProposalCover` en SVG, determinista a partir de `proposal.id`: fondo del color de la categoría, patrón geométrico (rayas, puntos o laurel) elegido con la semilla, ilustración de la categoría a gran escala y recortada, e iniciales o primera palabra del título en Archivo condensada.
- Movimiento: muy leve al pasar el cursor (patrón desplazado 6 px). Sin red y sin coste de imagen.
- Si la propuesta real trae imagen, se usa la imagen (no cambia el contrato de datos).

### 4.7 Resultados
- Por tarjeta: barra y número con el **mismo disparador** y la misma curva (D4). La barra puede ir de 0 a `--p` con una spring sin rebote.
- Con varias propuestas: entrada escalonada por orden de votos (primero la ganadora o al revés, decisión de diseño) y la propuesta en cabeza marcada con un barrido de acento laurel. Solo se muestran datos publicados, como ahora.
- Hero: el bloque "PROMOCIÓN 27" pasa a ser un **contador total** animado (votos publicados) con `tabular-nums`, o un "27" que se dibuja con su trazo.
- Pestañas: el mismo indicador móvil que en Votaciones.

### 4.8 Legado
- Banda de años (1946 … 2027) en Archivo condensada en contorno, desplazada horizontalmente por el scroll (`animation-timeline: view()`); el "1946" amarillo cuenta hasta "2027" una sola vez al entrar (odómetro con `tabular-nums`).

### 4.9 Componentes y estructura propuestos
```
src/motion/
  tokens.js          springs (press, lift, indicator, stamp, drop) y duraciones; mismas cifras que --dur-* en CSS
  MotionProvider.jsx LazyMotion + MotionConfig reducedMotion="user"
  RevealText.jsx     revelado por líneas con máscara (hero, títulos de sección)
  Reveal.jsx         sustituto del actual: scroll-driven con @supports y fallback IO
  AnimatedNumber.jsx ref + textContent, tabular-nums, disparador compartido
  ResultBar.jsx      barra y número coordinados
  TabIndicator.jsx   indicador compartido (layoutId)
  PressableCard.jsx  lift/press con spring
  Marquee.jsx        cinta pausable
  AmbientBackdrop.jsx luces y grano; IO para pausar
  useViewTransition.js wrapper de navegación con fallback
```
Documentar el sistema en `DESIGN.md` (sección "Sistema de movimiento"); es además el pendiente nº 4 de la campaña 2.

---

## 5. Herramientas y bibliotecas (decisión)

Situación actual: React 19, Vite 7 y **ninguna biblioteca de animación**. El bundle principal ya pesa unos 515 kB, con aviso de chunk mayor de 500 kB.

| Opción | Decisión | Motivo |
|---|---|---|
| **Motion for React** (`motion`, import `motion/react`) | **Adoptar** como biblioteca única de JS | Springs, `layoutId`, `AnimatePresence` (salidas), gestos (drag, tap y hover) y `MotionConfig reducedMotion="user"`. Usar `LazyMotion` + `m` y cargar las funciones de forma diferida: según la documentación oficial, el componente completo ronda los 43 kB y con LazyMotion la carga inicial baja a unos 5 kB; `domAnimation` y `domMax` (este último hace falta para drag + layout/`layoutId`) se cargan aparte. Comprobar las cifras al instalar. |
| CSS nativo: scroll-driven animations (`animation-timeline: view()`) | **Usar** para reveals y parallax, siempre dentro de `@supports` | Sin JS y fuera del hilo principal. Chrome y Edge 115+, Safari 26; en Firefox ha llegado o está llegando por defecto (comprobar en MDN o caniuse antes de depender de ello). Fallback: el IO actual. |
| View Transitions API (mismo documento) | **Usar** para el cambio de ruta y la ilustración compartida | Baseline desde octubre de 2025 (Firefox 144; Safari 18+); Firefox no implementa los *types* de view transition, así que no conviene depender de ellos. Fallback: sin transición. |
| GSAP | **No por ahora** | Redundante con Motion. Solo estaría justificado por SplitText o MorphSVG en la intro (sus plugins son gratuitos desde 2025; verificar la licencia antes). No instalar las dos. |
| Canvas 2D / WebGL / Three.js | **No** | No hay una pieza que lo justifique; Three.js añade cientos de kB y pesa en la GPU de Android de gama baja (el público son estudiantes con móviles variados). Las luces y el grano se consiguen con CSS y una imagen estática. |
| Lenis u otras de smooth scroll / scroll-jacking | **No** | Perjudican la navegación, la accesibilidad y el scroll nativo en móvil. |

Skills ya instaladas útiles para la implementación (no hay que instalar nada): `improve-animations` (auditoría y planes), `choreograph` (secuencias del hero y del voto), `animate`, `interrupt-ui` (pestañas y transiciones interrumpibles), `animation-performance`, `review-animations`, `gestures` (stickers arrastrables) y `emil-design-eng`. Regla de `CLAUDE.md`: una skill de diseño pesada por paso.

---

## 6. Prioridades para Sonnet

**P0 · Defectos (CSS/JSX existente, sin dependencias):** D1, D2 (versión mínima), D3, D4, D5, D6 y D7. Rápidos y con efecto visible inmediato (el tilt y el hover vuelven a funcionar y la entrada del hero se ve).

**P1 · Sistema de movimiento:** instalar `motion` con LazyMotion, crear `src/motion/` (§4.9), sustituir `Reveal` y `CountUp` y documentarlo en DESIGN.md.

**P2 · Experiencias, por este orden:**
1. Votaciones: pestañas con indicador, cambio de categoría, secuencia de voto y portada generativa (D9). Es la página con más uso y menos vida.
2. Hero de la portada: revelado con máscara, stickers con física y arrastrables, fondo ambiental, marquee y traspaso desde la intro (§4.1).
3. Transiciones entre páginas y elemento compartido de categoría (§4.3, §4.4).
4. Resultados: gráfico coordinado y contador en el hero.
5. Pasos y legado ligados al scroll.

**P3 · Jerarquía y composición:** D8 y D10.

**Exceso innecesario (no hacer):** WebGL/Three.js, cursor personalizado, smooth scroll, parallax sobre texto de lectura, movimiento en el admin, animaciones infinitas en tarjetas, confeti al votar, animar acciones de teclado y transiciones de página de más de 400 ms.

**Fotografías HD:** se mantiene la decisión de no descargar stock. Una foto genérica de stock haría la web *más* plantilla, no menos. La única fotografía con valor real sería del propio colegio (fachada, patio, objetos) **sin personas**, aportada o aprobada por el usuario, porque los estudiantes son menores y `CLAUDE.md` prohíbe recopilar rostros. Encaje natural: el fondo del legado, en duotono marino. Queda como pregunta para el usuario.

---

## 7. Criterios de aceptación y verificación de la siguiente etapa
- Solo se animan `transform`, `opacity` y `clip-path` (y la altura vía layout de Motion, que usa transform). Nada de `filter` ni `background-position` animados.
- Las animaciones continuas (luces y marquee) se pausan fuera de pantalla y con reduced-motion; no hay más de dos continuas a la vez en una pantalla.
- Lighthouse móvil ≥ 90 en rendimiento, accesibilidad 100 y CLS 0, como ahora; comprobar también el INP. Perfilar el hero con la CPU ralentizada ×4.
- Reduced-motion: todo el contenido visible sin esperar, sin parallax, marquee ni drag inercial.
- Todas las transiciones son interrumpibles (cambiar de pestaña a mitad, navegar durante una view transition).
- Táctil: drag de stickers sin bloquear el scroll vertical (`touch-action` adecuado).
- Capturas con Playwright solo de las páginas modificadas, a 375, 768 y 1440, más fotogramas a mitad de animación de la intro, el voto y el cambio de pestaña.
- Revisión de movimiento al final con `review-animations` o `impeccable-motion-reviewer`, en una sola pasada.
