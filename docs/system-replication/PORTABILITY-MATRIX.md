# Matriz de portabilidad

La palabra «portable» no significa copiar todo sin cambios. Significa conservar una capacidad y recrear sus contratos para la estructura real del destino.

| Elemento | Clase | Tratamiento recomendado |
|---|---|---|
| Modelo de instrucciones para agentes | Núcleo portable | Trasladar como patrón; reescribir repo, ámbito, permisos y rutas del destino |
| AGENTS.md / CLAUDE.md / Copilot instructions | Adaptable | Crear entradas equivalentes; no reutilizar referencias P.P.S. |
| Runbook de agentes | Adaptable | Conservar ciclo de bootstrap, Skills, evidencia y reporte; adaptar comandos y herramientas |
| manifest.json | Adaptable | Reusar esquema; verificar licencias, pins, required_paths, compatibilidad y licencias de cada Skill |
| task-routing.json | Adaptable | Mantener motor y estructura; sustituir triggers, dominios, Skills y recetas no aplicables |
| Fuentes originales de Skills | Portable bajo sus licencias | Descargar desde upstream fijado y preservar bytes; respetar licencia, atribución y términos |
| Instalador/integridad de Skills | Núcleo portable con adaptación | Conservar safety checks; revisar runtime, rutas, red y almacenamiento del destino |
| plan-task-skills.mjs | Núcleo portable con adaptación | Conservar validación, triggers, dependencias y salidas; adaptar datos de runtime y fallback |
| Recetas A–D del router | Adaptables | Reutilizar composición como referencia; cambiar Skills, secuencias y gates según objetivo/stack |
| .github/scripts/skill-flow-d.mjs | P.P.S.-específico | No copiar como executor. Exige dist de la SPA P.P.S., mockSupabase, URL /P.P.S/, rutas src/ y tests Playwright del producto. Crear un runner equivalente del destino |
| .github/actions composite | Adaptador CI | Reutilizar si el destino usa GitHub Actions y las interfaces coinciden |
| skills-audit.yml | Plantilla adaptable | No copiar como pipeline definitivo; reconstruir triggers, permisos, jobs, servicios y comandos |
| audit-workflow-lint.yml | Adaptador CI | Reutilizar o sustituir por linter equivalente según proveedor y workflows del destino |
| deploy.yml / approval gate / preflight Pages | P.P.S.-específico | No trasladar por defecto; el destino necesita su propia política de publicación |
| resource-catalog.json | Adaptable | Regenerar recursos, versiones, jobs, dependencias, productores y consumidores del destino |
| Contratos de artifacts/procedencia | Núcleo portable con adaptación | Conservar identidad y hashes; adaptar APIs y nombres al CI elegido |
| Memoria de baselines visuales | Núcleo conceptual + adaptador de producto | Mantener fingerprint/procedencia; no copiar rutas, escenarios ni baselines P.P.S. |
| visual-surface-registry.json | P.P.S.-específico | Crear desde rutas, roles, módulos, estados, datos sintéticos y viewports del destino |
| pps-layout-* y pps-canvas-* | P.P.S.-específico | Reusar ideas si aplican; extraer parámetros genéricos solo después de probar independencia |
| Knowledge Graph core | Núcleo portable | Trasladar core, schema, discovery y CLI tras ejecutar su suite |
| KGE generic/JS/JSON/YAML/Markdown/Python/Git/evidence adapters | Portables con validación | Reutilizar adapters compatibles con lenguajes y archivos del destino |
| KGE pps adapter e IDs pps:* | P.P.S.-específico | Sustituir por adapter del proyecto destino y namespace propio |
| Graph Explorer | Herramienta opcional | Instalar solo si aporta valor; mantener loopback y datos locales |
| tests/e2e y tests/unit de la aplicación | P.P.S.-específico | No copiar como tests del destino; descubrir y escribir pruebas equivalentes |
| Supabase migrations/tests y src/ | Producto P.P.S. | Excluir del sistema portable; réplica del producto requiere autorización separada |
| docs/knowledge-graph | Documentación técnica reusable | Trasladar y adaptar comandos, estructura y adapters |
| docs/quality, docs/gestion, docs/deployment | Evidencia/documentación P.P.S. | No convertir snapshots históricos en estado actual |
| README de P.P.S. | Producto | No reemplazar README del destino |
| PPS_MASTER_IMPLEMENTATION_PROMPT.md | Especificación P.P.S.-específica | Fuente de patrones; no copiar como prompt maestro del destino |
| PPS_SYSTEM_REPLICATION_PROMPT.md y docs/system-replication | Guía portable | Usar como material de instalación y adaptar también la documentación final |

## Exclusiones obligatorias

No exportes secretos, tokens, contraseñas, cookies, claves privadas, valores reales de entorno, datos de alumnos/usuarios/votos/invitaciones, artifacts sensibles, builds, cachés, node_modules, perfiles locales ni resultados temporales como código fuente. No presentes approvals o baselines P.P.S. como evidencia del destino.

## Categorías para decidir cualquier archivo no listado

- **Portable:** funciona sin identidad ni contrato específico del producto.
- **Adaptable:** la lógica se conserva, pero las rutas, esquema, nombres o herramientas deben modificarse.
- **Específico:** modela P.P.S. o un servicio que no existe necesariamente en el destino.
- **Sensible:** no sale del repositorio o solo sale como plantilla de nombres sin valores.
- **Histórico/artefacto:** se consulta para comprender evolución; no se presenta como estado actual.
- **No evaluado:** falta inspección suficiente; no inventes un tratamiento definitivo.

Para añadir un archivo a la exportación registra ruta, función observada, dependencias, clasificación, ruta destino, cambios y prueba de equivalencia.