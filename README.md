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

## Uso con ChatGPT

**Para hacer páginas web, también con el plan gratis:** sigue [chatgpt-gratis/LEEME.md](chatgpt-gratis/LEEME.md). ChatGPT investiga, decide y guarda la página en `paginas/` con el complemento de GitHub, y Actions la abre en celular y computadora para que se critique y corrija.

**Codex** lee `AGENTS.md` y encuentra las 22 Skills de `.agents/skills`; puedes nombrar una con `$`, por ejemplo `$mobile-native`.

**En otro proyecto:** esto copia las Skills y añade un bloque corto a su `AGENTS.md`, sin borrar nada de lo que ya tenga:

```bash
npm run system:install -- ../mi-proyecto
```

| Comando | Para qué |
|---|---|
| `npm run task -- "arregla el menú en el celular"` | Qué Skills leer para esa tarea |
| `npm run kge -- impact --changed RUTA --brief` | Qué archivos y pruebas dependen de uno (antes, `npm run kge:build`) |
| `npm run paginas:revisar` | Abre las páginas de `paginas/` y lista sus fallos |
| `npm run skills:check` | Confirma que las Skills incluidas no se alteraron |
| `npm run skills:install` | Descarga también las Skills pesadas |
| `npm run skills:sync` | Regenera `.agents/skills` tras cambiar versiones en el manifiesto |

## Comprobación local

Requisitos: Node.js 22.12 o superior, npm y Python 3.12 o superior.

```bash
npm ci
npm run system:validate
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
