# P.P.S. · Promoción 2027

**Una promoción se construye entre todos.**

P.P.S. es el espacio digital de participación estudiantil de la comunidad del **Pedro Pablo Sánchez**, en La Chorrera, Panamá. Nace para que los estudiantes puedan compartir sus ideas, participar en las decisiones de la promoción y ser parte de lo que estamos construyendo juntos.

Aquí la voz de cada estudiante cuenta. La web reúne las propuestas y votaciones de la Promoción 2027 para que las decisiones importantes no se queden en conversaciones aisladas: todos pueden conocer las opciones, participar y seguir los resultados.

## ¿Qué puedes hacer en P.P.S.?

- **Participar en las votaciones:** expresar tu elección en las propuestas disponibles para la promoción.
- **Elegir nuestras prendas:** conocer y votar por las opciones que representarán a la generación.
- **Proponer nombres e ideas:** aportar a las decisiones y actividades que darán identidad a la Promoción 2027.
- **Consultar los resultados:** seguir cómo avanzan las decisiones y conocer los resultados que se publiquen.
- **Compartir tu opinión:** acompañar tu voto con un comentario cuando quieras explicar tu elección.

## Un espacio hecho para nuestra promoción

P.P.S. no es solamente una página para votar. Es un punto de encuentro para organizar ideas, escuchar distintas opiniones y darle forma a una experiencia que compartimos como generación.

Cada propuesta, cada elección y cada aporte ayudan a construir algo que nos represente. La promoción no la define una sola persona: la hacemos entre todos, con nuestras diferencias, nuestra energía y nuestra identidad como estudiantes del P.P.S.

**Nuestra generación. Nuestras ideas. Nuestra voz.**

## Visita la web

[https://rc3dl.github.io/P.P.S/](https://rc3dl.github.io/P.P.S/)

## Desarrollo y verificación

Consulta la [guía de trabajo para desarrolladores](docs/DEVELOPER-WORKFLOW.md) para preparar el entorno, ejecutar comprobaciones rápidas, entender las auditorías por impacto y saber cuándo corresponde una auditoría integral.

## Punto de entrada para agentes de IA

Para el trabajo habitual dentro de P.P.S., cualquier IA debe comenzar por [AGENTS.md](AGENTS.md), seguir [PPS_MASTER_IMPLEMENTATION_PROMPT.md](PPS_MASTER_IMPLEMENTATION_PROMPT.md) y consultar [.github/skills/GPT6-AGENT-RUNBOOK.md](.github/skills/GPT6-AGENT-RUNBOOK.md). Esa es la ruta normal para desarrollar, optimizar, auditar, probar y documentar este repositorio.

### Exportación futura del sistema (inactiva)

La guía [PPS_SYSTEM_REPLICATION_PROMPT.md](PPS_SYSTEM_REPLICATION_PROMPT.md) y la carpeta [docs/system-replication/](docs/system-replication/) están preparadas para una futura petición del propietario de exportar o adaptar el sistema de ingeniería asistida por IA a otro proyecto. **No forman parte del flujo normal, no se cargan al inicio de una tarea y no alteran el pipeline habitual de P.P.S.** Solo se activan ante una solicitud explícita de exportar, empaquetar o replicar ese sistema. Al activarse, la IA debe preguntar primero: «¿Qué quieres conseguir con la exportación de este sistema?».


## Estado técnico actual

- La referencia operativa más reciente está en [Estado de trabajo](docs/gestion/ESTADO-TRABAJO.md): auditoría #906, SHA `b3f78c21e18847e82d08fd8e2deb00aa6c354694`, 11 jobs en éxito y candidato técnicamente elegible aún no publicado.
- Para instalar y validar, usa [Flujo de trabajo para desarrolladores](docs/DEVELOPER-WORKFLOW.md); el repositorio versiona `package-lock.json` y usa `npm ci`.
- Las capacidades administrativas y el Centro de permisos se describen en [Arquitectura y permisos](docs/ARQUITECTURA-Y-PERMISOS.md).
