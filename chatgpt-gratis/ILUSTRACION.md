# Ilustración: dibujar con código y corregirte mirando

Léelo cuando la página lleve un dibujo grande. Un dibujo malo es peor que ninguno.

## 1. Ficha del objeto (antes de dibujar, en el diario)

Busca una foto o un esquema real. Escribe de 6 a 12 piezas, cada una así:

`pieza | forma y medida | a qué se une y en qué punto | material | ¿se mueve?`

Ejemplo: `martillo | vara de 318 x 9 y cabeza de 44 | gira en (448,237) | madera y fieltro | sí`

Si no sabes a qué se une una pieza, no la conoces: investígala o quítala.

## 2. Construir, aparte de la página

Dibuja en `paginas/NOMBRE/dibujo.html`: solo el SVG, a 900 px de ancho, máximo 120 líneas. La revisión da `NOMBRE-dibujo.png`. Así rehacerlo entero cuesta poco. Llévalo a la página cuando apruebe y borra el archivo. Primera versión: silueta, materiales y luz. Detalles y movimiento, después.

**Mide antes de dibujar.** En la foto, divide ancho ÷ alto del objeto y de su pieza principal. Decláralo en el `<g>` que contiene solo el objeto; GitHub mide tu dibujo y avisa si se aparta un 10 %:

`<g data-objeto="reloj de pared" data-proporcion="0.45" data-foto="https://…"> … <g data-identifica="esfera">…</g></g>`

El número sale de la foto, nunca de tu dibujo.

1. **Coordenadas que se comparten.** Elige los puntos de unión primero. Dos piezas unidas usan el mismo número, no uno parecido.
2. **Lo redondo nace en 0,0.** Disco, dientes y eje van centrados en 0,0 dentro de un `<g transform="translate(x y)">`; lo repetido gira ahí: `<use transform="rotate(30)">`. Así nada se descoloca.
3. **De atrás hacia delante:** sombra en el suelo, piezas lejanas, cuerpo, piezas cercanas, brillos.
4. **Una luz, arriba a la izquierda.** Cada material lleva tres tonos: base, lado de luz y lado de sombra. La sombra es un color más oscuro y frío, no negro transparente.
5. **Peso.** Sombra de contacto fina donde algo se apoya. Sin ella, flota.
6. **Grosores:** uno para contornos y otro para detalles, como mínimo 2 px a tamaño de celular.
7. **Detalle donde se mira:** uniones, filos y la pieza principal. El resto, simple.

Abre [acabado.html](acabado.html): el mismo objeto sin acabar y acabado, con lo que cambia entre los dos. Los tonos ya están hechos en [materiales.html](materiales.html): copia los que uses y ajusta el color. No los inventes a ojo.

**3D sin librerías:** para objetos torneados o blandos (taza, frasco, jabón, mueble, joya) parte de `escenas/objeto3d.html`. Cambia solo `mapa()`: suma formas con `une()` y ahueca con `max(a,-b)`. Una pieza por ronda y mira la captura. Deja siempre el SVG de respaldo. No lo uses para un mecanismo plano ni para letras.

## 3. Mirar

La revisión guarda `...-dibujos.png`: cada dibujo grande con cuadrícula (A a D, 1 a 3), en gris, y pequeño. Los círculos rojos marcan líneas que terminan en el aire. Recorre **las doce casillas**, una por una, y escribe qué ves en cada una. No opines todavía: primero describe ("B2: la vara roja no toca la tecla").

Después compara con la ficha: ¿falta una pieza?, ¿sobra algo que no está en la ficha?, ¿cada unión se toca?

### Ocho pruebas para enseñarlo

Contesta sí o no, con la casilla que lo demuestra. "Más o menos" es no, y si dudas, también.

Ejemplo de nota inflada: placa casi cuadrada llena de engranajes, con una esfera pequeña en una esquina. Su autor se puso 7/8 "porque tiene esfera y péndulo". La real: 1 no, 2 no, 7 no. Suspende y se dibuja de nuevo.

1. **Se reconoce** sin título y en pequeño, y es *ese* objeto: un reloj de pared con péndulo, no "un reloj".
2. **Silueta y proporciones reales.** Mide una foto: menos de 10 % de diferencia. Vale un ejemplar parecido; "no se puede medir" es no.
3. **Sin contorno de pegatina.** Los bordes los hacen los tonos, no la misma línea oscura alrededor de todo.
4. **Cada material se distingue:** la madera no brilla como el metal. Cuatro tonos o un degradado por material.
5. **Una sola luz** y peso: sombra propia, de contacto y grosor en los cantos.
6. **Todo está sujeto:** cada pieza nace de otra y, si se mueve, podría funcionar.
7. **Manda lo que lo identifica** (en un reloj, la esfera): es lo más grande y está al centro. Sin huecos muertos.
8. **Nada lo tapa:** ni titular, ni rótulos, ni botones.

La 1, 2, 6 y 8 son obligatorias. Con menos de **seis** síes no se enseña. Con 5, corrige. **Con 4 o menos, hazlo de nuevo en un `dibujo.html` vacío**, sin copiar nada del anterior: foto real, silueta con sus medidas, `materiales.html`, y las piezas encima. Añadir detalles a una base mala no la arregla. Con siete u ocho, es de nivel profesional. Escribe el resultado en el diario: `Dibujo: 6/8, fallan 3 y 5`.

## 4. Diagnosticar: el fallo, por qué lo es y cómo se arregla

Escribe cada fallo con las tres partes y su casilla. Sin el porqué, el arreglo es adivinar.

| Ves | Por qué falla | Arreglo |
|---|---|---|
| Línea que acaba en el aire | el ojo la sigue buscando algo y no lo encuentra | llévala a su pieza o bórrala |
| Piezas casi tocándose | no se sabe si están unidas: parece error | que se toquen o sepáralas el triple |
| Una pieza roza justo otra (el hocico y una manta) | parece que la muerde o la sostiene | sepáralas claramente o pon una detrás de la otra |
| Dos bordes que coinciden por casualidad | se funden y se pierde cuál está delante | solápalos con claridad |
| El objeto flota | nada explica su peso | sombra de contacto y línea de suelo |
| En gris se mezclan dos piezas | solo las separaba el color | cambia la claridad de una |
| No se reconoce en pequeño | la silueta no es la típica | otro punto de vista, exagera la forma que lo identifica |
| Parece un icono agrandado | pocas formas, un solo tono | piezas reales y tres tonos por material |
| Parece una pegatina | el mismo contorno aplana todas las piezas | quita el contorno y separa con luz y sombra |
| Parece de juguete | medidas inventadas | vuelve a la foto y copia las proporciones |
| La luz viene de dos lados | cada pieza se dibujó por separado | repasa todos los brillos con una sola luz |
| Parece mecánico pero no podría funcionar | se copió el aspecto, no la función | vuelve a la ficha: qué empuja a qué |
| Detalle repartido por igual | no hay dónde mirar | quita detalle lejos de lo principal |

## 5. Corregir

- Arregla primero lo que impide reconocer el objeto, luego uniones, luego luz, y al final los detalles.
- Una causa por ronda. Predice antes: "al llevar la vara a (498,251), B2 dejará de tener hueco". Si la nueva lámina no lo cumple, el porqué estaba mal: búscalo de nuevo, no añadas adornos para taparlo.
- Sigue mientras mejore. Si dos rondas seguidas no lo mejoran, usa una versión más simple y dilo.
- Si no pudiste abrir la lámina, no digas que lo miraste.
