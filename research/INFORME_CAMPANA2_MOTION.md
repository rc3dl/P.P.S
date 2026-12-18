# Informe · Campaña 2 · Sistema de movimiento (18-dic-2026)

Lo implementó una sesión Opus 5.5 a petición expresa del usuario ("continua con opus ora todo lo que queda"), siguiendo `research/REVISION_OPUS_MOTION.md` (P0–P3). El sistema está documentado en `DESIGN.md` § "Sistema de movimiento". No hubo commits ni pushes, ni se tocó Supabase remoto, los contratos de datos ni las reglas de voto.

## 1. Defectos corregidos (P0)
| # | Defecto | Corrección |
|---|---|---|
| D1 | `rise … both` dejaba un `transform` fijado: no se veían la inclinación de Ideas libres ni el hover/press de las tarjetas | Entradas con `translate` y `fill-mode: backwards`; inclinación con `rotate`; elevación con Motion (`y`). Medido: −0,8° en reposo y `rotate 0` + `translateY(−4px)` con hover |
| D2 | La intro tapaba la entrada del hero | `html[data-intro]` (se fija antes de montar React) pausa las entradas del hero hasta que el telón sube |
| D3 | El sello se animaba en cada carga | `PublicVoteStamp fresh`: solo se estampa en el voto recién enviado |
| D4 | Barras y contadores desincronizados | `ResultCard`: un solo `useInViewOnce` arranca barra, número y porcentaje a la vez |
| D5 | El contador parpadeaba, provocaba un re-render por fotograma y las cifras bailaban | `AnimatedNumber`: escribe en un ref, usa cifras tabulares y deja el valor final en `sr-only` |
| D6 | El hover de la marca se quedaba pegado en táctil | Hover dentro de `(hover: hover) and (pointer: fine)` y `:active` con escala |
| D7 | La intro no se podía cerrar con el teclado | Cualquier tecla la cierra. Verificado: con Tab se cierra y el foco pasa al enlace de salto |
| D8 | La etiqueta de categoría salía repetida tres veces | Antetítulo "Propuestas abiertas" / "Resultados oficiales", tarjeta con "Propuesta 0N" y, en móvil, sin el icono repetido en la cabecera de sección |
| D9 | Las prendas sin imagen tenían una portada plana | `ProposalCover`: SVG determinista a partir del id (3 patrones, iniciales y "Prenda · 0N"), anclado a la izquierda para que las iniciales no se recorten |
| D10 | Composiciones vacías | Rejilla según el número de propuestas (`data-count`): una propuesta se muestra destacada y dos van a dos columnas. Las categorías de la portada llevan un disco de color e ilustración de 9 rem. El hero de categoría tiene una luz de color |

## 2. Movimiento nuevo (P1–P2)
Catálogo completo en `DESIGN.md`. Resumen:
- **Portada:**
  - intro con telón;
  - titular por máscaras;
  - "27" y stickers que caen con spring y se pueden arrastrar con ratón;
  - parallax del puntero por capas;
  - luz de antorcha y "2027" fantasma;
  - cinta, pasos y legado ligados al scroll;
  - contador 1946 → 2027;
  - ilustraciones de categoría con piezas que se mueven.
- **Navegación:**
  - View Transitions entre páginas: cabecera fija, subrayado que viaja e ilustración compartida desde la tarjeta de categoría hasta la cabecera de Votaciones;
  - páginas diferidas precargadas en reposo;
  - el atrás y adelante del navegador también usan la transición.
- **Votaciones:**
  - indicador de pestaña con spring;
  - salida y entrada del bloque al cambiar de categoría;
  - luz por categoría con `@property`;
  - tarjetas escalonadas que se elevan;
  - el formulario se convierte en sello con altura animada;
  - anillo de "voto recién enviado".
- **Resultados:**
  - barras, números y "Mayor recuento" sincronizados;
  - total animado en la cabecera.

## 3. Decisiones técnicas
- **Motion fuera de la carga inicial.** La primera build con Motion en la portada subía el JS inicial de ≈146 a ≈191 kB gzip. La portada pasó a usar CSS y JS ligero (`HeroScene.jsx` sin biblioteca), y Motion quedó solo en los chunks de Votaciones y Resultados.
  - Build final: index 77,1 + public-shared 67,9 kB gzip (≈145 kB, por debajo de la base anterior).
  - `MotionProvider` 45,5 kB gzip, solo en diferido.
- **Fuentes.** El CLS 0,08 de la portada venía del cambio de fuente: en móvil el titular pasaba de 3 a 2 líneas y el hero encogía unos 70 px.
  - Se precargan los dos subconjuntos latinos en `index.html` (Vite los reescribe con hash).
  - La capa ambiental se ancla arriba con medidas fijas. Resultado: CLS 0.
