# Fotos e imágenes

Léelo cuando la dirección elegida use fotos, o cuando el propietario tenga fotos propias.

## 1. Decide qué debe probar cada imagen

Haz una lista de máximo 6: lugar en la página, qué debe ver la persona y qué duda le quita. Si una imagen solo adorna, fuera.

| Lo que muestra | De dónde sale |
|---|---|
| Sus productos, trabajos, local o equipo | **Solo fotos del propietario.** Nunca de stock: sería engañar al cliente |
| Materia prima, oficio, textura, ambiente, paisaje | Stock gratis |
| Una idea artística: grabado, lámina botánica, mapa antiguo | Stock gratis, añadiendo `engraving`, `botanical` o `vintage map` a la búsqueda |
| Cómo funciona algo | Dibujo SVG hecho por ti |

Pregunta siempre: "¿Tienes fotos de tus productos, tu local o tu trabajo?". Si faltan, pide 3 concretas: "el pan cortado, junto a la ventana, sin flash". Mientras, deja `[FOTO: qué debe verse]`.

## 2. Consíguelas

Todo se pide en `investigacion/NOMBRE/pedido.json`, donde NOMBRE es la misma carpeta de la página. La respuesta llega a `resultado.md` en uno a tres minutos.

**Stock:** `"fotos": ["sourdough bread | horizontal", "flour texture"]`. Máximo 3 búsquedas, 1 a 3 palabras en inglés: nombra el objeto, no la idea ("dough", no "tradición"). La forma es opcional: horizontal, vertical o cuadrada.

**Del propietario:** pon `"propias": ["ver"]`, guarda, y dale este enlace con la rama y el nombre puestos: `https://github.com/rc3dl/P.P.S/upload/RAMA/investigacion/NOMBRE`. Avísale antes: el repositorio es público, cualquiera puede ver lo que suba, incluida la ubicación que algunas fotos llevan dentro. Las fotos deben ser JPG, PNG o WebP. Al subirlas, la lámina se hace sola.

Cada orden crea una lámina numerada, `lamina-A.jpg` o `lamina-propias.jpg`. **Ábrela y mírala antes de elegir**; el título de una foto no dice si es buena. Si no puedes abrirla, pide al propietario que la pegue en el chat.

## 3. Elige con ojo de director de arte

Descarta: sonrisas a cámara, manos dándose la mano, caras reconocibles, menores, marcas o letreros ajenos, objetos que no existen en ese país o negocio, y lo que usaría cualquier competidor.

Las que dicen "grande" sirven para portada a todo el ancho. Las que bajan a unos 1000 px, para media pantalla en computadora o menos.

De lo que queda, elige un **conjunto**, no fotos sueltas: misma luz, misma temperatura, distancias variadas (una amplia, una media, un detalle). Los colores medidos en `resultado.md` ayudan: que al menos uno viva con tu paleta. Mejor 2 fotos que encajan que 6 que pelean. Muestra al propietario las elegidas y por qué.

## 4. Tráelas a la página

`"usar": ["ID | portada | 16:9 | centro", "Mi local.jpg | local | 4:3 | arriba"]`

Son: ID de la lámina o nombre exacto del archivo, nombre nuevo, proporción (o `original`) y qué parte conservar: centro, arriba, abajo, izquierda o derecha. Máximo 6. Quita del pedido las búsquedas ya hechas.

Quedan recortadas, ligeras y sin datos ocultos en `paginas/NOMBRE/fotos/`, con su crédito anotado. `resultado.md` te da el código `<img>` listo. Completa `sizes` con el ancho real y `alt` con lo que se ve.

## 5. Úsalas bien

- La foto de portada carga primero: añade `fetchpriority="high"`. Las que están más abajo llevan `loading="lazy"`.
- Texto encima solo en la zona tranquila que indica `resultado.md`, y comprueba que se lee en celular. Si dudas, ponlo fuera.
- Un solo tratamiento para todas: mismo borde, misma proporción por grupo. Sin filtros que tapen una mala elección.
- Si `resultado.md` da un crédito visible, es obligatorio: cópialo junto a la foto o en el pie, con letra de 15 px o más.
- No enlaces fotos de otras webs ni uses imágenes de Google, Instagram o Pinterest.
