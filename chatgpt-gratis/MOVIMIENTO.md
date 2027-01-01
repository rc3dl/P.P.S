# Movimiento

Léelo después de aprobar el plan y antes de escribir la página. Luego abre **una o dos** recetas de la tabla, no todas: cada archivo gasta memoria del chat.

## 1. Decide (escríbelo en el plan, 4 líneas)

1. **Verbo.** ¿Qué hace el objeto de este negocio en la vida real? La masa leva, el hilo cose, la rueda gira, el lente enfoca, la persiana sube. Ese verbo es la animación principal.
2. **Momento.** La principal manda en la primera pantalla. Después la página sigue viva: **una** cosa avanza al bajar y **una** responde a lo que la visita elige.
3. **Carácter.** Firme (clínica, abogado, arquitecto), suave (spa, panadería, flores) o juguetón (niños, heladería, mascotas). Define las curvas de toda la página.
4. **Quieto.** Qué NO se mueve: precios, horarios, textos largos y los campos de un formulario.

Prueba: si cambias el nombre del negocio y la animación sigue sirviendo, es de plantilla. Busca otro verbo: una página quieta de arriba a abajo se ve sin terminar.

## 2. Elige la receta

Están en `chatgpt-gratis/movimiento/`. Son páginas pequeñas que funcionan. Toma la técnica y dibuja lo del negocio; no copies su dibujo, colores ni textos.

| El verbo es | Receta | Ejemplos |
|---|---|---|
| Crecer, abrirse, encenderse al llegar | `arranque.html` | panadería, flores, lámparas |
| Dejar una línea | `trazo.html` | costura, tatuaje, planos, electricidad |
| Armarse por partes | `escena-scroll.html` | comida, muebles, relojes, zapatos |
| Ir de un sitio a otro | `recorrido.html` | reparto, mudanza, turismo |
| Descubrir, enfocar, levantar | `revelar.html` | óptica, fotografía, cortinas, teatro |
| Girar, lanzar, tocar | `inercia.html` | bicicletas, música, juegos |
| Filtrar u ordenar | `cambio.html` | carta, catálogo, galería |
| Abrir y cerrar | `panel.html` | menú de celular, reserva, preguntas |
| Responder al toque | `respuesta.html` | toda web |

Por página: **una** principal, **una** ligada al scroll, `respuesta` en todos los controles y, si hace falta, `cambio` o `panel`. Escenas que reaccionan a la visita (elegir, arrastrar la hora, recorrer por partes): [ACABADO.md](ACABADO.md).

## 3. Curvas y tiempos

```css
--salida:cubic-bezier(.23,1,.32,1);   /* entra, aparece, responde */
--viaje:cubic-bezier(.77,0,.175,1);   /* algo visible cambia de sitio */
--panel:cubic-bezier(.32,.72,0,1);    /* paneles desde un borde */
```

| Qué | Duración |
|---|---|
| Pulsar un botón | 160 ms, `scale(.97)` |
| Color al pasar el mouse | 160 ms, `ease` |
| Mover un indicador, abrir una pregunta | 200 a 300 ms |
| Panel | abre en 420 ms, cierra en 240 ms |
| Titular y dibujo al cargar | 600 a 1300 ms; todo quieto antes de 2.5 s |
| Ligado al scroll | `linear` o `--salida`; lo marca el dedo |

- Firme: solo `--salida`, recorridos de 8 a 16 px, sin rebote. Suave: lo mismo, hasta el doble de lento en la principal. Juguetón: el `--resorte` de `respuesta.html`, solo en objetos, nunca en textos.
- Varias cosas a la vez: una manda y las demás la siguen con retrasos que se acortan (90, 60, 40 ms). Retrasos iguales suenan a máquina.
- Causa y efecto: lo segundo empieza justo antes de que acabe lo primero (la línea llega y el botón se cose).

## 4. Reglas de código

- El CSS normal es el estado **final**, visible. El inicio oculto va solo en `@keyframes from` o `@starting-style`, dentro de `@media (prefers-reduced-motion:no-preference)`.
- Anima `transform`, `opacity`, `clip-path` o `stroke-dashoffset`. Nunca `width`, `height`, `top`, `left`, `margin`.
- Lo que se dispara por toques usa `transition`, no `@keyframes`: así se interrumpe sin saltos.
- Scroll: `animation-timeline` dentro de `@supports` y siempre **después** de `animation`. Ningún padre con `overflow:hidden`; usa `clip`.
- En SVG que gira o crece: `transform-box:fill-box` y `transform-origin`.
- No retengas el scroll ni lo suavices con JavaScript. No tapes un botón mientras algo se mueve.

## 5. Prohibido: delata a la IA

- Que cada sección suba y aparezca igual. Tarjetas que se elevan al pasar el mouse.
- Números que cuentan desde cero, texto que se escribe solo, cintas de logos sin fin, partículas, manchas de color flotando, brillos que recorren botones, cursor especial, inclinación 3D con el mouse, pantalla de carga.
- Rebote en una web seria. Movimiento sin fin.

## 6. Evalúa

La revisión automática dice los fallos y guarda una lámina `...-movimiento.png` con la animación en varios momentos. Mírala si puedes abrirla y responde:

1. ¿En cada cuadro se entiende qué es y qué hacer?
2. ¿Hay un cuadro vacío, o algo que tapa un texto?
3. ¿Se nota el verbo del negocio sin leer?
4. Si quito esta animación, ¿se pierde algo? Si no, quítala.

Si no pudiste ver la lámina, dilo. Nadie puede juzgar la fluidez desde el código: pide al propietario que la pruebe en su celular.