- **Transición de página sin velo gris.** El fundido cruzado con tiempos distintos dejaba ver el fondo. La página nueva entra ahora por encima de la vieja con `mix-blend-mode: normal`.
- **Luces del hero en `screen`.** Iluminan el marino en vez de enturbiarlo (antes se veía una mancha marrón).

## 4. Verificación (Playwright CLI, servidor dev y build de producción)
- **Capturas** (`research/opus-review/`):
  - secuencia de intro: `seq-*.png`;
  - hero a 1440 y 375: `home-hero-*.png`;
  - pasos, categorías, hover y legado: `home-*.png`;
  - Votaciones prenda, nombre y libre a 1440, y móvil: `vot-*.png`, `m-vot.png`;
  - cambio de categoría a mitad: `vot-switch-mid.png`;
  - flujo de voto antes, durante y después: `vote-*.png`;
  - Resultados a 1440 y 375: `res-1440.png`, `m-res-*.png`;
  - reduced-motion a 768: `rm-home-768.png`;
  - transición de página a mitad: `vt-mid.png`.
- **Funcional:**
  - el anillo de voto dura 2,6 s;
  - la intro se cierra con Tab y el foco va al enlace de salto;
  - transiciones al navegar y al volver atrás (`startViewTransition` → `finished`);
  - consola sin errores ni avisos.
- **Reduced motion** (emulado):
  - titular visible al instante, sin animación;
  - stickers, parallax y cinta quietos;
  - números con su valor final;
  - la barra de resultados en su tamaño final.
- **Lighthouse móvil** (build local, `vite preview`):

  | Página | Rendimiento | LCP | TBT | CLS | Accesibilidad / Buenas prácticas / SEO |
  |---|---|---|---|---|---|
  | Portada (últimas 2 pasadas) | 99 · 100 | 0,8 s | 90 · 30 ms | 0 | 100 / 100 / 100 |
  | Votaciones (frío) | 90 | 3,5 s | 20 ms | 0,001 | 100 / 100 / 100 |
  | Resultados (frío) | 91 | 3,4 s | 10 ms | 0 | 100 / 100 / 100 |

  - Hubo seis pasadas de portada, entre 64 y 100. Las bajas se deben a tareas largas «Unattributable» de la máquina, con el servidor dev y el Chrome de Playwright abiertos; la traza de la página no las contiene.
  - El LCP de Votaciones y Resultados en frío es la cadena diferida index → página → Motion.
- **No verificado:**
  - Safari y Firefox reales (las mejoras progresivas tienen su alternativa);
  - un dispositivo táctil real;
  - el flujo real de Google/OTP (Supabase remoto vedado).

## 5. Inventario de imágenes
| Archivo | Uso | Estado |
|---|---|---|
| `public/insignia-640.webp` (88 kB) | Intro (una vez por sesión) | En uso |
| `public/insignia-1024.webp` | — | Retirada: no tenía referencias y `insignia-640.webp` cubre el uso actual. |
| `public/og-image.png` (407 kB) | Imagen social (`og:image`) | En uso; podría comprimirse |
| `public/favicon-32.png`, `favicon-192.png`, `apple-touch-icon.png` | Iconos | En uso |
| `public/favicon-512.png` | — | Retirado: no hay manifiesto PWA ni referencias actuales. |
| `public/pps-mark.svg` | — | Retirado: símbolo sin uso en la interfaz ni referencias actuales. |
| `design-source/Insignia-promocion-2027.png` | Original de la insignia | Fuera de la build |
| Imágenes de propuestas | `image_url` desde Supabase | Si falta: portada SVG generada |
| Ilustraciones de categoría | SVG en línea (`CategoryArtwork`) | En uso |

No se usa ninguna foto de archivo ni de personas.

**Abierto: fotos del colegio sin personas**, aportadas o aprobadas por la promoción. Encajarían en el legado y en el fondo del hero de Resultados.

## 6. Archivos
- **Nuevos:**
  - `src/motion/` (6 archivos);
  - `src/pages/public-motion.jsx`;
  - `src/styles/motion.css`;
  - este informe;
  - las capturas en `research/opus-review/`.
- **Editados:**
  - `package.json` y `package-lock.json` (`motion@^15.0.3`);
  - `index.html` (precarga de fuentes);
  - `src/main.jsx`;
  - `src/App.jsx`;
  - `src/pages/VotingPage.jsx`, `ResultsPage.jsx` y `public-shared.jsx`;
  - `src/styles/tokens.css`, `shell.css`, `home.css` y `public.css` (se retiraron reglas muertas: `.public-proposal-image-empty` y `.pps-public-hero-foot`);
  - `DESIGN.md`, `PROGRESS.md` y `CONTEXTO_SESION.md`.
