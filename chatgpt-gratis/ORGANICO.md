# Vectores con vida

Para lo que crece, respira, cuelga o fluye: plantas, animales, comida, agua, tela, pelo, humo. Un objeto fabricado va con [ILUSTRACION.md](ILUSTRACION.md) y [LOGICA.md](LOGICA.md). La ficha y la crítica por casillas de ILUSTRACION.md valen también aquí.

## 1. Por qué un vector sale duro

| Duro | Por qué no parece vivo | Vivo |
|---|---|---|
| Líneas del mismo grosor sobre un fondo plano | en la naturaleza no hay contornos: hay formas que reciben luz | cada costilla, pétalo o pliegue es una forma con cara de luz y cara de sombra |
| Puntos colocados a ojo | nada vivo crece a ojo; crece con una regla | una fórmula dice dónde cae cada parte |
| Todas las partes iguales | la copia exacta es de fábrica | misma regla, con pequeña variación en tamaño, giro y tono |
| Simetría perfecta | lo vivo responde a la luz y al peso | inclina el eje, tuerce la silueta, curva hacia abajo lo que pesa |
| Grosor constante | tallos, aletas y mechones nacen gruesos y acaban finos | `cinta()` con ancho variable |
| Degradado puesto encima de todo | no sigue la forma | el tono cambia según hacia dónde mira cada parte |
| Todo oscila a la vez | nada tiene peso ni orden | el movimiento nace en un punto y llega tarde a las puntas |

Agregar detalle a un dibujo duro lo empeora. Cambia primero la construcción.

## 2. Construir con una regla de crecimiento

Abre **una** receta de `chatgpt-gratis/organico/`. Son las más largas del sistema (unos 5.000 a 6.500 tokens).

| Crece como | Receta | Regla |
|---|---|---|
| Abanico o espiral desde un punto | `concha.html` | `punto(u, v)`: u de lado a lado, v del centro al borde |
| Cuerpo alargado que se dobla | `pez.html` | espina + ancho; `cuerpo(t, q)` coloca todo encima |
| Animal de cuatro patas que camina | `cuadrupedo.html` | huesos de cada pata + orden del paso; perro, gato y cuy ya medidos |
| Ramas con hojas o pétalos | `planta.html` | cadena de tramos; cada hoja cuelga de uno |

Orden de trabajo, mirando la lámina entre uno y otro:

1. **Silueta sola**, en un color. Si no se reconoce en pequeño, no sigas.
2. **Regla**: reparte las partes con la fórmula.
3. **Luz**: dos tonos por parte, según su orientación, y una sombra suave en el suelo.
4. **Variación**: de 5 a 15 % en largo, giro y tono, con `azar(n)` para que salga siempre igual.
5. **Textura**: escamas, nervios o vetas, finas y casi transparentes. Siguen la forma, nunca rectas.
6. **Un punto de atención**: el ojo, el brillo, el centro de la flor. Solo uno, con el contraste más alto.

Toma tal cual los bloques PINCEL y MOTOR:

- `curva(puntos, cerrada)`: línea suave que pasa por los puntos. Pocos puntos, bien puestos: de 6 a 12 bastan.
- `cinta(espina, ancho)`: cuerpo con ancho variable. `t => 20 * (1 - t)` es un tallo; `t => 30 * Math.sin(Math.PI * t)` es una hoja.
- `lado(espina, ancho, 1)`: borde de un lado, para la mitad iluminada.

Paleta: la sombra es más fría y más saturada, no más gris; la luz, más cálida. Nunca negro puro.

**Animales:** no inventes la anatomía: sale un oso o una salchicha. Parte siempre de `cuadrupedo.html`, también para la portada y para un dibujo quieto, y cambia medidas según una foto de lado. Para otra especie ajusta largo de pata, hocico, oreja y cola. Ponle encima tu estilo (color, textura, luz), no otra forma. Mide la foto de un animal en la misma postura y añade `data-vivo` al `<g>` (admite 20 %). Nunca lo estires con `scale(1.5 1.2)`: una sola escala, y si falta largo cambia las medidas. Persona o ave: foto libre o imagen creada, salvo que puedas calcar bien la silueta.

## 3. Moverlo con suavidad

- **Retraso.** Cada parte sigue a la anterior un poco tarde: `sin(fase - t * 5)` en un cuerpo, un resorte por hoja en una planta.
- **Amplitud que crece** hacia la punta: la base casi no se mueve.
- **Peso.** Lo grande es lento, lo pequeño rápido. Resortes: v += (-70 x giro - 6 x v) x h en hojas; más blando en ramas.
- **Nada cambia de dirección en seco.** Gira poco a poco y frena con `exp(-k * h)`.
- **Una causa.** Una ráfaga que cruza, un dedo que toca el agua. Al terminar, se calma y el bucle se apaga. Nada de vaivén eterno.
- **Profundidad sin 3D:** al girar, una hoja se estrecha y cambia de tono.

## 4. Criticarlo

Con `-dibujos.png` y `-logica.png` delante, contesta con una casilla o un cuadro como prueba:

1. Tapa el título: ¿qué especie es? "Una planta" no vale; "una buganvilia" sí. ¿Qué rasgo lo demuestra?
2. ¿Dónde está la luz? ¿Todas las partes le hacen caso?
3. ¿Hay dos partes idénticas juntas? ¿Una línea de grosor constante? ¿Un borde recto sin motivo?
4. ¿Las partes salen de donde deben salir, sin huecos en la unión?
5. Compara dos cuadros seguidos: ¿la punta va por detrás de la base?
6. ¿Parece dibujado por la misma mano que la letra y los colores de la página?

Si falla la 1, rehaz la silueta. Si fallan la 2 o la 3, cambia la construcción. Solo si falla la 4 basta con retocar.
