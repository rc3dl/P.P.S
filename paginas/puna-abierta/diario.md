Etapa: 4 mejorar
Tipo: web completa

## Encargo
Puna Abierta: seis caminatas desde Huaraz con los precios, días y condiciones recibidas; web multipágina. Número, dirección y nombres de guías siguen pendientes.

## Decisiones y fuentes
- Fuentes oficiales de PROMPERÚ, DIRCETUR, MINCETUR y Peru.travel para las referencias geográficas.
- CDC Yellow Book 2026 para la aclimatación. Huaraz aparece a 3.052 m en el inventario de MINCETUR.
- Indecopi comunicó una restricción de turismo de montaña en nevados de la Cordillera Blanca del 14-12-2026 al 31-03-2027, salvo circuitos convencionales autorizados. No se afirma que Puna Abierta tenga autorización. Laguna 69 requiere operador con contrato vigente.
- Los datos de Quilcayhuanca–Cojup y Huayhuash corresponden a variantes publicadas por otras agencias, no al itinerario confirmado de Puna Abierta.
- El dueño confirmó que todas las tarifas son por persona. Los adelantos publicados equivalen al 30 % de cada tarifa; reserva multiplica el total y el adelanto por el tamaño del grupo.

## Dado de portada
SHA usado antes de la ronda: e855478fa2dfa603d06cb2bdd9dfc302b8127ae9; código e8554.
- e: primera acción para revisar aclimatación.
- 8: titular geométrico de tamaño grande.
- 5: paleta clara y fría.
- 4: grabado; se aplica a líneas gráficas, no a fotografías, para conservar su color documental real.
- 4: composición organizada en franjas de alturas distintas.
La portada usa una fotografía grande de Taulliraju y el entorno de Punta Unión, que representa lo que se vende. Los créditos fotográficos aparecen solo en la página de fuentes y fotografías.

## Revisión visual 1
Detectó créditos de 11 px, áreas táctiles menores de 44 px, etiqueta de menú en conflicto, falta de imágenes en páginas de información y exceso de micro-rótulos. Ronda correctiva: textos y créditos de 15 px; controles táctiles de 44 px; aria-label dinámica para el menú; imágenes en Rutas, Aclimatación, Servicio y Reserva; créditos ordenados en cuadrícula; portada sin imagen repetida; segunda foto de Laguna 69 reemplazada por una vista diferente.

## Cierre de etapa 4
- El informe de compilación quedó en **Sin fallos. Todos los enlaces llevan a su sitio.** Se generaron las 12 páginas.
- Se completaron dificultad, temporada, lista de equipo y recorrido por jornadas en las seis fichas. Las duraciones, desniveles, pasos y campamentos se presentan como referencias aproximadas de las rutas documentadas; el ritmo y las pausas dependen del guía, el clima y el grupo.
- Se sustituyó la tabla horizontal por una cuadrícula de tarjetas; en móvil cada tarjeta muestra precio y duración sin desplazamiento lateral.
- La portada usa una fotografía a todo el ancho del entorno de Santa Cruz; las fichas, el catálogo, la guía de altura, el servicio y la reserva muestran fotos reales de los destinos.
- Los créditos de autor y licencia se concentran en `creditos.html`; en las demás páginas las leyendas describen el lugar, sin enlaces de atribución. La foto de botas es una referencia de stock CC0, no material propio de la agencia.
- La tipografía secundaria se elevó a 15 px como mínimo en las reglas principales y los enlaces de lectura y crédito tienen objetivo táctil de 44 px. Se redujeron los rótulos decorativos y se dejó una sola nota de acceso en el catálogo, sin repetición de paneles amarillos.
- Laguna 69 y Pastoruri distinguen la cota de la montaña del recorrido turístico. La aclimatación explica la llegada a Huaraz a 3.052 m y no recomienda hacer trekking exigente al día siguiente desde Lima.
- Se mantuvo la reserva sin WhatsApp ficticio: el formulario prepara el mensaje y calcula el 30 % de la tarifa indicada.

## Tres asuntos que aún dependen del dueño
1. Facilitar el número de WhatsApp, la dirección de la oficina y los nombres reales de los guías.
2. Confirmar que los recorridos diarios y campamentos de Quilcayhuanca–Cojup y Huayhuash coinciden con la operación real de Puna Abierta.
3. Aportar o verificar las autorizaciones vigentes necesarias para Laguna 69 y para cada circuito de la Cordillera Blanca, en especial durante las restricciones de temporada.

## Siguiente etapa
Etapa 5 requiere revisión independiente en otra conversación, de acuerdo con VEREDICTO.md. No autoaprobar ni alterar el veredicto desde esta etapa.

