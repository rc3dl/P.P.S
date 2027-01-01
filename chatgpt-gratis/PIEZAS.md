# Piezas JSX: componentes de React sin instalar nada

Tú escribes el componente, GitHub lo prepara y la página lo usa como un archivo normal. Léelo cuando la pieza tenga varias elecciones que se afectan entre sí. Para una sola, basta HTML y unas líneas.

## 1. Cómo se hace

1. Abre la pieza más parecida y **parte de ella**: [guia.jsx](piezas/guia.jsx), [armar.jsx](piezas/armar.jsx) o [agenda.jsx](piezas/agenda.jsx).
2. Guárdala adaptada en `paginas/NOMBRE/piezas/guia.jsx`: minúsculas, sin tildes, con `export default function`.
3. En `index.html`, donde va la pieza:

```html
<div data-pieza="guia">
  <p>Escríbenos qué le pasa: <a href="https://wa.me/[NÚMERO]">WhatsApp</a></p>
</div>
<script src="piezas/guia.js" defer></script>
```

Lo que pongas dentro del `<div>` se ve sin JavaScript o si la pieza falla: que sirva de verdad.

4. En un minuto GitHub crea `piezas/guia.js` y escribe `piezas/resultado.md`: **OK** con el peso, **FALLO** con la línea exacta, o **SIMPLE** con lo que la deja en plantilla. Los tres se corrigen. Léelo siempre. Nunca escribas ni corrijas el `.js`.

Para pasar datos desde la página: `data-datos='{"telefono":"51999"}'` llega como `function Guia({ telefono })`.

## 2. Qué puedes importar

`react`, `motion/react`, `clsx` y archivos de la misma carpeta `piezas/` (`./Dibujo.jsx`, con mayúscula, es parte de otra pieza). Nada más: ni npm, ni Tailwind, ni iconos. El estilo va en un texto `CSS` al final, como en los ejemplos. Todas las clases empiezan con el nombre de la pieza.

¿Encontraste un componente de React con licencia abierta? Tráelo con `traer`, cambia sus clases de Tailwind por CSS tuyo y dale crédito como dice [COMPONENTES.md](COMPONENTES.md).

## 3. Un formulario no es una pieza

Es el error más común: cuatro preguntas con botones y un resumen al lado. Funciona, pero es un trámite. La tuya cumple esto:

- **El objeto manda.** El dibujo o la foto del negocio ocupa al menos la mitad, y la primera elección se hace **tocándolo**: la pata, la muela, el piso de la torta. Reutiliza el dibujo principal de la página (`dibujo.html`); un animal parte de `organico/cuadrupedo.html`.
- **El objeto contesta.** Cada elección lo cambia: la pata se levanta, la zona se enciende, la crema cambia de color. Si tapas los textos, aún se entiende qué elegiste.
- **Responde desde el primer toque,** no al completar todo. Dos elecciones, tres como mucho; lo demás se cuenta por WhatsApp.
- **Se ve entero.** Cabeza y pies dentro del cuadro, en celular y en computadora: nunca `preserveAspectRatio` con `slice`. Las patas nacen del cuerpo, con hombro y muslo; un cuerpo liso con cuatro palos no pasa.
- **Habla como el cliente:** "la de adelante, la que está más cerca", no "delantera del fondo".
- **Cabe en una pantalla,** también en el celular: nada de bajar para ver la respuesta.

Antes de escribir código, anota en el diario: qué se toca, qué se mueve y qué se aprende con el primer toque.

## 4. Lo que la hace profesional

- **Un muelle, no una duración:** `transition={{ type: 'spring', stiffness: 420, damping: 34 }}`. Seco para controles; más suelto (260 y 19) para objetos con peso.
- **Lo elegido viaja:** el mismo `layoutId` en la marca de la opción activa hace que se deslice de una a otra.
- **Salir también cuenta:** `AnimatePresence`, y la salida más corta que la entrada.
- **El espacio no salta:** reserva con `min-height` el sitio de la respuesta.
- **Respeta a quien no quiere movimiento:** `<MotionConfig reducedMotion="user">`.
- **Controles de verdad:** `<button>` y `<input type="radio">`, no `<div>` con clic. Respuesta dentro de `aria-live="polite"`.
- **Material:** un borde inferior más oscuro, una sombra que cae hacia un lado, papel, tela o metal del negocio. Ni tarjetas blancas redondeadas ni botones de plantilla.
- **El dibujo es la mitad de la pieza:** hazlo antes, aparte, con [ILUSTRACION.md](ILUSTRACION.md). Si es lo mismo que sale en la portada, copia **esa** figura, no dibujes otra peor. Si cambia con la elección (perro, gato, cuy), cada versión tiene su propia foto y sus medidas: cambiar el color y las orejas no convierte un perro en gato. Dentro del JSX no se redibuja: se monta.
  - Animales: la página lleva el guion de [cuadrupedo.html](organico/cuadrupedo.html) y la pieza solo esto: `const r = useRef(), m = useRef(); useEffect(() => { m.current = window.montarAnimal(r.current) }, []); useEffect(() => m.current.poner({ animal, levanta }), [animal, levanta]);` con `<svg ref={r}/>` vacío. `huella(i)` dice dónde cae el botón de cada pata.
  - Otro dibujo: cada parte con `id` en la portada, y en la pieza `<use href="#esa-parte"/>`. Cada parte que cambia va en su propio `<g>`.

## 5. Datos

Todo lo que cambia va arriba, en listas. Lo que no te dieron queda entre corchetes y el total dice "por confirmar". En salud, electricidad, gas o dinero no diagnostiques: la respuesta dice qué contar y cuándo venir, con palabras del propietario.

La revisión toca la pieza una vez y guarda `…-pieza-NOMBRE-usada.png`, en celular y en computadora, y `…-opcion1.png`, `…-opcion2.png`, una por cada versión del dibujo. Ábrelas **todas** y di qué es cada una sin leer el botón. No cambies nada de `.github/`: la prueba ya es igual para todas las páginas.

Después pasa las siete preguntas de [LIBRERIAS.md](LIBRERIAS.md), parte 2.
