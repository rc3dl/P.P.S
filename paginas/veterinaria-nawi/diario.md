Etapa: 2 diseñar

## Encargo
- Crear la web de prueba de Veterinaria Ñawi, en La Soledad, Huaraz; no publicarla.
- Ficha completa: `ficha.md`. Diez titulares y CTA: `textos.md`.

## Investigación
- Vet Wuau Wuau (Huaraz), contacto práctico; evita duplicar teléfonos y formulario genérico: https://vetwuauwuau.com/contact-us/
- Black Dog Panamá, servicios y contacto directo visibles; evita su estructura multi-sede/tienda: https://www.blackdogpanama.com/en/veterinaria
- PAW Clinic, diferencia pequeños mamíferos y cuidados; no copiar catálogo quirúrgico: https://pawclinicvet.com/
- Vet4Pets, horario, contacto y ubicación visibles; evita posicionamiento de clínica quirúrgica: https://vet4pets.com.pa/en/
- Burke Bikes, otro oficio: pedir al cliente que describa qué nota en vez de nombrar la avería: https://burkebikepanama.com/pages/taller
- Hecho clínico: evaluación de cojera empieza por historial, marcha y examen físico; el video de casa ayuda si el síntoma no aparece en consulta. Fuentes: https://www.msdvetmanual.com/musculoskeletal-system/musculoskeletal-system-introduction/diagnosis-and-treatment-of-musculoskeletal-disorders-in-animals ; https://www.vet.cornell.edu/departments-centers-and-institutes/riney-canine-health-center/canine-health-information/what-to-expect-when-taking-your-limping-dog-to-the-veterinarian
- Cuyes: observar movimiento y conducta, sin sujetar de entrada: https://www.merckvetmanual.com/exotic-and-laboratory-animals/guinea-pigs/restraint-and-physical-examination-of-guinea-pigs
- Medición Actions: Wuau Wuau, Montserrat Alternates/Montserrat, h1 59 px, cabecera absolute, 0 animaciones; Black Dog, Inter, h1 48 px (30 móvil), cabecera sticky, 36 animaciones, tres columnas y video/details. Respuesta: `investigacion/veterinaria-nawi/resultado.md`.
- Referencias visuales solo de proporción/silueta, no para reutilizar: perro en marcha https://www.petmd.com/dog/symptoms/why-is-my-dog-limping ; gato de perfil https://koshka.top/3498-koshka-sboku.html ; Cordillera Blanca desde Huaraz https://commons.wikimedia.org/wiki/File:Cordillera_Blanca_from_Huaraz.jpg
- No tomamos sus fotos ni textos. El patio y la manta salen de lo que describió el dueño.

## Decisión
- Diferenciador: observar al animal caminar suelto diez minutos antes de tocarlo; el tiempo es el método propio de Ñawi, no una norma clínica ni una promesa diagnóstica.
- El CTA pregunta qué nota la persona; se invita a adjuntar video corto de lado grabado en casa. No se diagnostica por WhatsApp.
- Lo que haría cualquier IA queda descartado: clínica celeste, huellitas decorativas, perro sonriente de stock, título a la izquierda con dibujo a la derecha, tres tarjetas de ventajas, fila de números inventados y lista genérica de servicios.
- Tres rasgos irremplazables: patio de adobe con pisadas reales; manta a rayas y Nevado al fondo; diez minutos de marcha libre con la frase de la abuela.

## Rondas
- Tanda 1 y 2 contestadas. La ficha conserva los 15 pedidos.
- Dado creativo (commit usado: `81e9d782b8141de25ff8d91a66b81524667f20c0`):
  - A `81e9d`: objeto al centro/datos alrededor; letra ancha y pesada; color del material; trama repetida; alterna vacío y lleno.
  - B `2cfb7`: dibujo de lado a lado con texto arriba/abajo; geométrica grande; casi blanco/acento raro; volumen de tres tonos y una luz; una pantalla completa por sección.
  - C `bf1a1`: repetía portada A, baja a objeto pequeño en mucho espacio; letra condensada alta; color claro frío; primer plano cercano; desplazamiento que cuenta proceso.
- A · idea: la marcha como observación central en un patio de tierra, con consulta, horarios y precios alrededor. Primera pantalla: perro en perfil y huellas que muestran una secuencia real; datos prácticos orbitan el dibujo. Riesgo: parecer un informe clínico. Pruebas: cambio de nombre falla (método de diez minutos y patio de adobe); utilidad pasa (explica qué observar y cómo escribir); posible pasa (SVG propio). Mitigación: evitar lenguaje de diagnóstico.
- B · idea: una hoja vertical y útil para contar qué pasa con cada especie. Primera pantalla: titular y columna estrecha; perro, gato y cuy con qué conviene contar; dibujo de marcha recorre la anchura. Riesgo: parecer ficha escolar. Pruebas: cambio de nombre pasa al inicio (es genérica); se corrige incorporando el patio de tierra y los diez minutos; utilidad pasa; posible pasa con SVG por capas.
- C · idea: la duda «¿lo llevo hoy o espero?» con una escena mínima, casi como una pieza recortada sobre papel de manta. Primera pantalla: pequeña pata/perro en movimiento, titular condensado y datos prácticos con mucho espacio. Riesgo: la ilustración pequeña puede perderse en móvil. Pruebas: cambio de nombre se corrige con la manta a rayas y la frase de la abuela; utilidad pasa con vídeo lateral y precio; posible pasa con SVG simple.
- Textos antes del código: `textos.md`. Falta dibujar las tres portadas, revisarlas visualmente y esperar elección.

## Falta
- Crear `portada-a.html`, `portada-b.html`, `portada-c.html` (máximo 120 líneas cada una), ver el montaje de Actions y comprobar los dibujos.
- Mostrar tres portadas y esperar cuál elige o mezcla; después guardar la Decisión y borrar las tres portadas.
- Pendiente para construir: número de WhatsApp y dirección exacta.
