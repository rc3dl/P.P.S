Etapa: 4 mejorar

## Encargo
- Página de prueba de Veterinaria Ñawi, negocio ficticio en La Soledad, Huaraz. No publicar.
- Portada elegida: A, con la guía de qué contar por especie de B. P16–P19 añadidos a la ficha.
- Ficha completa en `ficha.md`; diez titulares en `textos.md`.

## Investigación
- Vet Wuau Wuau (Huaraz): contacto y horarios prácticos; evita duplicar teléfonos y formulario genérico: https://vetwuauwuau.com/contact-us/
- Black Dog Panamá: servicios y contacto directo; evita su estructura de varias sedes y tienda: https://www.blackdogpanama.com/en/veterinaria
- PAW Clinic: diferencia pequeños mamíferos; no copiar catálogo quirúrgico: https://pawclinicvet.com/
- Vet4Pets: horario, contacto y ubicación visibles; evita su posicionamiento de clínica quirúrgica: https://vet4pets.com.pa/en/
- Burke Bikes: pide describir qué se nota en vez de nombrar la avería: https://burkebikepanama.com/pages/taller
- Hecho clínico: evaluación de cojera comienza por historial, marcha y examen físico; el video de casa ayuda si el síntoma no aparece en consulta. Fuentes: https://www.msdvetmanual.com/musculoskeletal-system/musculoskeletal-system-introduction/diagnosis-and-treatment-of-musculoskeletal-disorders-in-animals ; https://www.vet.cornell.edu/departments-centers-and-institutes/riney-canine-health-center/canine-health-information/what-to-expect-when-taking-your-limping-dog-to-the-veterinarian
- Cuyes: observar movimiento y conducta antes de sujetar: https://www.merckvetmanual.com/exotic-and-laboratory-animals/guinea-pigs/restraint-and-physical-examination-of-guinea-pigs
- Medición Actions: Wuau Wuau, Montserrat Alternates/Montserrat, h1 59 px, cabecera absolute, 0 animaciones; Black Dog, Inter, h1 48 px (30 móvil), cabecera sticky, 36 animaciones, tres columnas y video. Resultado: `investigacion/veterinaria-nawi/resultado.md`.
- Referencias visuales solo para proporción/silueta, no reutilizadas: https://www.petmd.com/dog/symptoms/why-is-my-dog-limping ; https://koshka.top/3498-koshka-sboku.html ; https://commons.wikimedia.org/wiki/File:Cordillera_Blanca_from_Huaraz.jpg

## Decisión
- La página nace del patio de Ñawi y su método de observación; no de una estética genérica de clínica.
- Dirección elegida: A, con la guía práctica de la B para perro, gato y cuy. La composición del precio queda fuera de la ilustración: dos cifras grandes en un bloque aparte.
- CTA: contar qué nota la persona y adjuntar video corto de lado grabado en casa. No diagnosticar por WhatsApp.
- Diferenciador: el animal camina suelto diez minutos antes de tocarlo. Ese tiempo es método propio, no una norma clínica ni promesa diagnóstica.
- Prohibido: azul clínico, huellitas decorativas, perro sonriente de caricatura, corazones, cirugía o promesas de urgencia/curación.
- Tres marcas propias: adobe encalado y suelo marcado; manta a rayas; nevado de Huaraz y frase de la abuela.
- Web obvia descartada: clínica celeste con huellas decorativas, perro sonriente, título a la izquierda + foto a la derecha, tres ventajas, testimonios y números inflados.

## Rondas
- Tanda 1 y 2 completas; ficha guarda 15 pedidos.
- Dado del commit `81e9d782b8141de25ff8d91a66b81524667f20c0`:
  - A `81e9d`: objeto centrado/datos alrededor; letra ancha y pesada; color del material; textura repetida; alterna vacío y lleno.
  - B `782b8`: dibujo de lado a lado, texto arriba/abajo; geométrica grande; oscuro con color; volumen de tres tonos y una luz; impreso denso y útil.
  - C `141de`: texto gigante y dibujo en sección 2; letra redonda y blanda; color intenso; piezas separadas; desplazamiento de proceso. Cambié solo la composición de portada por «objeto pequeño en mucho espacio»: sin ello el perro caminando quedaba fuera de la primera pantalla, contradiciendo P12.
