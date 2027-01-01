# Hacer páginas web con ChatGPT gratis

**¿Primera vez?** Abre [GUIA.html](GUIA.html) en tu navegador con doble clic. Explica todo paso a paso, desde la instalación hasta publicar, y te da los mensajes listos para copiar. Lo de abajo es el resumen.

## Método principal: ChatGPT trabajando en GitHub

Necesitas el complemento de GitHub conectado en ChatGPT (Complementos > GitHub). Hay **un solo mensaje**, siempre el mismo. Guárdalo con tu negocio ya puesto:

> Usa el complemento de GitHub. Repositorio rc3dl/P.P.S, rama claude/project-thread-tsiwd5. Lee chatgpt-gratis/CEREBRO.md y haz la etapa que toca. Trabaja solo en esa rama. ENCARGO: página para [NEGOCIO Y CIUDAD].

Pégalo en un chat nuevo y activa **Pensar**, el botón del cuadro donde escribes: sin él contesta en segundos y critica peor. Cuando ChatGPT termine una etapa te lo dirá: abre otro chat y pega lo mismo. Él lee su diario y sabe por dónde iba.

| Chat | Qué hace ChatGPT | Qué haces tú |
|---|---|---|
| 1. Conocer | te entrevista e investiga tu oficio | contestas: "1a, 2c", o **tú decides** |
| 2. Diseñar | dibuja tres portadas | eliges una o mezclas: "la b con los colores de la a" |
| 3. Construir | escribe los textos y la página | nada |
| 4. Mejorar | mira sus capturas, busca fallos y los arregla | escribes **sigue** cuando lo pida |
| 5. Juzgar | la mira como si no fuera suya y aprende | dices qué te gusta, qué no, y si la publica |

Si se detiene o GitHub tarda, escribe **sigue**. Si prefieres no cambiar de chat, también vale **sigue**, pero en un chat largo olvida cosas; para la etapa 5 abre siempre uno nuevo. Todo queda en `paginas/NOMBRE/diario.md`.

La nota no se la pone ChatGPT: la calcula GitHub en "Calcular nota" comparando la página con cada cosa que pediste. Si pone **NO APROBADA**, aún no está terminada. Puedes ver el motivo de cada punto en `paginas/NOMBRE/veredicto.md`.

## Cuando la web ya está hecha

ChatGPT pasa a ser su asistente. Si ya pegaste ARRANQUE.txt (está más abajo), abre un chat y háblale normal:

- **"Sube el ceviche a 45"**, **"ese cuadro verde no me gusta"**, **"agrega una parte de preguntas"**: lo cambia, comprueba que no se movió nada más y te enseña el antes y el después.
- **"¿Cómo está mi web?"**: te dice qué está bien, qué falla y qué haría primero.
- **"Déjala como estaba"**: quita el último cambio.

Si no lo pegaste, empieza así:

> Usa el complemento de GitHub. Repositorio rc3dl/P.P.S, rama claude/project-thread-tsiwd5. Lee chatgpt-gratis/ASISTENTE.md y síguelo. Mi web es [NOMBRE]. Quiero: [LO QUE QUIERES].

**Que avise solo (opcional, todavía sin probar).** El plan gratis permite [3 tareas programadas](https://help.openai.com/en/articles/10291617-tasks-in-chatgpt), como mucho una vez al día. OpenAI no aclara si en el plan gratis pueden leer GitHub. Para probarlo, pide esto en un chat:

> Crea una tarea programada: cada lunes por la mañana usa GitHub, repositorio rc3dl/P.P.S, rama claude/project-thread-tsiwd5. Lee chatgpt-gratis/ASISTENTE.md y dime cómo está mi web [NOMBRE]: qué caducó, qué falta y qué harías primero. No cambies nada.

Internet no cambia hasta que digas **publica los cambios**.

## Detalles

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

- El plan gratis recuerda poco en cada chat (unos 27.000 tokens, según guías de diciembre de 2026). Por eso hay un chat por etapa y cada uno lee solo sus guías.
- La revisión encuentra fallos medibles: letra pequeña, contraste, enlaces rotos, partes que se salen. También avisa de señales de diseño genérico y de páginas que se parecen entre sí. No decide si el diseño es bonito; eso lo miras tú.
- Las páginas quedan guardadas hasta que digas **publícala**. La primera vez se conecta el alojamiento gratis: [PUBLICAR.md](PUBLICAR.md).
