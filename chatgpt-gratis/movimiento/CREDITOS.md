# Créditos

El código y los dibujos de estas recetas se escribieron para este repositorio. No se copió código de las webs consultadas.

- Las curvas `--salida`, `--viaje` y `--panel`, el botón que baja a `scale(.97)` y el criterio de retrasos desiguales vienen de las Skills de Emil Kowalski, [emilkowalski/skills](https://github.com/emilkowalski/skills), licencia MIT: [texto](../../.agents/licenses/emilkowalski__skills.txt). La curva de panel procede, según ese autor, de Ionic.
- Compatibilidad de navegadores: [MDN browser-compat-data](https://github.com/mdn/browser-compat-data) 8.1.14, CC0.
- Ideas consultadas, sin copiar código: el caso [Noho en Codrops](https://tympanus.net/codrops/2026/10/15/noho-redesign/) (el movimiento sale del producto y casi todo queda quieto), [Horeca en Codrops](https://tympanus.net/codrops/2026/06/10/building-horeca-advanced-motion-design-in-webflow-without-the-performance-trade-offs/) (`sticky` de CSS en vez de fijar con JavaScript) y la guía de [Josh W. Comeau](https://joshwcomeau.com/animation/scroll-driven-animations) sobre scroll.

Si traes código ajeno: solo MIT, ISC, Apache, BSD o CC0, con autor, enlace y licencia en un comentario junto al código y en esta lista. GSAP es gratis para usar en webs, pero su licencia no es de código abierto: no copies su código aquí.

Desde qué versión funciona cada técnica (antes de ella, la página se ve terminada y quieta):

| Técnica | Chrome | Safari | Firefox |
|---|---|---|---|
| Scroll (`animation-timeline`) | 115 | 26 | 159 |
| `startViewTransition` | 111 | 18 | 144 |
| `@starting-style` | 117 | 17.5 | 129 |
| Resorte con `linear()` | 113 | 17.2 | 112 |
| Altura animada de `details` | 131 | no | no |
