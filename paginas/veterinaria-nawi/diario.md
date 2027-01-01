Etapa: terminada

## Encargo
- Página de prueba para Veterinaria Ñawi, negocio ficticio de barrio en La Soledad, Huaraz. No publicar.
- Portada A elegida, con la guía por especies de B. Ficha completa en `ficha.md`; textos y contacto en `textos.md`.

## Investigación
- Referencias de negocio: Vet Wuau Wuau (Huaraz), Black Dog Panamá, PAW Clinic y Vet4Pets; se tomaron horario, contacto y atención a pequeños mamíferos, no sus plantillas.
- Cojera: examen de historial, marcha y examen físico; video de casa ayuda si el síntoma no aparece en consulta. MSD Vet Manual y Cornell Canine Health.
- Cuyes: observar movimiento y conducta antes de sujetar. Merck Veterinary Manual.
- Referencias visuales solo para proporción y silueta; no se reutilizaron fotos. La escena final y el animal son SVG originales.

## Decisión
- La página nace del patio y del método de Ñawi: dejar caminar al animal suelto diez minutos antes de tocarlo. No es promesa diagnóstica.
- Identidad propia: adobe encalado, suelo apisonado, manta a rayas, sol y Cordillera Blanca; Ñawi significa «ojo» en quechua y se conserva la frase de la abuela.
- Portada A con el perro como figura central; el precio vive en un bloque aparte. La sección de B adapta qué contar para perro, gato y cuy.
- CTA: copiar un mensaje y adjuntar video corto de lado grabado en casa; no se inventa número ni dirección. Cirugías derivadas.
- Descartados: azul clínico, huellitas decorativas, perro sonriente de caricatura, corazones, promesas de urgencia o curación.

## Rondas
- A/B/C se compararon con el dado; se eligió A por mostrar método, animal y precios en la primera pantalla. B aporta la guía por especie; C no daba suficiente presencia al perro en móvil.
- La primera silueta canina tenía proporción 1.41 frente a foto 1.72 (18 %) y rasgos puntiagudos que la acercaban a un ternero. Se corrigieron patas, oreja, hocico, cuello y escala horizontal.
- Revisión final de dibujo: foto 1.72, dibujo 1.86 (8 %); cuerpo 14 %. Cuadrícula, vista pequeña y secuencia abierta.
- Se añadió la pregunta literal «Cojea, ¿lo llevo hoy o espero?» y se identificó en texto la pata delantera cercana que apoya menos.
- Se restauró la identidad de la portada elegida: tierra #916746 y títulos Archivo 900 incrustados. La fuente externa anterior había producido CLS 0,27; se retiró el intercambio tardío.
- Contraste de texto sobre tierra pasó de 4,4:1 a 4,88:1 con #FFFDF8.
- La cojera primero se filtraba al gato y al cuy; quedó limitada al perro. Otra prueba encontró un instante con una sola pata apoyada al cambiar perro–cuy–perro; se prolongó el apoyo de las patas sanas del perro.
- Contacto: el número se deja como [NÚMERO DE WHATSAPP]; no se fabrica un enlace. La zona se limita a La Soledad, Huaraz, hasta recibir la dirección exacta.
- Actions Revisar páginas, commit 06f10e9: móvil y escritorio sin fallos; lógica de marcha y cuadrícula revisadas. Calcular nota, commit 1b4da1d: APROBADA, 18/19 pedidos, 8/8 dibujo, peor nota 4/5; P2 queda como dato del dueño.

## Lo que hice mal
- Cambié el color y la letra de la portada aprobada al integrar la página; faltó comparar el HTML final contra `portada-elegida.html`.
- Confié en la carga tardía de fuentes y en el color marfil inicial sin medir CLS y contraste en la página real.
- Reutilicé el índice de la pata afectada para todas las especies y no probé suficientes transiciones entre perro, gato y cuy.
- Di por suficiente la proporción del perro antes de juzgar oreja, hocico y silueta a tamaño pequeño.

## Falta
- El dueño debe facilitar [NÚMERO DE WHATSAPP] y [DIRECCIÓN EXACTA]. Tarifas de desparasitación y curaciones solo si quiere mostrarlas.
- La web queda sin publicar: es una prueba con un negocio inventado.
