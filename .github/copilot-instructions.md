# P.P.S — Instrucciones para GitHub Copilot

1. Lee [AGENTS.md](../AGENTS.md).
2. Clasifica el encargo: aplicación P.P.S., sistema interno de ingeniería, extracción/réplica portable o documentación. No mezcles el producto web con el sistema que permite desarrollarlo mediante IA.
3. Para la ingeniería específica de P.P.S., consulta [PPS_MASTER_IMPLEMENTATION_PROMPT.md](../PPS_MASTER_IMPLEMENTATION_PROMPT.md) como referencia técnica de origen y contrasta sus datos históricos con el estado real.
4. Para exportar, instalar o reconstruir el sistema en otro proyecto, sigue [PPS_SYSTEM_REPLICATION_PROMPT.md](../PPS_SYSTEM_REPLICATION_PROMPT.md) y el índice [docs/system-replication/README.md](../docs/system-replication/README.md).
5. Usa [.github/skills/GPT6-AGENT-RUNBOOK.md](skills/GPT6-AGENT-RUNBOOK.md) para routing, lectura/aplicación de Skills y procedencia de evidencia.

La rama autorizada se determina por la instrucción explícita del propietario y la comprobación del estado real; no uses nombres de rama copiados de prompts antiguos como regla permanente. No repliques en otro repositorio sin autorización. No alteres Supabase remoto, GitHub Pages, secretos o producción salvo permiso específico.