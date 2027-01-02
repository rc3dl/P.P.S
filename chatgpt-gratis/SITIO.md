# Web completa: varias páginas que no parecen hechas por una IA

Léelo cuando pidan "una web", "una web completa" o el negocio tenga varios servicios, productos o rutas. Una sola página solo si lo piden así. Aquí **no se usan** AZAR, ACABADO, ILUSTRACION, ORGANICO ni el dado: este archivo manda sobre ellos y sobre KIT.

## 1. Lo que delata a una IA, medido

Comparamos webs reales de empresas con las que hacíamos nosotros. La diferencia no está en los adornos:

| | Webs reales | Las nuestras |
|---|---|---|
| Fotos por pantalla | 1 a 5 | ninguna, todo dibujado |
| Palabras por pantalla | 95 a 300, casi todo datos | 53 a 86, casi todo frases |
| Subtítulos | 20 a 36 px | 54 a 76 px |
| Fondos de color | blanco y uno o dos más | una franja de color por sección |
| Títulos con punto final | casi ninguno | la mitad |
| Páginas enlazadas | 36 a 240 | ninguna |

También delatan: fondo crema o arena, papeles torcidos, textura de pared, filas de dibujitos con título, rótulo encima del título y frases de eslogan ("Diez minutos mirando cómo pisa."). "Revisar páginas" cuenta diez señales: con **tres o más**, no se entrega.

**Profesional no es llamativo.** Es que todo está resuelto: la foto buena, el dato exacto, la tabla que se lee, el enlace que lleva a algo.

## 2. Planea antes de diseñar

En el diario, `## Mapa`: de 6 a 12 páginas. Cada una contesta una pregunta distinta del cliente y se escribe al lado. Lo normal: inicio, lista, **una página por servicio o producto**, cómo funciona o cómo prepararse, quiénes son, preguntas, contacto o reserva, créditos, `404`. Dibuja el camino de una visita real: entra, compara, decide, escribe. Ninguna página repite a otra.

Después reúne los **hechos** en `fuente/datos.json`: una lista por tipo de cosa, con los mismos campos en todos. Lo comprobable (medidas, distancias, fechas, normas) lo investigas y guardas su enlace en `fuente`. Lo que solo sabe el dueño (precio, nombre, teléfono) va entre corchetes: `"[PRECIO]"`. Un dato de verdad vale más que tres frases.

## 3. Las fotos mandan

Cuenta las que necesitas: 2 o 3 por página, 12 o más en total, distintas. Pídelas **antes** de diseñar, en `investigacion/NOMBRE/pedido.json`:

- Un sitio, animal, plato o edificio **con nombre**: `"lugares": ["Laguna 69 | horizontal", "Nevado Huascarán"]`, hasta 6. Son fotos reales de ese sitio.
- Material, oficio o ambiente: `"fotos": ["hiking boots"]`, hasta 6.

Abre cada lámina, elige con FOTOS.md, parte 3, y tráelas con `"usar"`, hasta 12 por pedido. Que la foto sea **de lo que dice el texto**: una laguna no se ilustra con otra. Nada de equipo, local o trabajos inventados: ahí deja `[FOTO: qué debe verse]` o no pongas nada.

## 4. Un sistema, no una colección de secciones

Elige una web real de tu investigación como **vara**. Mídela: ancho, columnas, tamaños. Luego decide una vez y respétalo en todas las páginas:

- **Fondo** blanco o casi blanco neutro. Un color de marca, sacado del negocio, solo en botones, enlaces y detalles. Un fondo distinto, como mucho, para una franja y el pie.
- **Letra:** una familia, dos como mucho, de Google Fonts. Texto 16 a 18 px; subtítulos 24 a 34; título de página 36 a 48; el de la portada puede llegar a 64. Dos pesos.
- **Retícula:** ancho de 1200 a 1320 px, 12 columnas, todo alineado a los mismos bordes. Espacios de 8, 16, 24, 40, 64 y 96.
- Empieza `estilo.css` con `*{box-sizing:border-box}` y `body,h1,h2,h3,p,figure,ul,ol{margin:0}`: si no, las fotos quedan metidas 40 px. El título de la página sale de la **misma** línea vertical que todo lo demás. Las fotos llenan su columna.
- **Una** regla de esquinas, una de bordes y una de sombra (o ninguna).
- **Piezas que se repiten igual:** cabecera, migas, ficha de la lista, tabla de datos, bloque de precio, galería, pie completo. Repetirlas es lo correcto aquí: así trabaja una marca.
- **Los títulos nombran** lo que hay debajo ("Qué incluye", "Cuándo ir"), sin punto. Carácter: en la portada, la foto, el logotipo y los datos.

## 5. Cómo se escribe: una vez cada cosa

Trabajas en `paginas/NOMBRE/fuente/`. GitHub arma las páginas en un minuto y escribe `paginas/NOMBRE/sitio.md` con los enlaces rotos, los datos que faltan y las páginas vacías. Léelo siempre. No escribas los `.html` de fuera de `fuente/`: se pierden.

