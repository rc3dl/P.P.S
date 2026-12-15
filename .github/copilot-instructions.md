# P.P.S — Instrucciones para GitHub Copilot

Para cualquier tarea normal del repositorio:
1. Lee [AGENTS.md](../AGENTS.md).
2. Lee [PPS_MASTER_IMPLEMENTATION_PROMPT.md](../PPS_MASTER_IMPLEMENTATION_PROMPT.md) y contrasta sus referencias históricas con el HEAD actual.
3. Sigue [.github/skills/GPT6-AGENT-RUNBOOK.md](skills/GPT6-AGENT-RUNBOOK.md) para routing, Skills, pruebas y evidencia.
4. Comprueba rama, HEAD y working tree antes de modificar.

**Exportación del sistema portable:** PPS_SYSTEM_REPLICATION_PROMPT.md y docs/system-replication/ están deliberadamente inactivos. No se incorporan a la lectura, planificación ni ejecución del flujo diario. Solo se abren ante una petición explícita del propietario para exportar/replicar el sistema de ingeniería en otro repositorio. Al activarse, la primera interacción será una sola pregunta abierta: «¿Qué quieres conseguir con la exportación de este sistema?».

La rama autorizada se determina por la instrucción vigente del propietario, no por el nombre histórico que aparezca en prompts antiguos. No alteres servicios remotos, secretos ni producción sin autorización concreta.