# El Minutero — diario

## Encargo
Página de prueba para una relojería de San Blas, Cusco. Entrevista y ficha guardadas en `ficha.md`.

## Investigación
- Times Ticking: https://www.timesticking.com/clock-repair/ — proceso y presupuesto antes de reparar; no copiar sus promesas ni logística.
- Patrick Mont: https://www.montclock.com/repair — evaluación individual, limpieza, aceite y calibración; no atribuir sus credenciales.
- Hands And Time: https://handsandtime.com/ — mecanismos y piezas concretas como protagonistas; no inventar trabajos propios.
- Antigua Relojería: https://www.antiguarelojeria.com/en/workshop — tipos de relojes y servicios claros; evitar aspecto de tienda.
- Otro oficio, Appliance Repair in Sarasota: https://appliancerepairinsarasota.com/our-process/ — enseñar el fallo y explicar el presupuesto antes de actuar.
- Hecho técnico: AWCI, A Practical Course in Clock Repair (https://www.awci.com/) y NAWCC, The Practical Lubrication of Clocks and Watches (https://www.nawcc.org/). Suciedad y aceite pueden formar una pasta abrasiva; la limpieza correcta precede al aceitado. No se afirma un intervalo fijo de mantenimiento.

## Decisión visual — pendiente de elección
Commit usado para el dado: `f7d6947e546e0bb17e1f5f513ffafc3ff64a2dcb`. Se usaron los caracteres 1–5 para A, 6–10 para B y 11–15 para C; una tirada por columna, sin repetir a gusto:
- A: `f7d69` — acción ya utilizable en portada; letra humanista tranquila; color tierra/mineral; vista desde arriba; ritmo denso de impreso útil.
- B: `47e54` — dibujo cruza de lado a lado con texto superpuesto; serif gruesa; color del material principal (madera); dibujo de línea uniforme; franjas de alturas distintas.
- C: `6e0bb` — solo letra gigante en portada y dibujo en sección 2; serif fina de gran tamaño; color intenso de todo el lienzo; siluetas planas superpuestas; pocas secciones largas.
No se cambió ninguna salida del dado. El registro previo no tenía tirada equivalente de portada/color; no se repite combinación registrada.

### Tres direcciones
A. **Primero lo miramos** — nace de la práctica diferencial: mostrar la pieza que falla antes de cobrar. Primera pantalla: mesa de relojero vista desde arriba, bajo ventana, con cajones ordenados y reloj abierto; el primer CTA permite consultar. Riesgo: el dibujo puede leerse como mesa genérica si no se distinguen con claridad esfera, caja y herramientas.
B. **¿Todavía tiene arreglo?** — nace de la pregunta del visitante y del reloj heredado. Primera pantalla: reloj de pared de madera y péndulo cruza la composición; el titular se coloca en una franja superior separada de la esfera. Riesgo: la superposición podría tapar el reloj; se controla con zona superior reservada y sin texto sobre la esfera.
C. **El polvo también desgasta** — nace del hecho técnico de que suciedad y aceite pueden formar una pasta abrasiva. Primera pantalla: titular grande; diagrama conceptual de ruedas en la siguiente zona, no un mecanismo técnico real. Riesgo: sonar demasiado técnico; el texto lo traduce a una consecuencia sencilla y remite a revisión.

### Prueba anti-slop
- Cambio de nombre: A falla si se sustituye por otro negocio sin el hábito de abrir el reloj y enseñar el fallo; B falla si no trabaja con relojes heredados/de pared; C falla si el servicio no incluye limpieza y aceitado. Son descartables si pierden su hecho distintivo.
- Utilidad: A enseña el proceso y permite iniciar consulta; B responde a la duda de quien heredó un reloj parado; C explica por qué no basta con echar aceite.
- Posible: las tres se pueden resolver con HTML/CSS/SVG y tipografías web cargadas. No dependen de fotos no disponibles ni de datos externos del negocio.
- Fallo deliberado de prueba A: el dibujo de mesa puede confundirse con escritorio, por falta de rasgos inequívocos de relojero; corregir con piezas de reloj claramente visibles.
- Fallo deliberado de prueba B: el titular puede ocultar la esfera y destruir la lectura del objeto; corregir separando la banda del texto del área de esfera.
- Fallo deliberado de prueba C: el diagrama de engranajes puede parecer un icono sin función; mantenerlo como esquema conceptual, sin presentarlo como calibre real, y explicar la relación entre suciedad y desgaste.
- Tres elementos propios: revisión gratis antes de presupuestar; enseñar la pieza que falla antes de cobrar; reloj de pared heredado como protagonista. Los explica el testimonio del dueño y el público objetivo.
- Idea obvia prohibida: relojería negra/dorada de lujo, serif fina pequeña, reloj pulido a la derecha y tarjetas de servicios. Contradice el taller luminoso, la exclusión de dorados y el proceso transparente.

### Ficha de ilustración
- A, vista superior: ventana con marco y dos paños; mesa rectangular; cuatro cajones frontales; reloj abierto sobre mesa con caja circular, esfera, eje central, agujas unidas al eje y rueda/placa visible; piezas pequeñas ordenadas. Materiales: madera, metal y vidrio. La mesa no debe confundirse con escritorio.
- B, reloj de pared: caja de madera vertical; esfera circular dentro de caja; agujas unidas al eje; marcas horarias; varilla del péndulo conectada a la parte inferior del mecanismo; lenteja unida al extremo. No ocultar esfera con el titular.
- C, esquema conceptual: dos ruedas dentadas con centros separados; dientes/siluetas en contacto visual; ejes; partículas de suciedad como puntos separados. No afirmar que el esquema representa un calibre concreto ni dibujar un tren funcional no investigado.
- Luz arriba a la izquierda; materiales diferenciados por valor/tono. Sin dorados.

### Crítica de la primera lámina de Actions
- A: el dibujo se leía como reloj/estuche simplificado, no como mesa de relojero; faltaban señales inequívocas de ventana y cajones. Corrección: vista cenital de mesa bajo ventana, cajones alineados y reloj abierto visible.
- B: el titular atravesaba la esfera tanto en escritorio como en móvil; el CTA quedaba comprimido al pie en móvil. Corrección: titular en zona superior, esfera despejada, pie con CTA en bloque propio.
- C: engranajes demasiado pequeños y geométricos, como icono; la composición repetía la columna texto/dibujo de A. Corrección: titular dominante a todo el ancho y diagrama horizontal de siluetas planas en la siguiente zona.
- Las tres usaban Arial, prohibida como elección tipográfica; sustituidas por Atkinson Hyperlegible, Bree Serif y Gelasio, respectivamente. Las tres composiciones ahora responden a sus tiradas independientes.

## Rondas
- Ronda 0: portadas iniciales; Actions #34 terminó success, pero la captura reveló solapamiento de B, dibujos simplificados y tipografía sin elección.
- Ronda 1: corregidas A/B/C; nueva captura de Actions pendiente de abrir y verificar. No se puntúa antes de mirar la nueva lámina.

## Falta
- Elegir A, B o C.
- WhatsApp exacto pendiente; no inventar enlace ni número.
- Después de la elección: registrar la dirección, borrar portadas según el flujo y construir la página.