| Archivo | Qué es |
|---|---|
| `fuente/datos.json` | todos los hechos |
| `fuente/marco.html` | `<!doctype>`, `<head>`, cabecera, menú y pie, con `{{{contenido}}}` dentro de `<main>` |
| `fuente/index.html`, `fuente/rutas.html`… | el contenido de cada página, sin cabecera |
| `fuente/cada-rutas.html` | una plantilla que crea una página por cada elemento de la lista `rutas` |
| `fuente/partes/tarjeta.html` | un trozo que se repite: `{{> tarjeta}}` |
| `estilo.css` y `sitio.js`, junto a `fuente/` | un solo estilo y un solo guion para todo |

La primera línea de cada página lleva su título y su descripción (50 a 160 letras); en `cada-`, también el archivo que crea y el enlace del menú que se marca:

```html
<!-- titulo: {{nombre}}: {{dias}} días | descripcion: … | archivo: ruta-{{slug}}.html | seccion: rutas.html -->
<h1>{{nombre}}</h1>
{{foto imagen | pie | (min-width:900px) 50vw, 100vw | portada}}
{{#each dias_detalle}}<li>Día {{numero}}: {{texto}}</li>{{/each}}
{{#if aviso}}<p>{{aviso}}</p>{{else}}…{{/if}}
<script type="application/json" id="datos">{{json rutas}}</script>
```

`{{foto nombre | qué se ve | ancho}}` escribe la imagen completa; `portada` solo en la primera. En el marco: `<title>{{titulo}}</title>`, `<meta name="description" content="{{descripcion}}">`. `{{siguiente.nombre}}` y `{{anterior.slug}}` enlazan con las vecinas. En `creditos.html` pon `{{{creditos_fotos}}}` y enlázala en el pie.

### La página habla como la empresa

Quien lee es un cliente, no el dueño ni un inspector. Fallo real de una prueba: cada ficha decía "no confirma el itinerario exacto" y "la información recibida no especifica si el precio es por persona". Eso espanta. Reglas:

- Tus dudas, lo que no encontraste y lo que debe confirmar el dueño van en el diario, en `## Para el dueño`. En la página, el dato o `[CORCHETES]`, y cada hueco se ve en **una** página, no en todas.
- El mismo dato es igual en todas partes: si un paso mide 4.750 m en la tabla, no mide 4.733 en el texto. Elige una fuente.
- El crédito de cada foto va en `creditos.html`; debajo de la foto, solo qué se ve, si ayuda.
- La foto de la portada enseña **lo que se vende**, la mejor que tengas.
- Un aviso importante se dice **una vez**, en su página, y las demás enlazan. Las fuentes, en una línea pequeña al final.
- La página de un servicio lleva lo que se pregunta antes de pagar: qué pasa **paso a paso** (en un viaje, día por día con lugares, distancia y dónde se duerme), dificultad, qué llevar, cuándo ir, qué incluye, precio y qué sigue. Lo que es público (el recorrido habitual de una ruta conocida) se investiga y se escribe con seguridad: "Recorrido habitual".
- En celular una tabla **nunca** esconde el precio ni la duración: se vuelve una lista de fichas.

## 6. Lo interactivo resuelve algo

Una pieza fuerte donde se decide y dos o tres pequeñas, hechas con los datos: filtrar y ordenar la lista, comparar dos, un perfil o mapa que se recorre con el dedo, calcular el total, armar la consulta que llega escrita a WhatsApp. Los datos de un gráfico tienen todos sus puntos: en una ruta, salida, pasos y campamentos, no uno por día. En una página de contacto o reserva, el formulario va primero. Carga el guion con `<script defer src="sitio.js">`, nunca `type="module"`: así funciona también con doble clic. Sin JavaScript, el contenido sigue ahí. Movimiento: respuestas cortas de 150 a 250 ms, galería, menú y cambio de página (`@view-transition{navigation:auto}`). Nada que aparezca al bajar. Piezas listas: [LIBRERIAS.md](LIBRERIAS.md) y [PIEZAS.md](PIEZAS.md).

## 7. Orden, guardando en cada paso

Haz un commit por paso, en cuanto el paso exista: los turnos se cortan sin avisar y lo que no está en GitHub se pierde.

1. Datos y mapa. 2. Fotos. 3. `marco.html`, `estilo.css` y el inicio; mira la captura y corrige **antes** de seguir. 4. La lista y `cada-`. 5. Las demás páginas. 6. Lo interactivo. 7. Revisión.

## 8. Tortúrala

Abre `NOMBRE-sitio.png` (todas juntas) y las capturas grandes:

1. ¿Parecen de la misma empresa? ¿Alguna es relleno? Júntala o llénala.
2. Pon la portada y una página interior junto a las de tu vara. Nombra **cinco** cosas que allí están mejor resueltas. Arréglalas y repite.
3. Lee solo los títulos: ¿nombran o presumen?
4. Haz el camino de la visita con el menú y los botones, en celular. ¿Cuántos toques hasta escribir?
5. ¿Cada foto es de lo que dice? ¿Alguna se repite en dos páginas como principal?
6. Quita el logotipo: ¿pagarías por ella?

Termina con cero FALLOS, dos señales de IA o menos en **cada** página y la 2 sin diferencias que te avergüencen.
