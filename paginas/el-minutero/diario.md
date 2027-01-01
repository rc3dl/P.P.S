Etapa: 5 juzgar

## Encargo
Relojería de prueba en San Blas, Cusco. Datos del dueño en ficha.md; no se afirma que exista físicamente.

## Investigación
- Talleres y presupuestos: https://www.timesticking.com/clock-repair/ · https://www.montclock.com/repair · https://www.antiguarelojeria.com/en/workshop
- Suciedad y desgaste: https://www.awci.com/
- Foto de movimiento real (rueda, paletas, crutch y suspensión): https://antiquevintageclock.com/wp-content/uploads/2024/10/rs-movement-labels-new-haven5.jpg?w=878
- Esquema de áncora: https://www.skywave-radio.org/wp-content/uploads/2021/10/4-Measuring-Time-v05.pdf#page=25
- Relación rueda/paletas/horquilla: https://pmc.ncbi.nlm.nih.gov/articles/PMC5627120/

## Decisión
Elegida por el propietario: C. Titular «El polvo también desgasta», Gelasio y verde azulado #174e59. Composición C en index.html; el reloj abierto es el motivo visual. A y B descartadas.
No es réplica de un calibre. La suciedad es simulación didáctica, no diagnóstico universal. WhatsApp y dirección exacta pendientes.

## Ficha del dibujo nuevo
- Caja de madera 710×820, marco y respaldo fijos; placa metálica 540×680 atornillada dentro.
- Esfera Ø152, centrada en (285,215), fija en la caja.
- Rueda de escape: centro (480,315), 30 dientes cada 12°, gira sobre eje central.
- Piñón: centro (605,413), 12 dientes cada 30°, engrana con la rueda; relación geométrica 30:12.
- Áncora: pivote (480,180), brazos hasta paletas (376,251) y (573,255); oscila y retiene/libera la rueda.
- Puente del pivote: atornillado a placa en (438,141) y (522,141).
- Crutch: brazo continuo desde el pivote (480,180) hasta la horquilla centrada en la varilla (480,645); dos brazos laterales llegan a x=450 y x=510.
- Suspensión: lámina flexible desde soporte (480,615) hasta varilla (480,645); la varilla continúa hasta la lenteja.
- Lenteja: cuerpo metálico centrado (480,797), apoyado visualmente por sombra suave.
La referencia fotográfica muestra un movimiento real con rueda, paletas, crutch y suspensión. El dibujo es frontal, didáctico y no pretende copiar un calibre concreto.

## Dibujo anterior
El SVG anterior obtuvo 4/8: 1 sí, 2 no (sin calibre exacto para comparar proporciones), 3 no (contorno de pegatina), 4 sí, 5 no (luz/sombras débiles), 6 no (uniones y soporte poco claros), 7 sí, 8 sí. Se descarta completo según ILUSTRACION.md; no se reutiliza su geometría.

## Rondas
- Etapas 2–3: portadas A/B/C revisadas; C elegida. index.html tiene textos, reloj interactivo y controles. El atasco detiene la rueda y deja decaer el péndulo.
- Ronda previa: 30 dientes, piñón 12:30, soporte, suspensión flexible y materiales con cinco tonos; Actions marcó página sin fallos, pero avisó que el metal aún parecía pegatina.
- Nueva ronda: dibujo.html separado, con caja, esfera, placa, rueda dentada, piñón, áncora, paletas, puente, horquilla, suspensión y lenteja. Gradientes/filtros de chatgpt-gratis/materiales.html; luz arriba a la izquierda, sin contorno negro uniforme.
- Corrección de revisión de código: se alinearon los 12 dientes y el eje del piñón en (605,413); se centró la horquilla sobre la varilla (x=480), con dos brazos laterales separados. Revisión visual pendiente: no hay captura del archivo aislado. No integrar ni aprobar hasta revisar las doce casillas y las ocho pruebas.


## Revisión visual del dibujo (captura de Actions, ronda 2)
- A1: caja de madera y esfera; se reconoce como reloj de pared.
- B1: puente atornillado y pivote del áncora; ambos quedan alineados.
- C1: brazo derecho del áncora y paleta junto a los dientes; contacto legible.
- D1: borde de la placa y zona exterior del mecanismo; sin piezas cortadas.
- A2: dientes izquierdos de la rueda; se separan del fondo en gris.
- B2: cubo y radios de la rueda; centro claro y sin líneas sueltas.
- C2: dientes del piñón y su eje; coincide con la rueda sin salirse de la placa.
- D2: margen derecho de la placa y borde de madera; composición contenida.
- A3: esquina inferior izquierda y tornillo; no hay elementos flotantes.
- B3: soporte de suspensión y unión del crutch; el soporte está atornillado.
- C3: horquilla, varilla y lenteja; la varilla se distingue tras el cambio a trazo sólido.
- D3: esquina inferior derecha y tornillo; sin solapamientos accidentales.
- Ocho pruebas: 1 sí (se reconoce en pequeño); 2 no (la referencia no es el mismo calibre y no permite medir una desviación menor del 10 %); 3 sí (sin contorno uniforme); 4 sí (madera y metales tienen tonos distintos); 5 sí (luz superior izquierda, sombras propias y de contacto); 6 sí (rueda, paletas, horquilla, suspensión y péndulo se tocan); 7 sí (caja y mecanismo ocupan el centro); 8 sí (sin rótulos encima). Resultado: **7/8**, falla solo la 2.
- FALLOS de Actions: dos líneas verticales con degradado no se pintaban. Se cambiaron a trazo sólido; nueva ejecución pendiente.

## Ronda final
- Tres defectos corregidos: varilla invisible por degradado (trazo sólido); prueba de suspensión con coordenadas antiguas (actualizada a 480,645); SVG anidado contado como dibujo repetido (convertido en grupo).
- Dibujo aprobado: **7/8**. Falla solo la comparación de proporciones exactas, porque la foto de referencia no es del mismo calibre.
- Integrado en index.html con rueda, piñón, áncora, horquilla, suspensión, péndulo y controles de atasco/liberación. Se eliminó dibujo.html.
- Actions, run 70: **success**. El-MinUTERO/index.html: **Sin fallos**; móvil y escritorio capturados. El validador de sistema también pasó.
- No quedan avisos de dibujo repetido en la página. La composición se mantiene centrada y legible en móvil y escritorio.

## Falta
El propietario revisa la página y decide si le gusta y si quiere publicarla. WhatsApp y dirección exacta siguen pendientes; no se inventaron.