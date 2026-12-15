# P.P.S — Punto de entrada para Claude

Lee primero [AGENTS.md](AGENTS.md). Después identifica el ámbito del encargo:

- **Producto web P.P.S.:** sigue las guías específicas de producto en docs/.
- **Sistema interno de ingeniería:** usa [PPS_MASTER_IMPLEMENTATION_PROMPT.md](PPS_MASTER_IMPLEMENTATION_PROMPT.md) como referencia técnica de origen, pero verifica las instrucciones y el código actuales. Sus ramas, SHA y restricciones fechadas son contexto histórico, no permisos vigentes.
- **Extracción o réplica portable:** usa [PPS_SYSTEM_REPLICATION_PROMPT.md](PPS_SYSTEM_REPLICATION_PROMPT.md) y el [índice de replicación](docs/system-replication/README.md). Es la guía para convertir el sistema de ingeniería en una instalación adaptable a otro repositorio; no es una guía para copiar la aplicación escolar.

Consulta también [.github/skills/GPT6-AGENT-RUNBOOK.md](.github/skills/GPT6-AGENT-RUNBOOK.md). Resuelve repositorio, rama y HEAD en cada tarea; sigue la autorización explícita del propietario en lugar de heredar nombres de rama de documentos antiguos.

No inicies una réplica externa sin solicitud expresa. No modifiques producto, Supabase, Pages ni servicios externos cuando el encargo esté limitado a documentación o infraestructura interna.