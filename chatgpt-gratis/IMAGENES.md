# Imágenes creadas por ti: criterio y subida

Léelo antes de crear una imagen y otra vez antes de enseñarla. Sin esto sale la foto correcta que usaría cualquier competidor. NOMBRE es la carpeta de la página.

## 1. Cuándo sí

Solo si falta algo que no existe en foto: una escena imaginada, un corte imposible, un collage, una ilustración con estilo propio. Nunca para mostrar sus productos, su local, su equipo o sus trabajos: sería engañar. Si una foto de stock lo resuelve, usa [FOTOS.md](FOTOS.md).

## 2. Escribe la ficha antes de crear

Seis líneas en `diario.md`. Si una te sale genérica, rehazla.

1. **Qué demuestra:** el hecho de este negocio que la imagen hace creíble. "Ambiente artesanal" no es un hecho; "cambia la pila en diez minutos delante de ti" sí.
2. **Protagonista:** una sola cosa, que ocupe al menos un tercio. Lo demás la sirve o se va.
3. **Instante:** qué acaba de pasar o está por pasar. Un objeto posado no cuenta nada.
4. **Hueco:** en qué lado va el titular. Pide esa zona lisa y sin objetos, de un 40 % del ancho.
5. **Luz y color:** de dónde viene la luz y dos colores de tu paleta.
6. **Huella:** un defecto verdadero del oficio: la uña manchada, el papel doblado, el cajón que no cierra.

**Lo primero que se te ocurre está prohibido.** Escribe la escena obvia, táchala y cambia dos cosas: punto de vista, distancia, hora, lugar o técnica.

Señales de imagen hecha con IA: lámpara naranja sobre madera oscura, fondo desenfocado con luces, todo limpio y brillante, herramientas colocadas como en un catálogo, simetría perfecta, humo o polvo dorado, 3D de plástico, degradado morado. Con dos o más, cambia la escena, no solo el color.

## 3. Júzgala como si fuera de otro

Ábrela y responde con lo que **ves**, nombrando el sitio exacto. "Se ve bien" no es una respuesta.

| Pregunta | Se rechaza si |
|---|---|
| ¿Qué se ve primero? | no es el protagonista, o dos cosas compiten |
| ¿Cabe el titular en el hueco? | taparía algo importante o no se leería |
| ¿Funciona de verdad? | engranajes que no encajan, asas sin unir, manos raras, letras falsas |
| ¿La luz es una sola? | sombras en direcciones distintas |
| ¿Es de este negocio? | con otro logo serviría a su competidor |
| ¿Se entiende en celular? | al recortarla en vertical se pierde el protagonista |
| ¿Convive con la página? | colores o estilo pelean con letras y dibujos |

Escribe siempre los **dos peores defectos**. Si alguna fila falla, rehazla cambiando eso, máximo dos veces. No pegues encima objetos dibujados con código: se notan. Si sigue fallando, usa stock o un dibujo y dilo.

## 4. Llévala a GitHub

Probado el 2027-01-01 en el plan gratis: copiando base64 puedes subir unos 11 KB. Con 20 KB te equivocas al copiar, también por partes. Por eso hay dos caminos; di al propietario cuál usas.

**A. Lo haces tú entero: portada con trazo de imprenta.** El tratamiento redibuja la imagen, así que una copia pequeña queda grande y nítida.

1. Con análisis de datos: 480 px de ancho, blanco y negro, WebP, bajando la calidad hasta **menos de 15.000 caracteres** de base64.
2. `create_blob` con `encoding: base64`. Compara su SHA con tu `git hash-object`. Si no coincide, repite una vez; si vuelve a fallar, ve al camino B.
3. En un solo `create_tree` con `base_tree` del último commit: la imagen en `investigacion/NOMBRE/ia-portada.webp` y el pedido en `investigacion/NOMBRE/pedido.json`. Después `create_commit` y `update_ref` sin forzar.

`{"usar": ["ia-portada.webp | portada | 16:9 | centro | tramado #1d2b2a #f1e6cf | creada con IA"]}`

Elige `tramado` (conserva más detalle; el mejor si la imagen ya parece un grabado), `trama` (puntos de imprenta) o `lineas` (solo con formas grandes: borra lo fino), con tu color oscuro y tu color claro. No sirve para comida ni si el color importa.

**B. A todo color y en HD: dos pasos del propietario.** Pídele que descargue la imagen del chat y la suba en `https://github.com/DUEÑO/REPO/upload/RAMA/investigacion/NOMBRE`, con esos datos ya puestos. Pon `"propias": ["ver"]` y sigue FOTOS.md, apartado 4, terminando la línea en `creada con IA`.

`resultado.md` lo escribe GitHub, nunca tú. Espera un par de minutos y léelo: no has terminado hasta ver la versión tratada. Abre la imagen final y mírala **dentro de la página**, no suelta: repite la tabla de la parte 3.
