# Puerto Nueve

## Encargo
Página de prueba para cevichería en Chorrillos, Lima. Nueve platos con precios enteros en soles; pedido para recoger en local y preparar mensaje de WhatsApp. Dirección y WhatsApp pendientes entre corchetes. Solo rama `claude/project-thread-tsiwd5`.

## Investigación
- [El Marati](https://www.elmarati.com/): identidad y carta de cevichería de Chorrillos; referencia de oficio, sin copiar fotos ni textos.
- [El Paraíso Marino](https://elparaisomarino.com/index.html), [Cevichería 7 Pescados](https://www.rappi.com.pe/restaurantes/90496-cevicheria-7-pescados) y [La Chalana](https://la-chalana.ueniweb.com/): comparar carta, categorías y contacto sin importar datos ajenos.
- [George Fonseka, experiencia de pedido](https://www.georgefonseka.com/work/online-ordering-experience): el modo de recogida se explica antes de terminar el pedido.
- [IMARPE: ficha de concha negra, Anadara tuberculosa](https://biodiversidadacuatica.imarpe.gob.pe/Files/ExportarEspeciePdf?taxonId=361): bivalvo ovalado y abombado, oscuro, con numerosas costillas radiales y superficie rugosa. [Boletín IMARPE 2019](https://repositorio.imarpe.gob.pe/server/api/core/bitstreams/b4ec68cd-e36d-408b-a05a-78315928b82b/content) amplía la descripción de la especie.
- [PRODUCE/SANIPES: conservación del pescado](https://www.gob.pe/institucion/produce/noticias/894564-produce-brinda-recomendaciones-para-reconocer-pescado-fresco): cadena de frío y pescado cubierto de hielo cerca de 0 °C. No convertirlo en una afirmación publicitaria del negocio.

## Decisión
Dado `b76f8`: objeto pequeño en espacio amplio, serif gruesa, oscuro con color, primer plano cercano y ritmo denso. Elegida «La concha de firma»: el plato de S/42 da una identidad concreta. Descarté el limón (menos propio) y la comanda como identidad (reduce el negocio a la interfaz). Titular: «El ceviche de conchas negras está en la carta: S/42». Paleta #123B43, #D06F53, #F2EEE5, #B7C9B4 y #E4C95A; Roboto Slab + DM Sans. Composición final apilada y centrada, para no repetir la portada lateral de otras páginas. Secciones: carta, pedido, recogida y contacto. Una única apertura de valva al cargar; los datos quedan quietos.

## Rondas
- Crítica inicial (commit `97c45f2`, Actions #17): tres defectos. (1) La ilustración se leía como abanico/vieira, no como bivalvo oscuro; causa: silueta triangular y costillas simplificadas; prueba de aceptación: reconocer una concha bivalva oscura abierta sin leer el texto. (2) Los nueve platos se repetían en la carta y en la comanda; causa: dos listas independientes; prueba: cantidades junto a cada plato y resumen solo de seleccionados. (3) «Armar mi pedido» daba 3.4:1 y los botones +/− medían 38 px; prueba: contraste ≥4.5:1 y controles ≥44×44 px.
- Prueba a ciegas: la primera versión no pasó; se identificó como concha de abanico genérica. IMARPE confirmó la morfología que faltaba. La versión final se lee como bivalvo oscuro y abierto, con valva superior ovalada y costillas radiales. No afirmo que un observador pueda identificar inequívocamente *Anadara tuberculosa* sin contexto: sigue siendo una interpretación gráfica, no una lámina taxonómica.
- Mejora visual/funcional (commit `5775c7f`): portada vertical centrada; verde marino dominante declarado en meta; ilustración propia rehecha; selector +/− junto a cada plato; resumen solo con elegidos; total y texto de pedido; CTA amarillo oscuro de alto contraste. Contraste calculado del CTA: 8.99:1; botones de cantidad: 44×44 px.
- Capturas abiertas de Actions #21: celular completo y por tramos, computadora completa y por tramos, y dibujo ampliado. La carta aparece una sola vez, el resumen no duplica el menú, no observé desbordes laterales ni objetos que oculten texto. Actions informó «Sin fallos» para Puerto Nueve y no emitió avisos de originalidad.
- La lámina de movimiento #21 reveló que el contorno de la valva seguía quieto y solo cambiaba el relieve. Ajuste en commit `f7361f5`: la silueta, las costillas y el borde coral pertenecen al mismo grupo animado; la valva superior se levanta 16 px y rota 1° hasta asentarse. La animación respeta `prefers-reduced-motion`.
- Aviso de dibujo de Actions #23: el detalle coral tenía extremos sueltos en A2/D2. Se remató con uniones redondas. En #27 desapareció D2, pero A2 persistió; la lámina ampliada reveló que el causante era otra línea, el segundo contorno verde pálido que empezaba fuera de la valva. Se retiró esa línea redundante en `07f7077`, conservando el borde principal de la valva y la costura coral.
- Revisión visual final #29, commit `07f7077`: completada con éxito. Para Puerto Nueve, informe **«Sin fallos» y sin avisos**. Abrí las ocho capturas: dibujo, movimiento, celular completo y por tramos, computadora completa y por tramos. El dibujo final no tiene marcas rojas de extremos sueltos; los cuadros pequeños mantienen el reconocimiento como bivalvo oscuro abierto. La secuencia de seis cuadros deja ver el levantamiento de la valva superior respecto de la inferior fija; la animación no desplaza el texto. No observé cortes ni desbordamiento horizontal en las vistas móvil o escritorio.
- Validación del sistema #57 para la rama después del arreglo: aprobada. Skills/pines, contratos, sintaxis, manifiestos y Graph Explorer pasan.

## Puntuación de la ronda
- Propia: 4/5 — dibujo ovalado, oscuro y abierto, vinculado al plato de S/42; no doy 5 porque continúa siendo una interpretación estilizada.
- Clara: 4/5 — carta, cantidades, total, recogida y acción están en secuencia explícita.
- Coherente: 4/5 — composición apilada, paleta y tipografía son consistentes; la apertura completa se ve en seis cuadros; la secuencia es sutil, pero perceptible al comparar el contorno superior con la valva inferior fija.
- Cuidadosa: 4/5 — controles de 44 px, contraste corregido y capturas sin cortes laterales observados.
- Honesta: 4/5 — precios y horario proceden del encargo; ubicación y número se muestran como pendientes, sin inventarlos.
- Punto más débil: el dibujo está más cuidado y supera la revisión automatizada; sigue siendo una síntesis estilizada, no una representación taxonómica inequívoca.

## Falta
[DIRECCIÓN PENDIENTE] y [WHATSAPP PENDIENTE]. Hasta que exista un número real, el sitio prepara y copia el resumen, pero no puede abrir una conversación real de WhatsApp. No publicar la página como información operativa hasta completar esos datos y la revisión visual final #29 pasó sin fallos ni avisos. La ubicación y el número siguen pendientes.