Recompilar y abrir las nuevas capturas móvil/escritorio. Corregir cualquier FALLO y registrar los dos defectos restantes más importantes. La etapa 5 exige juicio independiente en otra conversación; no autoaprobarse.

## Segunda ronda de etapa 4 · 2 de enero de 2027

- Se corrigió el sistema compartido: margen base cero para figuras y listas, anchura del inicio alineada con las páginas interiores, y columnas del pie con enlaces separados.
- La portada sustituyó la vista de ciudad por Taulliraju/Punta Unión a todo el ancho; los créditos se retiraron de portada, catálogo, fichas, aclimatación, servicio y reserva y se dejaron en `creditos.html`.
- Todas las tarifas están marcadas como **Precio por persona**. Los importes numéricos (`precio_num`, `deposito_num`) evitan errores con los decimales; el formulario muestra total del grupo y adelanto en vivo y prepara el mensaje.
- Santa Cruz usa un único punto máximo: **Punta Unión, 4.750 m**. La ficha, el recorrido y el perfil se basan en MINCETUR y PROMPERÚ; se eliminó el valor alternativo de 4.733 m. `Altitud máxima` presenta un único valor, nunca un rango.
- Las tres travesías de varios días incluyen un perfil de altura interactivo por jornada. Slider táctil y puntos SVG responden a teclado y toque; cada día muestra lugar, altitud y pernocta. Se añadieron fotos por etapa donde existe fotografía auténtica; no se inventa imagen de Cojup ni de Arhuaycocha.
- Las fotografías de portada, galería y etapas se abren en un visor de tamaño completo con cierre accesible.
- Aclimatación ahora pregunta cuántas noches completas se durmió en Huaraz y por síntomas. Da opciones progresivas para salidas de un día y no habilita automáticamente las travesías de varios días por contar noches.
- Se revisaron capturas de escritorio y móvil del inicio, rutas, reserva, aclimatación, créditos y ficha Laguna 69. La primera ronda encontró objetivos táctiles pequeños, alineación del título de portada, enlaces de créditos cortos e imagen vacía del visor; sus correcciones están guardadas y pendientes de la última revisión visual automática.

## Cierre de la segunda ronda · revisión final

- La portada muestra el entorno de montaña de Santa Cruz/Taulliraju a todo el ancho; ya no abre con una foto de la ciudad. La atribución de portada y de todas las demás imágenes está únicamente en `creditos.html`.
- Se simplificaron los pies de las miniaturas de créditos: las imágenes se identifican por ruta/uso y la lista enlaza cada archivo a su fuente y licencia, sin duplicar la misma atribución debajo de cada miniatura. Los nombres de una misma autora aparecen en varias entradas solo cuando corresponden a fotografías distintas.
- La revisión visual final de GitHub terminó en **success** (run `53237619035`). Las doce páginas de `puna-abierta` figuran como **Sin fallos**; el informe del sitio también indica que todos los enlaces llevan a su destino.
- La revisión generó y guardó capturas de las tres rutas multidiarias a 1280 px y 360 px: Santa Cruz (4 puntos/días), Quilcayhuanca–Cojup (3) y Huayhuash (8). Se abrieron las seis capturas y no se observaron recortes, desbordes ni deformación del perfil.
- La validación del sistema sobre el mismo conjunto de cambios también pasó. El perfil responde al slider y a teclado; la lectura viva presenta jornada, punto, altitud y lugar de pernocta.
- En Santa Cruz el máximo queda unificado en **4.750 m** para Punta Unión. Los límites del perfil usan puntos de miles consistentes (por ejemplo, 2.900–4.750 m); el campo "Altitud máxima" es un único valor.
- La reserva muestra el precio por persona y calcula al vuelo el total del grupo y su adelanto del 30 %. Los valores numéricos están separados para no confundir los decimales.
- El cuestionario pregunta cuántas noches completas se han dormido en Huaraz. Sugiere con cautela las salidas de un día según noches y síntomas; no convierte automáticamente ese número en autorización para travesías de varios días.
- Las nuevas fotografías se usan en el día al que corresponden. No se añadieron imágenes genéricas para representar Cojup o Arhuaycocha cuando no se pudo confirmar una foto libre y exacta de esos lugares.

## Pendientes reales antes de vender salidas

1. Añadir el WhatsApp, la dirección de la oficina y los nombres reales de los guías cuando el dueño los facilite.
2. Confirmar que las etapas y campamentos publicados de Quilcayhuanca–Cojup y Huayhuash coincidan exactamente con la operación de Puna Abierta.
3. Confirmar autorizaciones y habilitación vigentes para cada ruta/circuito, especialmente los de Cordillera Blanca durante la restricción de temporada.

Etapa 4 queda corregida y revisada visualmente. La etapa 5 continúa siendo una evaluación independiente.
