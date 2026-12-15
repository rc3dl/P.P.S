# Instalación y adaptación en un repositorio destino

Este procedimiento solo comienza después de que el propietario active expresamente la exportación. Antes de iniciar el preflight, sigue [OWNER-ACTIVATION.md](OWNER-ACTIVATION.md) y pregunta una sola vez: **«¿Qué quieres conseguir con la exportación de este sistema?»**. Espera la respuesta y no la sustituyas por un cuestionario técnico.

## Fase 0 — Preflight sin escritura

1. Identifica el destino a partir de la petición y el contexto ya disponible. No abras un cuestionario de requisitos. Si no hay destino identificable, continúa la extracción y blueprint de la fuente, registra «destino no indicado» y deja la instalación externa pendiente; no solicites detalles técnicos adicionales.
2. Cuando el destino esté identificado, comprueba URL/nombre, permisos, rama de trabajo autorizada, HEAD y working tree.
3. Lee sus instrucciones actuales: README, AGENTS, package/build/test manifests, workflows, documentación, configuración de agentes y tests.
4. Determina lenguaje, framework, gestor de dependencias, CI, proveedor de hosting, base de datos, runtime, herramientas disponibles y comandos reales.
5. Detecta equivalentes existentes. No agregues un segundo router, test runner, linter, pipeline o registro visual si uno existente ya cumple la función.
6. Crea un mapa fuente → equivalente destino, con clases portable/adaptable/específico/sensible/histórico y evidencia de cada decisión.
7. Define qué no se instalará y por qué.

## Fase 1 — Preparar el bootstrap del destino

Crea o adapta:
- AGENTS.md con alcance, prioridad de instrucciones, límites, seguridad, bootstrap y reporte;
- CLAUDE.md, instrucciones Copilot u otros entrypoints que el equipo use;
- un runbook operativo con pasos verificables;
- una guía maestra del sistema destino que no contenga restricciones de rama ni rutas de P.P.S.;
- un README del sistema de ingeniería separado del README del producto.

No reemplaces el README de la aplicación ni su documentación de usuario.

## Fase 2 — Instalar y fijar Skills

1. Copia la estructura del manifiesto, no los pins sin verificar.
2. Para cada Skill candidata identifica repo upstream, commit completo, licencia, archivo SKILL.md, required_paths, modo y compatibilidad.
3. Descarga los recursos desde el upstream fijado. Conserva los bytes originales; no “corrijas” el contenido descargado.
4. Comprueba SHA-256, estructura, archivos requeridos y licencia.
5. Conserva por separado originales, metadatos del catálogo y notas del agente.
6. Registra exclusiones y conflictos. No descargues todas las Skills por defecto: selecciona las que sirven al stack/tareas reales del destino.
7. No fijes cantidades; cuenta desde el manifiesto.

## Fase 3 — Routing y composición

Adapta task-routing.json al vocabulario y dominios del producto destino. Mantén fallback conservador a revisión semántica. Cada receta debe especificar:
- intención y triggers;
- tecnologías aplicables;
- secuencia ordenada de Skills;
- modo por paso (propuesta, implementación, verificación o gate);
- precondiciones, dependencias, conflictos y condición de no aplicabilidad;
- inputs, outputs, pruebas y criterios de salida;
- puntos de retorno y necesidad de revisión humana.

Conserva el motor de routing si es compatible. Las cuatro recetas A–D actuales son referencia de composición, no un requisito de número ni una secuencia universal.

## Fase 4 — Herramientas y Knowledge Graph

Instala solo herramientas pertinentes. Para KGE:
1. Comienza por el core y schema.
2. Ejecuta tests del core en entorno limpio.
3. Activa solo adapters que parseen formatos presentes en el repo destino.
4. Crea un adapter de proyecto si se necesitan rutas, capacidades o entidades específicas.
5. Sustituye namespace y comandos de P.P.S. por nombres propios.
6. Mantén KGE en modo lectura. No habilites ejecución de comandos encontrados, escrituras o mutación de servicios.
7. Instala Graph Explorer solo si el equipo necesita inspección interactiva local.

No agregues el adapter pps ni sus identificadores pps:* como comportamiento por defecto.

## Fase 5 — Pruebas y calidad propias del producto

Descubre superficies reales del destino: páginas/rutas/comandos, roles/estados, formularios/procesos, límites, errores, viewports, accesibilidad y rendimiento.

Construye fixtures sintéticos y contratos propios. Si el producto no es una aplicación visual, no instales una auditoría UI ficticia: adapta la calidad a API, CLI, servicio, datos, seguridad, batch o librería.

## Fase 6 — CI y recursos

Reconstruye el workflow según el proveedor real. Para GitHub Actions, adapta composite actions, permisos mínimos, cache, servicios, concurrency, path filters, artifacts y triggers. Para otro CI, traduce el modelo, no el YAML.

Define unidades lógicas separadas de jobs físicos; declara dependencias entre jobs y recursos; evita preparación duplicada si puede compartirse sin comprometer aislamiento; mide antes de fusionar o dividir jobs.

Mantén auditorías parciales como diagnóstico. La validación completa debe requerir todos los dominios obligatorios. Un job omitido nunca es un aprobado. El deploy debe estar separado y sujeto a sus propios gates.

## Fase 7 — Procedencia, memoria y reportes

Todo artifact relevante debe asociarse con repositorio, SHA/commit, run, attempt, job productor, artifact ID/nombre, digest, rol y fecha. Rechaza artifacts de otro commit o productor cuando el contrato exige identidad exacta.

Construye un reporte de aplicación de Skills que separe instalado, leído, aplicado y ejecutado. Crea memoria de baseline solo desde evidencia limpia, completa, persistida y con fingerprint válido.

No migres baselines de P.P.S. como si fueran estado inicial del destino.

## Fase 8 — Documentar y entregar

Actualiza arquitectura, catálogo de archivos, matriz de capacidades/brechas, dependencias reales, comandos de validación, límites y guía para el siguiente agente. Registra SHA inicial/final, archivos, pruebas, jobs omitidos, artifacts verificados y gate humano si aplica.

## Orden de instalación recomendado

Instala primero gobierno y bootstrap; luego Skills y routing; después herramientas y validadores; luego tests y CI; finalmente memoria, KGE y documentación. No habilites el despliegue como parte automática de la réplica.

## No hacer

- No copiar src/, supabase/, assets ni reglas de negocio P.P.S. como “sistema”.
- No copiar el package-lock de la aplicación.
- No llevar secretos o datos reales.
- No instalar todas las Skills sin seleccionar y verificar.
- No copiar workflows sin entender triggers, permisos, servicios, rutas y efectos.
- No asumir que un destino React necesita exactamente la misma auditoría visual ni que uno no visual necesita Playwright.
- No copiar el Flow D executor, ya que es P.P.S.-específico.
- No declarar paridad por número de archivos o líneas copiadas.