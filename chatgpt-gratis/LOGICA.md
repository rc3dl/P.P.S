# Lógica: animaciones donde una cosa causa la otra

Para cuando el objeto del negocio **funciona**: tiene piezas que empujan, pesos, líquidos, luz o etapas. Si solo aparece o se descubre, basta con [MOVIMIENTO.md](MOVIMIENTO.md). Una escena por página.

## 1. Elige de dónde partir

Abre **una**. Ocupan unos 3.500 tokens. Están en `chatgpt-gratis/escenas/`.

| Lo que hace el objeto | Escena | Técnica |
|---|---|---|
| Palancas, golpes, seguros, frenos | `piano.html` | cada ángulo sale del anterior |
| Engranajes, poleas, ruedas, motores | `bicicleta.html` | vueltas según los dientes; rueda libre |
| Algo cuelga, se balancea, ilumina | `lampara.html` | cuerda con peso; sombra calculada |
| Líquidos, mezclas, etapas de un pedido | `cafe.html` | estados; volumen según la forma |
| Un objeto que se quiere girar y tocar | `objeto3d.html` | 3D con fórmulas |

Toma la técnica y el bloque MOTOR tal cual. El dibujo, los datos y los textos son de tu negocio: haz antes la ficha de [ILUSTRACION.md](ILUSTRACION.md).

## 2. Escribe la cadena (en el diario, antes del código)

1. **Causa:** qué hace la persona. Una sola entrada.
2. **Cadena:** `tecla > báscula > escape > martillo > cuerda > sonido`. Cada flecha dice cómo se calcula: proporción, fórmula o choque.
3. **Lo que no es obvio:** el detalle real que solo conoce quien trabaja en eso (el martillo se suelta antes de tocar; la rueda sigue girando sin pedalear). Eso la hace única. Búscalo.
4. **Reglas:** de 2 a 4 cosas que nunca deben pasar ("el martillo no atraviesa la cuerda", "el vaso no se desborda").

## 3. Constrúyela así

- **Un solo estado `s`** con números. Nada se guarda en el dibujo.
- **`paso(h)`** calcula la física en pasos fijos y no toca la pantalla. **`pinta()`** lee `s` y coloca las piezas; no decide nada.
- Lo que se puede deducir no se anima aparte: si la báscula depende de la tecla, calcúlala desde la tecla.
- **`quieto()`** apaga el bucle cuando nada se mueve.
- Al cambiar de idea a mitad, sigue desde donde está. Nunca reinicies.
- Sin JavaScript se ve el dibujo en su posición de reposo. Con movimiento reducido salta al resultado. Los botones que dependen de JavaScript empiezan con `hidden`.
- Al arrastrar: `setPointerCapture`, `touch-action:pan-y` y también un botón para quien no puede arrastrar.

Fórmulas útiles:

| Pieza | Cálculo |
|---|---|
| Palanca | subida = largo x sen(ángulo); la siguiente gira asen(subida / su largo) |
| Engranaje | radio = dientes x paso / 2π; vueltas = dientes de uno / dientes del otro |
| Resorte | v += (fuerza x (meta - x) - freno x v) x h; x += v x h |
| Caída | v += 1500 x h; y += v x h (en px) |
| Rebote | al tocar: v = -v x 0.4 |
| Freno natural | v = v x exp(-k x h) |
| Sombra | recta desde la luz por el borde del objeto hasta el suelo |

## 4. Deja que te prueben

Al final del script:

```js
window.escena = { acciones: { pulsar() {}, soltar() {} }, paso, pinta, reglas: { 'el martillo no atraviesa la cuerda': () => s.m <= TOCA } };
```

La revisión pulsa todo al azar durante 20 segundos simulados y dice qué regla se rompió, cuándo y después de qué acciones. También guarda `...-logica.png`: cada acción en seis momentos.

Mira esa lámina y responde: ¿la causa se ve **antes** que el efecto?, ¿las piezas unidas siguen unidas en todos los cuadros?, ¿algo se mueve sin que nada lo empuje?, ¿alguien del oficio diría "así no funciona"?

Si una regla se rompe, busca el caso concreto que dice el mensaje y piensa qué estado olvidaste. No borres ni aflojes la regla para que pase.
