# Etapa 4: criticar y mejorar

**Si es una web completa:** critica con la parte 8 de [SITIO.md](../SITIO.md) y lee `sitio.md`; de aquí sirven "Criticar", "Mejorar" y no quedarte colgado, no el listón de dibujo ni de acabado.

Lee el diario, el resultado de Actions y las capturas. No leas otras guías hasta saber qué falla.

## Criticar

Lee primero la lista de Actions: los FALLOS se corrigen, los AVISOS se corrigen o se justifican. Cambia de papel: ahora eres un cliente exigente que no hizo la página. Descarga las capturas de Actions y **abre las imágenes**; leer el código no cuenta como mirar. Míralas en este orden:

- `-dibujos.png`: cada dibujo solo y grande. Haz la **prueba a ciegas**: di qué objeto verías si no supieras el negocio. Si dudas, el dibujo falla: dilo y rehazlo. Luego recorre las casillas y las ocho pruebas de ILUSTRACION.md, parte 3 (si está vivo, también las seis preguntas de ORGANICO.md). Menos de seis síes es un defecto grave: va antes que cualquier detalle de la página.
- `-celular-vista1.png` y siguientes: la página pantalla por pantalla, como la ve la gente.
- `-computadora-vista1.png` y siguientes.
- `-logica.png`, si hay una escena: ¿cada cosa ocurre porque otra la empujó?
- `-movimiento.png`, si la hay: cada cuadro debe ser una imagen buena por sí sola.

Antes de poner notas, escribe **3 defectos** con su lugar exacto: recorre la captura por partes y busca palabras que se tapan, dibujos que no se entienden, huecos vacíos, secciones que repiten lo mismo y textos que sobran. De cada uno anota cuatro cosas: **qué se ve** y dónde, **por qué es un fallo** para quien mira, **qué parte del código lo causa** y **cómo sabrás que quedó arreglado**. Si no sabes la causa, búscala antes de cambiar nada. "Podría destacar más" no es un defecto; "MARTILLO queda encima de la línea roja" sí. Siempre hay tres, y uno al menos es del dibujo principal.

Escribe `paginas/NOMBRE/veredicto.md` como dice [VEREDICTO.md](../VEREDICTO.md), con `Juez: mismo chat`. La nota no la decides tú: la calcula GitHub en "Calcular nota" y rechaza los síes sin prueba. Empieza por **Lo pedido**: una página bonita que no cumple lo que pidió el dueño está mal.

Pon nota de 1 a 5 con una prueba concreta ("el botón se pierde bajo el dibujo"), nunca "se ve bien":

1. **Propia:** ¿se reconoce el negocio sin leer el nombre? Haz la prueba final de ANTISLOP.md: sin tres cosas propias, no pasa de 3.
2. **Clara:** ¿se entiende en 5 segundos qué es y qué hacer?
3. **Coherente:** ¿letra, color, formas y movimiento parecen de la misma mano?
4. **Cuidada:** ¿espacios, bordes y dibujos están bien terminados?
5. **Honesta:** ¿todo dato viene del propietario o va entre corchetes?

Si no pudiste abrir las imágenes, dilo, pide al propietario que las pegue en el chat y no pongas nota en 1, 3 y 4. Una nota de 5 necesita explicar qué la hace mejor que las webs que investigaste.

## El listón profesional

Correcto no es profesional. La revisión mide el **acabado** de 0 a 8: interacción útil, imagen en todo el recorrido, controles que responden, secciones con formas distintas, profundidad y material, reacción al bajar, letra y acabados finos. Con menos de 6, sin interacción útil o sin imágenes pone **SIMPLE** y la página no se entrega.

No lo llenes con efectos sueltos para sumar puntos: cada cosa sale de un material o un gesto del negocio. Cómo se arregla cada punto: [ACABADO.md](../ACABADO.md), y su parte 4 cuando diga SIMPLE. Después haz la **prueba dura**, en cada ronda y por escrito en el diario:

1. Abre la captura de la mejor web de tu investigación junto a la tuya, misma pantalla. ¿Cuál parece más cara? Di tres cosas concretas que la otra hace mejor.
   Mira también si el dibujo parece **pegado**: un rectángulo en el centro con franjas vacías a los lados. Debe ser parte de la página: de borde a borde, o sin marco y con el mismo suelo y la misma luz que el fondo.
2. Mira tu página pantalla por pantalla y marca la **más pobre**. ¿Un estudio cobraría por ella? Si no, rehazla entera: otra composición, no un retoque.
3. Busca el peor dibujo de toda la página, también los pequeños y cada opción de la pieza: se rehace o se quita. Usa la pieza protagonista como un cliente y pásala por las siete preguntas de [LIBRERIAS.md](../LIBRERIAS.md), parte 2. En `piezas/resultado.md` no puede quedar FALLO ni SIMPLE.
4. Arregla la mayor de las tres diferencias y la pantalla más pobre. Vuelve a 1.

Para cuando la tuya gana o empata en todas las pantallas. "Está bien" o "es sobria" no son motivos para parar.

## Mejorar

**Orden:** primero cada P en "no", después el dibujo, después lo demás. **La primera ronda es obligatoria**, aunque Actions pase y las notas sean altas: arregla al menos los 3 defectos. Arregla primero lo que falló en Actions y después el punto con peor nota. Desde la segunda, un solo problema grande por ronda. Después de cada ronda abre las imágenes nuevas y compáralas con las anteriores: mira si el fallo desapareció de verdad y si el arreglo rompió otra cosa. Si una ronda no mejora la nota, vuelve a la versión anterior y prueba otra causa. 

Busca el nivel máximo: no hay número fijo de rondas. Sigue mientras suba la peor nota; para si dos rondas seguidas no la suben, o si todo es 5 con pruebas. Entrega la mejor versión, no la última, y di qué quedó flojo.

**No te quedes colgado.** Guarda cada ronda en GitHub antes de empezar otra y escribe en **Falta** el siguiente paso exacto. Si Actions sigue en marcha, aprovecha: lee la página y las guías que toquen, y vuelve a mirar. Solo si sigue sin terminar, di en qué ronda vas y pide que escriban **sigue**. Si el chat ya es largo o dudas de lo que leíste, di que abran uno nuevo con el mismo mensaje; el diario tiene todo.

Abre como mucho una Skill por ronda, solo si el problema es ese:

| Problema | Skill |
|---|---|
| Parece plantilla | `.agents/skills/frontend-design/SKILL.md` |
| Se siente raro en celular | `.agents/skills/mobile-native/SKILL.md` |
| Se rompe con textos largos o vacíos | `.agents/skills/break-ui/SKILL.md` |
| El contenido salta al cargar | `.agents/skills/fix-layout-shift/SKILL.md` |
| Teclado, formularios, lectores de pantalla | `.agents/skills/web-design-guidelines/references/command.md` |
| Una animación molesta o no aporta | `.agents/skills/review-animations/SKILL.md` |

Al cerrar pon `Etapa: 5 juzgar` y **termina tu turno**: no juzgues tú. Este chat nunca puede escribir `Juez: chat nuevo`.

**Termina cuando** "Calcular nota" solo dice que falta el juez en un chat nuevo. Si tras dos rondas sin mejorar sigue habiendo un "no", ciérrala igual, con ese "no" escrito en **Falta**. Nunca lo cambies a "sí" para terminar.
