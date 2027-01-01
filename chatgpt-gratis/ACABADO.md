# Acabado e interacción

Para una sola página ilustrada. Una web completa sigue [SITIO.md](SITIO.md): ahí mandan las fotos, y las texturas, papeles y cortes de aquí la delatan. Úsalos con medida también en una página: la revisión cuenta el papel, las tarjetas torcidas y las franjas como señales de IA.

Una página correcta y plana se ve barata aunque no tenga errores. Léelo al construir, después de tener el dibujo principal. Decide primero estas tres líneas en el diario: **material** (de qué está hecho este sitio), **luz** (de dónde entra) y **respuesta** (qué duda contesta la página cuando la tocan).

## 1. Por qué se ve simple

| Se ve | Por qué falla | Arreglo |
|---|---|---|
| El dibujo es un rectángulo pegado en el centro | parece una estampa, no el lugar | llévalo a los bordes, o quítale el fondo y apóyalo en la página |
| Secciones de color liso, una bajo otra | nadie construye así un local | el material del negocio, con relieve y luz |
| Después de la portada, solo texto | el dibujo fue un adorno | una pieza del dibujo reaparece en la mitad de las pantallas |
| Media pantalla vacía en computadora | es la versión de celular estirada | pieza grande que cruza a la sección vecina |
| Sombra gris igual en todo | no hay una luz común | sombra hacia el lado contrario a la luz, del color del fondo |
| Solo cambia el color del botón | el control no es de ningún material | cada control se comporta como su objeto |

## 2. Recetas cortas

Copia la que tu material justifique. Cambia los números: son el carácter.

**Pared, papel grueso, barro** (relieve de verdad: la luz da en el ruido). Multiplica tu color, así que elige uno algo más claro:

```css
--relieve:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='420' height='420'%3E%3Cfilter id='a' x='0' y='0' width='100%25' height='100%25'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.018 .03' numOctaves='5' stitchTiles='stitch'/%3E%3CfeDiffuseLighting surfaceScale='2.6' lighting-color='%23fff'%3E%3CfeDistantLight azimuth='225' elevation='58'/%3E%3C/feDiffuseLighting%3E%3C/filter%3E%3Crect width='420' height='420' filter='url(%23a)'/%3E%3C/svg%3E");
background:linear-gradient(100deg,#0000 30%,#0a1c3380),var(--relieve),var(--color);
background-blend-mode:normal,multiply,normal;
```

`baseFrequency`: `.018 .03` cal; `.05 .4` fieltro o lino; `.008 .2` madera; `.7` papel. Más `surfaceScale`, más áspero. Con texto encima, hasta 2.6.

**Tablas de madera o azulejo:** `repeating-linear-gradient(90deg,#0003 0 2px,#ffffff14 2px 4px,#0000 4px 210px)` sobre el color: junta oscura y canto de luz.

**Ventana:** una capa con `linear-gradient(112deg,#0000 8%,#fff3 9% 19%,#0000 20% 22%,#fff3 23% 33%,#0000 34%)`, `filter:blur(5px)` y una máscara que la apaga hacia abajo.

**Botón con cuerpo:** `box-shadow:inset 0 1px #fff9,inset 0 -3px #0003,0 1px 2px #0006,10px 16px 24px -10px #0009`: canto de luz, grosor, contacto y sombra lejana. En `:active` baja 3 px y pierde la lejana.

**Corte entre secciones:** la forma que tiene el borde en ese oficio: fleco, sierra de papel, tapial, mantel, ola de masa. Un SVG de 120 px con `preserveAspectRatio="none"`. Nunca la onda suave de plantilla.

**Letra:** título de portada 5 veces el texto o más, `text-wrap:balance`; párrafos `pretty`; precios y horas con `font-variant-numeric:tabular-nums lining-nums`.

**Lo que nadie pide y se nota:** `::selection` con tu color, subrayado a medida, foco visible, icono de pestaña en SVG, el vacío ("Elige el primer sabor"), lo agotado y lo que pasa al llegar al tope.

## 3. Que responda a algo

Elige **una** pieza según la duda del cliente. Abre solo ese archivo de `chatgpt-gratis/vivo/`: son largos (de 10.000 a 18.000 tokens) porque llevan el dibujo dentro. Si tu chat ya va cargado, lee solo el comentario del principio y el `<script>` del final.

| La duda | Receta | Cómo responde |
|---|---|---|
| ¿Cómo es estar ahí? ¿Está abierto? | `hora.html` | se arrastra la hora: cambian la luz, los focos y el texto |
| ¿Qué lleva? ¿Cómo está hecho? | `plato.html` | el dibujo queda fijo y la cámara va a cada parte al bajar o tocar |
| ¿Cuánto me sale lo que quiero? | `helado.html` | lo elegido cae, pesa, suma y llega escrito a WhatsApp |
| Ver todo junto | `pagina.html` | página entera: material, luz, hilo que cruza, control que tiñe |

Reglas: cambia un dato útil, no solo el dibujo. La respuesta empieza antes de 100 ms. Se puede interrumpir. Funciona con teclado. Sin JavaScript queda el dibujo y la información. Al terminar, todo se queda quieto.

## 4. Tortúrala

Con las capturas abiertas. Cada "no" se arregla antes de seguir:

1. Tapa el dibujo principal: ¿lo que queda sigue siendo de este negocio?
2. ¿Todas las sombras caen al mismo lado?
3. Busca la pantalla más pobre. ¿La enseñarías sola? Si no, le falta una pieza, no un adorno.
4. ¿Hay textos que se pisan o se salen de su caja, a 390 y a 1280 px?
5. Pasa el puntero, pulsa y usa el tabulador en cada control: ¿tres respuestas distintas?
6. Toca todo rápido y en desorden: ¿algo salta, se queda a medias o miente?
7. Quita la textura: ¿la página se cae? Entonces tapaba una mala composición. Arregla esa primero.
8. ¿Qué haría aquí un estudio que cobra diez veces más? Haz una de esas cosas.
