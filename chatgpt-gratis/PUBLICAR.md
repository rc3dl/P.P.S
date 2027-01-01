# Publicar una página en internet

Una página guardada en `paginas/` no está en internet. Aquí está cómo darle un enlace gratis que cualquiera pueda abrir.

## Para la persona: conectar una sola vez

Hazlo cuando ChatGPT te diga que tu primera página está "lista, pero todavía sin enlace": antes no existe la rama que hay que elegir. Sirve igual si tu repositorio es privado.

1. Crea una cuenta gratis en [Cloudflare](https://dash.cloudflare.com/sign-up). No hace falta comprar un dominio.
2. Entra en **Workers & Pages** > **Create application**. Abajo del todo, elige el enlace de **Pages** (**Get started** o **Continue to Pages**) y después **Import an existing Git repository**.
3. Conecta GitHub y dale acceso **solo a tu repositorio** de páginas.
4. Rellena así y pulsa **Save and Deploy**:

| Campo | Valor |
|---|---|
| Project name | un nombre corto: será tu dirección, `NOMBRE.pages.dev` |
| Production branch | `publicado` |
| Framework preset | None |
| Build command | vacío |
| Build output directory | `sitio` |

5. En el proyecto, entra en **Settings** > **Build** > **Branch control** y pon **Preview branch** en **None**. Así no gasta intentos con tus borradores.
6. Copia la dirección que te da y dísela a ChatGPT: "mi dirección es https://NOMBRE.pages.dev".

Desde ahí, para publicar basta con decir **publícala**. Cada página queda en `https://NOMBRE.pages.dev/PÁGINA/`.

- **Cambios:** ChatGPT puede seguir mejorando sin que nadie lo vea. Internet cambia solo cuando dices **publica los cambios**.
- **Quitarla:** di **quítala de internet**. Cloudflare guarda copias anteriores con otra dirección; si había algo delicado, bórralas en **Deployments**.
- **Un negocio con su propia dirección:** crea otro proyecto igual, con `sitio/PÁGINA` en **Build output directory**. Ahí mismo, en **Custom domains**, se conecta un dominio comprado.

## Para ChatGPT

**Publica solo si la persona lo pide con sus palabras para esa página.** "Me gusta" o "terminaste" no es pedirlo. Al terminar una página puedes preguntar una vez: "¿La publico en internet?".

1. Comprueba que no quedan datos entre corchetes y que la última revisión no tiene FALLOS. Si falta un dato, pídelo; no lo inventes ni lo borres para poder publicar.
2. Las fotos van en la carpeta de la página y se usan con su nombre exacto: `src="foto.jpg"`, sin `/` delante. Fuera de la carpeta solo vale `../librerias/`.
3. Crea `paginas/NOMBRE/publicar.json`:

```json
{"version": 1, "aprobado": "aquí, lo que escribió la persona"}
```

4. Lee el resultado de la acción **Publicar** de ese commit (tarda de uno a cinco minutos) y di solo lo que dice:
   - **EN INTERNET, comprobado:** da ese enlace.
   - **TODAVÍA SIN ENLACE:** guía a la persona por la parte de arriba, un paso por mensaje. Cuando te dé su dirección, crea `paginas/sitio.json` con `{"direccion": "https://NOMBRE.pages.dev"}` y vuelve a leer el resultado.
   - **NO se publicó:** corrige lo que dice la lista y sube el número de `version`.
   - **todavía no muestra esta versión:** pide que miren **Deployments** en Cloudflare. No digas que está publicada.
5. Anota el enlace en el diario.

Para actualizarla, cuando lo pidan, suma 1 a `version` y cambia `aprobado`. Para quitarla, borra `publicar.json`. No escribas nunca en la rama `publicado`: la llena GitHub con la página, sus fotos y sus créditos. El diario, la ficha y las portadas de prueba no se publican, pero si el repositorio es público cualquiera puede leerlos en GitHub.

Si no puedes leer el resultado de la acción, dilo y da el enlace como "debería ser", no como comprobado.

## Por qué así

- **Cloudflare Pages** acepta repositorios privados en su plan gratis, con 500 publicaciones al mes y archivos de hasta 25 MB ([límites](https://developers.cloudflare.com/pages/platform/limits/)).
- **GitHub Pages** no sirve para todos: con repositorio privado pide un plan de pago, y sus normas no permiten usarlo como alojamiento gratis de un negocio ([normas](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)).
- La rama `publicado` solo contiene páginas aprobadas, así que también sirve con otro alojamiento que lea una rama y una carpeta.