- A · patio amplio con perro en el centro y datos alrededor. Riesgo: parecer ficha clínica; se limita a explicar observación y contacto. Utilidad: muestra método, precio y horario. Posible: SVG propio.
- B · escena panorámica horizontal con perro, gato y cuy; debajo, qué contar de cada especie. Riesgo: densidad; reducido a tres indicaciones cortas. Utilidad: prepara un mensaje concreto. Posible: SVG en tres tonos, sin fotos.
- C · figura pequeña de papel recortado sobre terracota, pregunta «¿lo llevo hoy o espero?» y datos en espacio vacío. Riesgo: dibujo puede perderse en móvil. Utilidad: lleva a enviar video y explica el método. Posible: SVG por capas.
- Archivos creados: tres HTML autónomos, con Archivo Black, Krona One y Varela Round incrustadas (OFL); no usan CDN. Ilustraciones SVG originales, movimiento leve y respeto a `prefers-reduced-motion`.
- Pruebas conceptuales: A no sirve igual a un competidor por el método y el patio; B fue demasiado genérica al inicio y se ató a las especies y al patio; C se ató a la frase de la abuela y la manta. Las tres ayudan a describir y contactar; sus riesgos visuales quedan pendientes de la lámina.

- Primera ronda de cuadrúpedo: Actions encontró proporción 1.41 frente a 1.72 (18 %), fallo de prueba 2. La captura también mostraba oreja y hocico demasiado puntiagudos y pequeñas marcas con forma de huella, contrarias a P14. Segunda ronda: ampliación horizontal 1.56:1.28, cabeza menos puntiaguda, oreja más baja y marcas de arrastre elípticas sin dedos. Medición automática: 1,81 frente a foto 1,72 (5 %); cuerpo 12 %. Se retiró el trazo de suelo demasiado fino en celular.

- La página elegida está construida desde A con la guía de B. Consulta y vacunas aparecen en un bloque tipográfico independiente; el horario también queda fuera de la ilustración. El botón copia un texto preparado, sin inventar el número de WhatsApp.

## Cierre de mejora
- Capturas de móvil y escritorio abiertas en run 93; lógica (0–1,8 s) y cuadrícula A1–D3 revisadas. Lámina independiente abierta en run 94.
- FALLOS de interfaz: cita con contraste 4,0:1, marca con área táctil 32 px y CLS 0,28. Corregidos con color papel, marca de 44 px, fuente opcional, dimensiones/aspecto reservados del SVG y botón presente desde el inicio. Revisiones 93/94: sin fallos en Ñawi.
- Dibujo: detecté pies crema puntiagudos, hocico/cuello equinos y escala desigual 1,56 × 1,28. Redondeé y oscurecí patas, acorté hocico/cuello, definí oreja caída y adapté solo coordenadas horizontales con escala SVG uniforme 1,28.
- Cuadrícula: A1 cola unida; B1 lomo y cordillera; C1 oreja; D1 hocico; A2 grupa; B2 muslo y rodilla; C2 hombro y cuello; D2 nariz junto a manta; A3 pie trasero; B3 apoyo y sombra; C3 patas delanteras; D3 manta y suelo. Sin líneas sueltas visibles.
- Medición final: foto 1,72, dibujo 1,87 (8 %); cuerpo 14 %. La animación muestra la marcha y el menor apoyo delantero; la página y el dibujo independiente comparten la anatomía corregida.
- AVISO de precio anterior: falso positivo de una ejecución vieja; las capturas finales muestran consulta S/ 40 y vacunas desde S/ 35. No queda aviso de Ñawi sin resolver.
- Veredicto etapa 4 guardado: P1–P19, D1–D8 y cinco notas con pruebas visuales. P2 queda como dato por [NÚMERO DE WHATSAPP].

## Falta
- Etapa 5: leer chatgpt-gratis/etapas/5-juzgar.md y completar el juicio; este encargo abrió la conversación, así que cuenta como chat nuevo.
- La página sigue sin publicar. Datos aún pendientes: [NÚMERO DE WHATSAPP] y [DIRECCIÓN EXACTA].
