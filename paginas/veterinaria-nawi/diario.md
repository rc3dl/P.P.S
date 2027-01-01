Etapa: 4 mejorar

## Encargo
- Página de prueba para Veterinaria Ñawi, negocio ficticio de barrio en La Soledad, Huaraz. No publicar.
- Reabro la etapa 4 por petición expresa del dueño. Mantengo la idea de patio y observación; el encargo nuevo es elevar el acabado de toda la página.
- Portada A y guía por especies de B. Ficha completa en `ficha.md`; textos y contacto en `textos.md`.

## Dirección
- Material: tapial encalado, tierra apisonada, manta tejida y papel grueso; nada de paneles flotantes.
- Luz: sol de mañana desde arriba a la izquierda; volumen y sombras de contacto en esa misma dirección.
- Respuesta: al tocar una pata, se levanta en el propio animal y el primer mensaje nombra especie y pata.
- Lenguaje: adobe, tierra, manta, cordillera y Archivo/Alegreya. Sin azul clínico, huellitas de adorno, corazones ni mascota caricaturesca.
- Referencias anotadas: Vet Wuau Wuau y Black Dog Panamá. Black Dog organiza servicios y acceso a contacto por sede; no copiar su tienda ni sus tarjetas. La comparación visual lado a lado queda pendiente si no se puede abrir una captura externa fiable.

## Ronda 1 · diagnóstico antes del cambio
- Defecto 1 · portada, primera pantalla de móvil y computadora: el SVG está dentro de una caja centrada, con márgenes marrones y una proporción distinta de la página. Parece una estampa pegada. Causa: `.escena` como columna de grid y SVG limitado al ancho de la columna. Se corrige integrando el patio de borde a borde y sacando los precios a un bloque propio. Prueba: el paisaje llega a los extremos, sin marco ni franja de fondo ajena.
- Defecto 2 · sección «Qué contarnos», pieza `mirada.jsx`: la nariz, patas y zonas de toque quedan fuera del encuadre en escritorio y móvil; además, el perro tiene cabeza y tronco ajenos al mestizo de portada. Causa: `preserveAspectRatio="xMidYMid slice"`, silueta alternativa y geometría recortada. Se reconstruye el perro con la misma anatomía, paleta y patio; se usa `meet`. Prueba: cuatro patas, cola, cabeza y hocico completos; proporción y rasgos reconocibles; selección directa sin saltos.
- Defecto 3 · método, servicios, datos y contacto: son bloques de texto sobre cuatro fondos lisos, sin continuidad ni material. Causa: secciones de dos columnas/listas con fondos sólidos y sin una imagen que acompañe la explicación. Se rediseñan con composiciones distintas, dibujos propios del patio y textura física. Prueba: al recorrer toda la página, cada pantalla tiene un motivo visual útil y no repite la misma cuadrícula.
- Defecto adicional · precio de vacunas: Actions detecta «Desde S/ 35» fuera de su caja a 360 px. Causa: precio en una columna estrecha y texto sin espacio de reflujo. Prueba: 360 y 390 px sin solapamiento ni desbordamiento.
- Capturas abiertas antes del cambio: `index-celular.png`, `index-computadora.png`, `index-celular-pieza-mirada-usada.png`, `index-computadora-pieza-mirada-usada.png`. La última revisión (#120) aún informa dos FALLOS y acabado SIMPLE 6/8; la pieza sí cambia al tocar, pero el cuerpo se corta y la métrica no reconoce una respuesta útil.
- Prueba de la pieza: tocar directamente una de cuatro patas; cambia la postura y aparece el nombre de la pata más un texto listo para copiar. Dos pasos como máximo: elegir especie y tocar la pata. No es un diagnóstico y no pide forzar la marcha.

## Rondas anteriores y hechos que se conservan
- La portada A se eligió sobre B/C por mostrar método, animal y precio en móvil. B aporta la guía por especie.
- La primera silueta se corrigió desde una proporción 1.41 frente a foto 1.72; la última medida disponible es 1.86 (8 % de diferencia), con cuerpo de 14 % del animal.
- La escena pertenece a Ñawi: patio de adobe encalado, manta a rayas, suelo apisonado, sol y Cordillera Blanca. El SVG es original.
- Se conservan consulta S/ 40, vacunas desde S/ 35, lunes a sábado 9:00–18:00, efectivo/Yape, perro/gato/cuy y servicios ya aprobados.
- Ñawi significa «ojo» en quechua. La frase familiar es «el animal no habla, hay que mirarlo». Se dejan las cirugías como derivación.
- El contacto conserva [NÚMERO DE WHATSAPP] y [DIRECCIÓN EXACTA]; no se inventan. No se prometen urgencias ni curación garantizada.
- Acciones anteriores: 06f10e9 sin fallos de página; 1b4da1d aprobada, 18/19 pedidos, 8/8 dibujo y peor nota 4/5. Esa nota anterior no valida este rediseño.

## Falta
- Primera ronda: rediseñar portada, pieza interactiva y recorrido inferior; corregir el precio en móvil.
