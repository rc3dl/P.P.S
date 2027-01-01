Etapa: 4 mejorar

## Encargo
Relojería de prueba en San Blas, Cusco. Datos del dueño en ficha.md; no se afirma que exista físicamente.

## Investigación
- Proceso y presupuesto: https://www.timesticking.com/clock-repair/
- Evaluación y limpieza: https://www.montclock.com/repair
- Servicios: https://www.antiguarelojeria.com/en/workshop
- Suciedad/aceite y desgaste: https://www.awci.com/
- Foto de movimiento real con rueda, paletas, crutch y suspensión: https://antiquevintageclock.com/wp-content/uploads/2024/10/rs-movement-labels-new-haven5.jpg?w=878
- Esquema de áncora: https://www.skywave-radio.org/wp-content/uploads/2021/10/4-Measuring-Time-v05.pdf#page=25
- Relación rueda/paletas/horquilla: https://pmc.ncbi.nlm.nih.gov/articles/PMC5627120/

## Decisión
Elegida por el propietario: C. Mantener titular «El polvo también desgasta», Gelasio y verde azulado #174e59. Reemplazar engranajes abstractos por el reloj de pared abierto de B. A y B quedan descartadas como portadas; el diseño C se materializó en index.html.
No es una réplica de un calibre concreto. La suciedad en el contacto es una simulación didáctica, no diagnóstico universal. El número y la dirección exacta siguen pendientes.

## Ficha del objeto
- Caja 760×1010 | madera | marco y respaldo fijos.
- Esfera Ø252 | metal esmaltado | fija en la parte superior.
- Placa 490×555 | metal | atornillada a la caja.
- Rueda de escape Ø186 | metal | eje (650,580), avanza un diente por liberación; modelo didáctico de 30 dientes.
- Dientes | metal | solidarios a la rueda; contactan alternadamente las paletas.
- Áncora | metal | pivote (650,445); oscila entre dos topes.
- Paletas | metal | extremos de áncora; retienen y liberan dientes alternadamente.
- Crutch/horquilla | acero | brazo desde el pivote hasta la horquilla que abraza la varilla.
- Suspensión | lámina flexible de metal | sujeta arriba a la placa; sostiene la varilla y flexa.
- Varilla y lenteja | metal | cuelgan de la suspensión y oscilan juntas.
- Piñón de arrastre | metal | engrana con la rueda de escape; avanza en relación inversa.
La vista es frontal y esquemática: la posición exacta de suspensión, rueda y tren cambia según el calibre.

## Revisión del dibujo (ronda 2)
- A1: esquina superior izquierda de caja; B1: mitad izquierda de esfera; C1: mitad derecha de esfera y agujas; D1: esquina superior derecha de caja.
- A2: fondo de placa; B2: varilla y horquilla; C2: pivote, áncora y parte alta de rueda; D2: borde derecho de rueda y paleta.
- A3: placa vacía; B3: varilla y lado izquierdo de lenteja; C3: lado derecho de lenteja; D3: borde inferior derecho de placa/caja.
- Pruebas: 1 sí (se reconoce reloj con péndulo en pequeño); 2 no (no hay calibre exacto para medir al 10%); 3 no (contornos oscuros uniformes); 4 sí (madera/metal/esfera se distinguen); 5 no (luz y sombras poco definidas); 6 no (faltan soporte de pivote y suspensión visibles); 7 sí (el reloj ocupa la lámina); 8 sí (sin rótulos encima). Total provisional: 4/8; dibujo aún no pasa.
- Tres defectos de esta ronda:
  1. Centro-derecha, rueda de escape: el anillo de guiones no muestra dientes puntiagudos ni el paso de un diente. Causa: stroke-dasharray en .wheel-tooth. Arreglo: dientes individuales calculados cada 12°; se valida distinguiendo 30 puntas y el contacto con ambas paletas en gris.
  2. Parte superior del mecanismo: la varilla nace del aire y el pivote del áncora parece flotante. Causa: no hay soporte atornillado ni lámina de suspensión. Arreglo: dibujar ambos soportes y sus uniones; se valida siguiendo cada pieza hasta la placa.
  3. Toda la ilustración: parece pegatina plana por contornos repetidos y falta de sombras. Causa: stroke oscuro uniforme y ausencia de sombra de contacto. Arreglo: tres tonos por material, luz única desde arriba a la izquierda y sombras coherentes; se valida sin depender del contorno negro.

## Revisión de la ronda 3
- Actions: página sin fallos; único aviso: 13 de 14 piezas conservan el mismo contorno oscuro, por lo que el mecanismo aún parece una pegatina.
- Tres defectos de la ronda:
  1. Piezas de metal: contorno repetido en casi todas. Causa: strokes oscuros en .metal, .tooth, rueda, piñón y lenteja. Arreglo: quitar contornos de superficies y separar con gradientes y sombras; validar en gris sin líneas negras.
  2. Suspensión: la lámina se dibuja fija mientras el péndulo oscila. Causa: spring leaf sin deformación en pinta(). Arreglo: flexión curva ligada al ángulo del péndulo; validar extremos unidos y curvatura variable.
  3. Materiales: metal y madera tienen poco volumen. Causa: gradientes cortos y sombras débiles. Arreglo: cinco tonos, brillo superior izquierdo, sombra inferior derecha y contacto suave; validar que madera, metal y esfera se distingan.

## Rondas
- Etapa 2: portadas A/B/C revisadas; C elegida. El título/color se conservan; el dibujo abstracto se sustituyó.
- Etapa 3: textos.md se guardó antes del código. index.html usa la composición C y el reloj abierto de B; escena interactiva con paso fijo y pruebas window.escena.
- Ronda 1: se separó la varilla de la rueda, se añadió la horquilla, se quitó texto del SVG, se redujo el titular y se arregló el JavaScript. La captura confirmó controles y -logica.png.
- Ronda 2: se quitó «Contacto bloqueado» y su línea, se subió la lenteja, se explicó la pasta abrasiva y se limpió el contacto duplicado. Actions marcó la página sin fallos ni avisos; el fallo global era la portada B antigua.
- Ronda 3: rueda de 30 dientes, piñón de 12 dientes en relación inversa 12:30, soporte del áncora y suspensión; el escape libera un diente por cruce, el piñón avanza en sentido inverso y el impulso repone la amplitud. Motor de paso fijo copiado de escenas/bicicleta.html.
- Ronda 4 (d0e50b5): superficies metálicas sin contorno, gradientes de cinco tonos, sombras de contacto y flexión de la lámina de suspensión ligada al ángulo del péndulo. index.html queda en 441 líneas, dentro del KIT. Actions run 61 pendiente de capturas.
