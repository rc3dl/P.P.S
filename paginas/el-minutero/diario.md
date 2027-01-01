Etapa: 4 mejorar

## Encargo
Página de prueba para una relojería de San Blas, Cusco. Entrevista y datos exactos en ficha.md.

## Investigación
- Times Ticking: https://www.timesticking.com/clock-repair/ — proceso y presupuesto antes de reparar.
- Patrick Mont: https://www.montclock.com/repair — evaluación individual, limpieza y calibración.
- Hands And Time: https://handsandtime.com/ — mecanismos como tema visual.
- Antigua Relojería: https://www.antiguarelojeria.com/en/workshop — tipos de relojes y servicios.
- AWCI: https://www.awci.com/ — suciedad/aceite y desgaste.
- Escape de áncora: https://mechanicalnotebook.com/pages/anchor-escapement.html y https://www.abbeyclock.com/anchor.html — dientes alternan bloqueo/liberación en las paletas; el áncora se conecta al péndulo por la horquilla.
- Estudio académico: https://pmc.ncbi.nlm.nih.gov/articles/PMC5627120/ — relación entre péndulo, áncora y rueda; existen variantes de escape.

## Decisión
Elegida por el propietario: C. Conservar titular «El polvo también desgasta», Gelasio y verde azulado #174e59. Sustituir engranajes conceptuales por reloj de pared abierto inspirado en B. B se descarta como dirección completa; A también.
La ilustración incluye caja y esfera, rueda de escape, áncora con dos paletas, horquilla conectada al péndulo y lenteja. El atasco de suciedad es una simulación explicativa, no diagnóstico universal. Cadena: tren de ruedas → diente de escape → paleta → áncora/horquilla → péndulo. El atasco bloquea el contacto, la rueda deja de avanzar y el péndulo pierde amplitud.
Reglas: rueda inmóvil mientras el atasco está activo; áncora, horquilla y péndulo comparten ángulo; amplitud no negativa. No se atribuye una avería concreta al reloj de un cliente.

## Rondas
- Primera crítica de Actions (captura de etapa 3, commit inicial de index.html):
  1. Dibujo, centro del mecanismo: la varilla del péndulo atraviesa el centro de la rueda de escape; no se distingue una horquilla que la conecte al áncora. Falla porque las piezas parecen montadas en el mismo eje, no un escape de áncora. Causa: ambos grupos usan el pivote (650,445) y la varilla pasa por x=650; la horquilla no llega a abrazar la varilla. Arreglo: separar el péndulo a la izquierda y dibujar la horquilla desde el pivote del áncora hasta la varilla.
  2. Dibujo, rótulos sobre la rueda: «Áncora» y «Rueda de escape» cruzan las piezas y se vuelven ilegibles en celular. Causa: textos de 23 unidades dentro del SVG, que se reduce con el reloj. Arreglo: quitar los rótulos del SVG y describir cada pieza debajo, en texto HTML.
  3. Primera pantalla de escritorio: el titular de 13.5vw consume demasiado alto y la descripción/botón quedan apretados al borde inferior. Causa: tamaño máximo de 184px más padding y separación vertical. Arreglo: limitar el titular a 144px y 10.5vw.
  4. Interacción: no se generó -logica.png ni aparecieron controles. Causa: los escapes de backtick y de ${ en el script se conservaron literalmente por String.raw, rompiendo el JavaScript. Arreglo: corregir las plantillas del script, exponer la escena y volver a comprobar sus reglas.
  5. CTA superior: dice «Consultar por WhatsApp» pero solo salta a #contacto y no hay enlace real porque falta el número. Causa: destino provisional con etiqueta de acción final. Arreglo: llamarlo «Ver contacto y horario» hasta recibir [TU WHATSAPP].
- Etapa 2: portadas A/B/C y primera lámina revisadas. C elegida; el dibujo abstracto era su defecto principal.
- Etapa 3: textos.md escrito antes del código; index.html construido a partir de C y del reloj de B. Se añadieron controles para atascar/liberar el escape y texto que explica el diagnóstico transparente.
- Ajuste técnico previo a revisión: horquilla acompaña el movimiento y las reglas comprueban que la rueda no avance durante el atasco y que las piezas ligadas compartan ángulo.
- Ronda 1 (guardada en e33c8d9): péndulo desplazado a un eje propio; horquilla enlazada al pivote del áncora y su extremo sigue el movimiento del péndulo; se quitaron rótulos internos del SVG y se describen las piezas debajo; titular limitado a 144px; CTA pasa a «Ver contacto y horario» hasta recibir el número; se corrigieron los escapes literales del JavaScript para que la escena pueda ejecutarse. La primera captura mostró también que el botón WhatsApp no tenía destino real: ya no se presenta como acción completada.
- Ronda 1 revisada: la captura nueva confirma que el péndulo ya no atraviesa la rueda, la horquilla llega a la varilla y la página no tiene FALLOS. La lámina -logica.png se generó; atascar congela la rueda y amortigua el péndulo. AVISO restante: el texto «Contacto bloqueado» era diminuto y una línea lo cruzaba.
- Ronda 2: se eliminó ese rótulo y su línea; el estado de bloqueo ya se explica fuera del SVG. Se explicitó que polvo y aceite pueden formar una pasta abrasiva, se elevó la lenteja para separarla del borde inferior y se limpió el texto de contacto duplicado.
- La ejecución global seguía fallando por la portada B antigua, ya descartada por el propietario. Se retirarán los tres borradores A/B/C porque index.html ya contiene la dirección elegida.

## Falta
Etapa 4: abrir el resultado de Actions del commit de index.html, ver -dibujos.png, todas las vistas de celular/escritorio y -logica.png; anotar tres defectos concretos y corregirlos. WhatsApp [TU WHATSAPP] y dirección [DIRECCIÓN EXACTA].
