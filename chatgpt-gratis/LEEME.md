# Hacer páginas web con ChatGPT gratis

## Método principal: ChatGPT trabajando en GitHub

Necesitas el complemento de GitHub conectado en ChatGPT (Complementos > GitHub). Abre un chat nuevo por cada página y pega esto, cambiando lo que va entre corchetes:

> Usa el complemento de GitHub. En el repositorio rc3dl/P.P.S, rama claude/project-thread-tsiwd5, lee completos chatgpt-gratis/CEREBRO.md y chatgpt-gratis/GITHUB.md y síguelos etapa por etapa. Investiga en la web antes de decidir. Trabaja solo en esa rama. ENCARGO: página para [NEGOCIO Y CIUDAD]. Entrevístame primero.

1. Contesta sus preguntas: te hará dos tandas cortas. Puedes responder "1a, 2c" o **tú decides**.
2. Mira las tres portadas que dibuja y elige una, o mezcla dos: "la b con los colores de la a". Si tardan, escribe **sigue**.
3. ChatGPT guarda la página en `paginas/`. Espera unos dos minutos.
4. Escribe **sigue**. ChatGPT lee la revisión, mira sus capturas, busca fallos y mejora lo más flojo. Repite **sigue** hasta que diga que ya no mejora.

Todo lo que investiga y decide queda en `paginas/NOMBRE/diario.md`. Si el chat se llena o se olvida de cosas, abre otro y pega:

> Usa el complemento de GitHub. Repositorio rc3dl/P.P.S, rama claude/project-thread-tsiwd5. Lee chatgpt-gratis/CEREBRO.md, chatgpt-gratis/GITHUB.md y paginas/[NOMBRE]/diario.md, y sigue donde quedó.

**Cuando la web ya está hecha**, ChatGPT pasa a ser su asistente. Abre un chat y pega esto; lo que quieras cambiar, dilo con tus palabras:

> Usa el complemento de GitHub. Repositorio rc3dl/P.P.S, rama claude/project-thread-tsiwd5. Lee completo chatgpt-gratis/ASISTENTE.md y síguelo. Eres el asistente de mi web [NOMBRE]. Quiero: [LO QUE QUIERES, O "¿cómo está mi web?"]

Si no te gusta cómo quedó, di **déjala como estaba**.

Si necesita medir una web o copiar una pieza con licencia libre, crea un pedido en `investigacion/` y GitHub le responde en unos minutos: escribe **sigue**. Lo copiado lleva su crédito en `CREDITOS.md`.

Basta con decir el negocio: él pregunta lo demás. Cuantos más datos reales y fotos des, menos genérica sale. Para usar fotos, súbelas a la carpeta de la página en GitHub y dile los nombres.

## Sin GitHub

1. Copia todo [KIT.md](KIT.md) en un chat nuevo y escribe tu encargo debajo.
2. Guarda el código que te dé como `index.html`.
3. Abre [revisor.html](revisor.html) en tu navegador, pega el código y copia a ChatGPT el mensaje de correcciones.

Si prefieres no pegar el kit cada vez, crea un proyecto en ChatGPT y pega [INSTRUCCIONES.txt](INSTRUCCIONES.txt) en sus instrucciones. Es una versión resumida.

## Límites

- El plan gratis recuerda poco en cada chat (unos 27.000 tokens, según guías de diciembre de 2026). Por eso el kit es corto y conviene un chat por página.
- La revisión encuentra fallos medibles: letra pequeña, contraste, enlaces rotos, partes que se salen. También avisa de señales de diseño genérico y de páginas que se parecen entre sí. No decide si el diseño es bonito; eso lo miras tú.
- Las páginas quedan guardadas hasta que digas **publícala**. La primera vez se conecta el alojamiento gratis: [PUBLICAR.md](PUBLICAR.md).
