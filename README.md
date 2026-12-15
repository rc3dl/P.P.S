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

Cualquier IA que vaya a analizar, modificar, probar o documentar este repositorio debe comenzar por leer [AGENTS.md](AGENTS.md), identificar el ámbito del encargo y seguir la guía correspondiente.

- **Producto web P.P.S.:** documentación de producto y desarrollo en docs/.
- **Sistema interno de ingeniería asistida por IA:** [PPS_MASTER_IMPLEMENTATION_PROMPT.md](PPS_MASTER_IMPLEMENTATION_PROMPT.md), contrastado con la implementación actual. Es una especificación de origen de P.P.S., no una plantilla universal.
- **Extracción y réplica portable del sistema:** [PPS_SYSTEM_REPLICATION_PROMPT.md](PPS_SYSTEM_REPLICATION_PROMPT.md) y el [índice de replicación](docs/system-replication/README.md). Explican qué trasladar, qué adaptar y cómo instalar el sistema en otro repositorio sin copiar la aplicación web.

Los archivos [CLAUDE.md](CLAUDE.md), [.github/copilot-instructions.md](.github/copilot-instructions.md) y [.github/skills/GPT6-AGENT-RUNBOOK.md](.github/skills/GPT6-AGENT-RUNBOOK.md) remiten a esta separación. Ninguna IA debe iniciar una réplica externa sin solicitud expresa del propietario.