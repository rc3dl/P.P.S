# Auditoría Votaciones y Resultados · 18-dic-2026

Estado de partida: `main` @ 876cee8, árbol limpio. Capturas de antes en `before/` (1440×900 y 390×844, `?preview=votante`, datos sintéticos) y fotogramas del cambio de categoría en `before/motion/`.

## Defectos demostrables (prioridad)

| # | Prioridad | Dónde | Hallazgo | Evidencia |
|---|---|---|---|---|
| 1 | Alta | Votaciones y Resultados, móvil y escritorio | Elegir una categoría en el selector devuelve la página arriba del todo: el estudiante pierde las propuestas y vuelve a ver la cabecera. | Sonda: scrollY 376 → 0 (390 px), 395 → 0 (1440 px), 287 → 0 (Resultados 390 px). `App.jsx` `navigate()` llama a `scrollTo(0)` también cuando solo cambia la categoría. |
| 2 | Alta | Iconos de categoría | No forman familia: Prendas es una silueta rellena con costuras, Nombres son dos cartas con letras de la fuente («P», «N»; dependen de la tipografía y se empastan a 36 px), Ideas libres es un átomo genérico. Pesos, trazos y nivel de detalle distintos. | `vot-*-m.png`: a 36 px el icono de Nombres es ilegible. |
| 3 | Alta | Portada generada de Prendas sin foto | La prenda se sale del encuadre (recortada por la derecha o casi invisible en la tarjeta destacada) y las iniciales gigantes («CA», «SG») no significan nada para el estudiante. | `vot-prenda-d-full.png`, `res-prenda-d-full.png`. |
| 4 | Media | Resultados | La cabecera muestra la etiqueta de Votaciones («03 · PROPUESTAS ABIERTAS») y el título no cambia con la categoría, a diferencia de Votaciones: las dos vistas no se sienten iguales. | `res-libre-m-full.png`. |
| 5 | Media | Resultados | La cifra y la barra arrancan cuando se ve el 35 % de la tarjeta: con la parte alta visible se lee «0 votos recibidos · 0 %» junto a «61 de 61 votos». | `res-nombre-m-full.png`. |
| 6 | Media | Ideas libres | La tarjeta va girada (±0,7°) con el formulario dentro: texto y campo de comentario torcidos, y el borde discontinuo es el mismo del estado vacío. | `vot-libre-d-full.png`. |
| 7 | Media | Ambas | Categoría y descripción repetidas tres veces (cabecera, selector, encabezado de sección); en móvil la cabecera ocupa ~400 px antes del selector y las propuestas empiezan por debajo del pliegue. | `vot-prenda-m-full.png`. |
| 8 | Baja | Ambas | Adornos sin función: «27» suelto junto al icono, flechas «↗» (sugieren enlace externo) en el selector, filete «— P.P.S. —» y «Promoción 2027 · La Chorrera» bajo el total, etiquetas numeradas «01 · VESTUARIO». | Capturas de escritorio. |
| 9 | Baja | Movimiento | Al cambiar de categoría el icono grande entra desde escala 0,6 con giro de −14° y rebote 0,32 (exagerado); la palabra del título tarda 700 ms (acción frecuente, > 300 ms). | `VotingPage.jsx`, `motion.css`. |

## Sin defecto

- Sin errores de consola ni desbordes horizontales en las 24 capturas.
- Sin cambio de diseño (CLS 0) durante el cambio de categoría.
- Fondo de las páginas internas estático por diseño (WCAG 2.2.2); la seda animada solo vive en la pantalla de acceso.
- `prefers-reduced-motion` ya cubre entradas, barras y View Transitions.

## Exportaciones Excel/PDF (auditoría, 18-dic-2026)

Datos sintéticos (1 300 participantes, 27 propuestas, 1 600 votos, 420 eventos; tildes, Ñ, títulos largos y vacíos, textos tipo fórmula) generados con los constructores reales en Chrome, más descarga real desde los diez botones del panel con el fixture DEV `?preview=admin`. Sin datos ni cuentas reales.

| # | Prioridad | Dónde | Hallazgo | Estado |
|---|---|---|---|---|
| E1 | Media | Excel · Votos y revisión · hoja Resumen | La columna «Grupo» medía 3 de ancho: las letras de grupo salían cortadas. Los anchos no coincidían con la posición de las tablas. | Corregido (`reports/votes.js`, solo anchos). |
| E2 | Media | Los cinco Excel | La insignia (PNG de 685 KB) se guardaba una vez por hoja (3–4 copias): archivos de 2,1–2,8 MB. | Corregido (`workbook.js`: una sola copia en `xl/media`; 0,71–0,82 MB). |
| E3 | Baja | PDF de Auditoría con pocos datos | Eje con marcas repetidas («1, 1, 1, 0, 0») y «(1 eventos)». | Corregido (`pdf-report.js` marcas enteras; `reports/audit.js` singular en JS y en la fórmula de Excel). |
| E4 | Baja | Votos y Participantes (lectura rápida) | «1300» sin separador de miles mientras las tarjetas dicen «1,300». | Corregido (`thousands()`). |
| E5 | Baja | PDF de Votos, gráfico por grupo | Con 26 grupos las etiquetas del eje quedan muy juntas; legibles, sin solapes. | Documentado. |
| E6 | Baja | Auditoría, «Resumen del cambio» | Muestra los valores tal como están en la base (`approved`, `open`). | Documentado (depende de los datos guardados). |
| E7 | Info | Permisos | `results:export` exporta recuentos internos no publicados; la migración `20261214183900` lo concede a propósito y viene desactivado por defecto. Propuestas sin `results:read` ocultan los votos de resultados no publicados (verificado en el PDF: nota al pie). | Sin cambio (contrato funcional). |

Sin defecto: ZIP/XML válidos; textos tipo fórmula guardados como texto (0 en `<f>`, Excel no los convierte); 0 errores de fórmula al recalcular en Excel 16; PDF con cabecera, xref y EOF válidos; paginación de 3 a 50 páginas sin cortes; el PDF de Votos avisa de que muestra 1 500 de 1 600 filas; insignia oficial en todas las cabeceras.
