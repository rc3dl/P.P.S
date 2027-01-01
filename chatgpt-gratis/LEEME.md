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

Si necesita medir una web o copiar una pieza con licencia libre, crea un pedido en `investigacion/` y GitHub le responde en unos minutos: escribe **sigue**. Lo copiado lleva su crédito en `CREDITOS.md`.

Basta con decir el negocio: él pregunta lo demás. Cuantos más datos reales y fotos des, menos genérica sale. Si tienes fotos propias, dilo: te dará un enlace para subirlas. Si no, puede buscar fotos gratis con su crédito.

## Que te recuerde

ChatGPT guarda en la carpeta `memoria/` lo que le cuentas: datos de tus negocios, gustos, decisiones y planes. Se hace una sola vez:

1. En ChatGPT abre **Configuración > Personalización > Instrucciones personalizadas**.
2. Pega el texto de [ARRANQUE.txt](ARRANQUE.txt), con tu repositorio y tu rama.

Desde ahí, en cualquier chat nuevo:

- **"Ahora abrimos de 9 a 17"**: cambia el dato, guarda el viejo y te avisa si tu página quedó desactualizada.
- **"En julio cerramos dos días"**: lo guarda con fecha y te lo recuerda.
- **"¿Qué sabes de mi relojería?"**: te lo dice, con la fecha de cada dato.
- **"Olvida eso"**: lo borra. Las versiones anteriores siguen en el historial de GitHub.

Si no lo usa solo, empieza con "usa GitHub y mira mi memoria". **Si tu repositorio es público, cualquiera puede leer esa carpeta.** Para trabajar con datos de clientes usa un repositorio privado: es gratis.

## Sin GitHub

1. Copia todo [KIT.md](KIT.md) en un chat nuevo y escribe tu encargo debajo.
2. Guarda el código que te dé como `index.html`.
3. Abre [revisor.html](revisor.html) en tu navegador, pega el código y copia a ChatGPT el mensaje de correcciones.

Si prefieres no pegar el kit cada vez, crea un proyecto en ChatGPT y pega [INSTRUCCIONES.txt](INSTRUCCIONES.txt) en sus instrucciones. Es una versión resumida.

## Límites

- El plan gratis recuerda poco en cada chat (unos 27.000 tokens, según guías de diciembre de 2026). Por eso el kit es corto y conviene un chat por página.
- La revisión encuentra fallos medibles: letra pequeña, contraste, enlaces rotos, partes que se salen. También avisa de señales de diseño genérico y de páginas que se parecen entre sí. No decide si el diseño es bonito; eso lo miras tú.
- Las páginas quedan guardadas hasta que digas **publícala**. La primera vez se conecta el alojamiento gratis: [PUBLICAR.md](PUBLICAR.md).
