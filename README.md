# AI Engineering System

**Sistema modular de ingeniería asistida por IA.**

Esta rama contiene únicamente el sistema de ingeniería reutilizable que se desarrolló dentro del repositorio P.P.S. La aplicación escolar fue retirada de esta rama: aquí no se mantienen pantallas, votaciones, usuarios, base de datos del producto ni publicación de la web.

## Qué incluye

- Bootstrap y reglas de trabajo para agentes de IA.
- Catálogo de Skills originales fijadas por commit, verificación de integridad y routing contextual.
- Recetas de composición A–D para construir, corregir, adaptar a móvil y refinar productos.
- Herramientas de planificación, probes estáticos, contratos y reportes de aplicación de Skills.
- Automatización de validación con GitHub Actions.
- Auditoría modular, planificación de recursos y captura de evidencia.
- Contratos de procedencia de jobs y artifacts.
- Memoria verificable de calidad visual y revisión de hallazgos.
- Knowledge Graph Engine (KGE) genérico para inventario, relaciones, cambios, dependencias e impacto.
- Graph Explorer local, aislado de servicios públicos.

## Inicio de un agente

1. Lee [AGENTS.md](AGENTS.md).
2. Revisa [.github/skills/GPT6-AGENT-RUNBOOK.md](.github/skills/GPT6-AGENT-RUNBOOK.md).
3. Comprueba rama, HEAD, estado de trabajo y permisos efectivos.
4. Selecciona las Skills pertinentes desde [.github/skills/manifest.json](.github/skills/manifest.json) y [.github/skills/task-routing.json](.github/skills/task-routing.json).
5. Ejecuta únicamente las comprobaciones necesarias y registra evidencias ligadas al SHA.

## Comprobación local

Requisitos: Node.js 22.12 o superior, npm y Python 3.12 o superior.

```bash
npm ci
node --test .github/scripts/test-*.mjs tools/knowledge-graph/tests/*.test.mjs
npm run kge:test
npm run kge:build
npm run kge:viewer:build
```

El KGE usa el adaptador genérico para inspeccionar este árbol. Para abrir Graph Explorer después de generar el grafo: `npm run kge:viewer`. El explorador escucha en loopback (`127.0.0.1`) y no debe exponerse a una red pública.

## Arquitectura y operación

- [Visión general del sistema](docs/SYSTEM-OVERVIEW.md)
- [Arquitectura KGE](docs/knowledge-graph/ARCHITECTURE.md)
- [Seguridad KGE](docs/knowledge-graph/SECURITY.md)
- [Guía de portabilidad y adaptación](PPS_SYSTEM_REPLICATION_PROMPT.md)
- [Inventario y límites de la fuente original](docs/system-replication/README.md)

## Alcance y protección

Esta rama es independiente de `main`. No se realiza merge, publicación, despliegue ni modificación de servicios externos desde esta extracción. Los datos, secretos, credenciales, migraciones y configuración privada del producto no forman parte del sistema.

**La aplicación original permanece en `main`; esta rama es exclusivamente el sistema.**
