# Fotos e imágenes

Léelo cuando la dirección elegida use fotos, o cuando el propietario tenga imágenes propias. NOMBRE es siempre la carpeta de la página.

## 1. Decide qué debe probar cada imagen

Lista de máximo 6: lugar, qué debe ver la persona y qué duda le quita. Si solo adorna, fuera.

| Lo que muestra | De dónde sale |
|---|---|
| Sus productos, trabajos, local o equipo | **Solo fotos del propietario.** Ni stock ni IA: sería engañar |
| Materia prima, oficio, textura, ambiente | Stock gratis |
| Una idea artística: grabado, lámina botánica, mapa antiguo | Stock, añadiendo `engraving`, `botanical` o `vintage map` |
| Algo que no existe en foto: escena imaginada, collage, ilustración | Imagen creada por ti con IA |
| Cómo funciona algo | SVG hecho por ti |

Si faltan fotos propias, pide 3 concretas: "el pan cortado, junto a la ventana, sin flash". Mientras, deja `[FOTO: qué debe verse]`.

## 2. Consíguelas

Todo se pide en `investigacion/NOMBRE/pedido.json`; la respuesta llega a `resultado.md` en unos minutos.

**A. Banco automático.** `"fotos": ["sourdough bread | horizontal", "flour texture"]`. Máximo 3 búsquedas de 1 a 3 palabras en inglés: el objeto ("dough"), no la idea ("tradición"). Forma opcional: horizontal, vertical o cuadrada.

**B. Las fotos en HD que tú encuentras.** Las de tu búsqueda web son de sus autores: no se usan. Pero busca solo en `unsplash.com`, `pexels.com` y `pixabay.com` y serán gratis, también para negocios. Da al propietario 3 enlaces a la página de cada foto y di cuál prefieres; las baja con el botón del sitio y las sube (D). Descarta las de pago, como Unsplash+. Si le gusta una foto protegida, describe objeto, luz y encuadre, y busca una parecida. Una página de Wikimedia Commons se usa directa: su enlace sirve de ID.

**C. Imagen creada por ti.** Describe luz, lente, encuadre, material y un defecto real; pide sin texto, sin logos y sin gente reconocible. Mírala entera antes de aceptarla: manos, letras, sombras, objetos imposibles. Para llevarla a GitHub prueba **una vez**: con análisis de datos redúcela a 1600 px en WebP, pásala a base64 y guárdala con `create_blob`, `create_tree` (siempre con `base_tree` del último commit), `create_commit` y `update_ref` sin forzar, solo en la rama de trabajo, en `investigacion/NOMBRE/ia-portada.webp`. Si alguna herramienta no está, no insistas: el propietario la descarga y la sube (D).

**D. Subir.** Pon `"propias": ["ver"]`, guarda y da este enlace completo: `https://github.com/[TU USUARIO/TU REPOSITORIO]/upload/RAMA/investigacion/NOMBRE`. Avisa antes: el repositorio es público y una foto puede llevar dentro su ubicación. JPG, PNG o WebP, no HEIC. Al subirlas, la lámina se hace sola.

Cada orden crea una lámina numerada (`lamina-A.jpg`, `lamina-propias.jpg`). **Ábrela y mírala antes de elegir.** Si no puedes, pide que la peguen en el chat.

## 3. Elige con ojo de director de arte

Fuera: sonrisas a cámara, manos que se saludan, caras reconocibles, menores, marcas ajenas, objetos que no son de ese país u oficio, y la foto que usaría cualquier competidor.

Elige un **conjunto**: misma luz, misma temperatura, distancias variadas (amplia, media, detalle) y un color que viva en tu paleta. Mejor 2 que encajan que 6 que pelean. "Grande" sirve a todo el ancho; las de unos 1000 px, para media pantalla.

¿Vienen de sitios distintos? Únelas con **un** tratamiento y dos colores de la página (oscuro y claro): `duotono` (sobrio), `trama` (imprenta, cartel), `lineas` (grabado, oficio), `tramado` (música, digital). Nunca en comida que deba dar hambre ni en productos cuyo color importe.

## 4. Tráelas

`"usar": ["ID | portada | 16:9 | centro", "Mi local.jpg | local | 4:3 | arriba | duotono #1b2a4a #f4ead7"]`

Orden: ID o archivo, nombre nuevo, proporción (u `original`), parte que se conserva (centro, arriba, abajo, izquierda, derecha). Al final, si toca: tratamiento, enlace de Unsplash, Pexels o Pixabay, o `creada con IA`. Máximo 6. Borra las búsquedas ya hechas.

Quedan ligeras y sin datos ocultos en `paginas/NOMBRE/fotos/`, con su origen anotado. Copia el `<img>` de `resultado.md` y completa `sizes` y `alt`.

## 5. Úsalas bien

- Portada: `fetchpriority="high"`. Las de más abajo: `loading="lazy"`.
- Texto encima solo en la zona tranquila que indica `resultado.md`; si dudas, fuera.
- El crédito visible que dé `resultado.md` es obligatorio, en 15 px o más.
- No enlaces fotos de otras webs ni uses Google, Instagram o Pinterest.
