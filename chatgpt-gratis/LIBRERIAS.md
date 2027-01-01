# Librerías: cuándo suben el nivel

Están para usarse. Una página que solo se lee se queda corta, aunque esté limpia. Cada página lleva **una pieza protagonista** con la que la visita hace algo y recibe una respuesta suya. Si una librería o una pieza JSX la hace mejor, úsala: lo raro tiene que ser no usar ninguna, y entonces escribe en el diario qué pusiste en su lugar y por qué es igual de bueno.

## 1. Elige por la duda del cliente

| El cliente piensa... | Pieza | Con qué |
|---|---|---|
| "Algo me falla, ¿es grave?" | señala en un dibujo y le responde | [piezas/guia.jsx](piezas/guia.jsx) |
| "¿Cómo quedaría el mío?" | lo arma y lo ve cambiar | [piezas/armar.jsx](piezas/armar.jsx) |
| "¿Qué día puedo ir?" | elige servicio, día y hora | [piezas/agenda.jsx](piezas/agenda.jsx) |
| "¿De qué está hecho, cómo es por detrás?" | lo gira y cambia el acabado | [vitrina.html](librerias/vitrina.html), 163 KB |
| "Quiero un poco de varias cosas" | las arrastra a una caja | [arrastrar.html](librerias/arrastrar.html), 46 KB |
| "¿Trabajan bien?" | recorre trabajos con su dato | [carrusel.html](librerias/carrusel.html), 8 KB |
| "Quiero ver el detalle" | abre y acerca la foto | [galeria.html](librerias/galeria.html), 23 KB |
| "¿Tienen...?" (40 cosas o más) | escribe y encuentra, con erratas | [buscar.html](librerias/buscar.html), 10 KB |
| "¿Llegan a mi barrio?" (varias sedes o reparto) | mira el mapa | [mapa.html](librerias/mapa.html), 47 KB |
| "¿Cómo lo hacen?" | mueve el tiempo y se transforma | [secuencia.html](librerias/secuencia.html), 46 KB |

Cómo escribir y conectar las JSX: [PIEZAS.md](PIEZAS.md). Si basta con explorar un plato, elegir y sumar o cambiar la luz del lugar, mira antes las escenas sin librería de [ACABADO.md](ACABADO.md). Comparador, pedido simple, horario y tablas, sin librería: [componentes/INDICE.md](componentes/INDICE.md).

Además puede haber **un efecto** de ambiente, si es un material de ese oficio: [fondo.html](librerias/fondo.html) (tela, agua, humo, vetas; 30 KB), [fisica.html](librerias/fisica.html) (objetos que caen y se empujan; 26 KB), [trazo.html](librerias/trazo.html) (marcas a mano; 12 KB).

**Límite:** una protagonista, una o dos piezas pequeñas y un efecto; 250 KB de librerías en total.

## 2. Tortúrala antes de darla por buena

Contesta en el diario con hechos. Un "no" no significa quitarla: significa **mejorarla y volver a probar**. Solo si falla tres veces, cámbiala por otra de la tabla.

1. **¿Responde?** Úsala como cliente: ¿aparece algo que no sabías antes? Mover por mover no cuenta, y un formulario con botones tampoco.
2. **¿Es de este negocio?** Cambiaste dibujo, datos, colores, letra, forma de los botones y textos. Si se reconoce el ejemplo, no has terminado.
3. **¿Se siente física?** Lo que se toca reacciona al instante, lo que cae pesa, lo elegido viaja hasta su sitio. Nada salta ni aparece de golpe.
4. **¿Está acabada?** Ocho estados: reposo, encima, pulsado, foco, elegido, apagado, vacío y error.
5. **¿Aguanta?** 360 px, dedo, teclado, nombres largos, cero elegidos, todo elegido, sin JavaScript.
6. **¿Lleva a algo?** Termina en un mensaje, un pedido o una decisión, con lo que la visita eligió ya escrito.
7. **¿La enseñaría un estudio caro?** Ponla junto a una de [REFERENCIAS.md](REFERENCIAS.md) y nombra tres cosas que allí están mejor. Arregla las tres.

Mira capturas **después de usarla**, no solo al abrir.

## 3. Cómo se cargan

Los archivos están en `paginas/librerias/`; la página los carga con `../librerias/`. Abre solo el ejemplo que necesites: trae el código y cuándo no usarlo. Nunca CDN. El `if(window...)` del ejemplo es obligatorio. Las licencias ya van con los archivos.

¿Falta algo? Busca en [GALERIAS.md](GALERIAS.md) y trae **un** archivo con `traer` ([COMPONENTES.md](COMPONENTES.md)). Apariciones y botones: [MOVIMIENTO.md](MOVIMIENTO.md).

## 4. Lo que delata una página hecha con IA

Interacción no es adorno. Esto no sube el nivel, lo baja:

- Degradado violeta y azul, auroras, rejillas brillantes, estrellas, partículas unidas por líneas.
- Tarjetas que se inclinan con el ratón, bordes que giran con luz, cristal borroso.
- Texto que se escribe solo, letra por letra en cada título, palabras con degradado.
- Cinta infinita de logos, números que cuentan solos, globo terráqueo.
- Cursor personalizado, desplazamiento secuestrado, confeti sin motivo, pantalla de carga.

¿El propietario pide uno? Hazlo una vez, con sus colores y un motivo del negocio.
