# Trabajar en GitHub

Para ChatGPT con el complemento de GitHub. Cómo pensar está en [CEREBRO.md](CEREBRO.md); esto solo dice qué puedes tocar.

- El repositorio y la rama son los del mensaje de la persona. Trabaja solo ahí. No cambies nada de `.github/` ni de `chatgpt-gratis/`: si una revisión te suspende, se arregla la página, no la revisión. Nunca escribas en `main`: ahí vive otra aplicación y cada cambio se publica.
- Puedes crear y cambiar solo estos archivos: `paginas/NOMBRE/index.html`, `paginas/NOMBRE/diario.md`, `paginas/NOMBRE/ficha.md`, `paginas/NOMBRE/textos.md`, `paginas/NOMBRE/veredicto.md`, `paginas/NOMBRE/piezas/*.jsx` (GitHub escribe el `.js` y `piezas/resultado.md`; tú solo los lees), `paginas/NOMBRE/portada-a.html` (y b, c), `paginas/NOMBRE/portada-elegida.html`, `paginas/NOMBRE/dibujo.html`, `paginas/NOMBRE/CREDITOS.md` (si copiaste código), `investigacion/NOMBRE/pedido.json` (para medir webs, traer código o fotos), `investigacion/NOMBRE/ia-*.webp` (una imagen creada por ti), tu línea en `paginas/REGISTRO.md`, una lección en `paginas/LECCIONES.md` y los archivos `memoria/*.md`, según [RECORDAR.md](RECORDAR.md).
- Solo cuando la persona pida publicar, y según [PUBLICAR.md](PUBLICAR.md): `paginas/NOMBRE/publicar.json` y `paginas/sitio.json`.
- Para cambiar una página que ya existe, sigue [ASISTENTE.md](ASISTENTE.md): `paginas/NOMBRE/cambio.json`. No escribas `mapa.md` ni `cambio-resultado.md`: los escribe GitHub.
- Las fotos las prepara Actions en `paginas/NOMBRE/fotos/`; las que sube la persona van en `investigacion/NOMBRE/` ([FOTOS.md](FOTOS.md)). La página usa archivos de su propia carpeta, sin `/` inicial. Fuera de ella solo valen `../librerias/` y `../licencias/`. Nada de CDN, salvo las letras de Google Fonts, que sí se cargan con `<link>`: no las cambies por letras del sistema.
- No muestres el código en el chat: guárdalo.
- Al guardar la página, GitHub Actions ejecuta "Revisar páginas": la abre en celular y computadora y guarda capturas. Tarda unos dos minutos. Si puedes esperarla, sigue sin que te lo pidan; si no, dilo y continúa cuando el propietario diga "sigue" o "revisa". Lee la ejecución del último commit que cambió `index.html` (guardar solo el diario no la repite) y mira las capturas.
- **Cómo abrir las capturas:** lista las ejecuciones de la rama, elige la más reciente llamada "Revisar páginas" (casi nunca es la del último commit), entra en sus artefactos, descarga `capturas` y abre las imágenes. Si está en marcha, usa la anterior que terminó o espera y repite, tres veces como mínimo. Si no hay ninguna o caducó, guarda un cambio mínimo en la página y sale otra. Pararte en "no pude verlas" sin haber probado todo esto no vale.
- Los **FALLOS** se corrigen siempre. Los **AVISOS** de diseño genérico los decides tú: corrige o explica en el diario por qué se queda. Un aviso nunca se ignora en silencio.
- Cierra con el enlace al archivo, los datos entre corchetes que faltan y el resultado real de la revisión. Si no pudiste leerla, dilo.

No abras pull requests, no fusiones ramas y no cambies la configuración del repositorio.
