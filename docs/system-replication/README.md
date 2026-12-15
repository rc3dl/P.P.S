# Sistema portable de ingeniería asistida por IA

**Estado: INACTIVO — fuera del flujo normal de P.P.S.**

Esta carpeta documenta cómo extraer el sistema de ingeniería que existe dentro de P.P.S. e instalar una versión equivalente, adaptada, en otro repositorio. Se ha creado y se mantiene preparada para una futura solicitud del propietario; **su existencia no modifica el funcionamiento cotidiano de P.P.S.**

**No describe cómo copiar la web P.P.S.** La aplicación escolar, sus usuarios, votaciones, base de datos, identidad visual y reglas de negocio son el producto utilizado como entorno de origen. El activo transferible es el sistema que ayuda a una IA a comprender un repositorio, seleccionar Skills, coordinar trabajo, comprobar cambios, recoger evidencias, prevenir regresiones y mantener trazabilidad.

## Estado y regla de activación

No cargues esta carpeta en el bootstrap diario ni la añadas a los planes normales de Skills/auditoría. Solo se activa si el propietario pide expresamente exportar, empaquetar, transferir, instalar o reproducir el sistema de ingeniería en otro repositorio.

Cuando se active, lee primero [OWNER-ACTIVATION.md](OWNER-ACTIVATION.md) y pregunta una sola vez:

> ¿Qué quieres conseguir con la exportación de este sistema?

No entregues un cuestionario ni pidas al propietario que diseñe la solución técnica. Después de entender el objetivo, inspecciona la fuente y el destino, identifica equivalencias y adapta el sistema.

## Lectura obligatoria cuando el propietario la active

1. [OWNER-ACTIVATION.md](OWNER-ACTIVATION.md) — primero: límites de activación y pregunta inicial al propietario.
2. [PPS_SYSTEM_REPLICATION_PROMPT.md](../../PPS_SYSTEM_REPLICATION_PROMPT.md) — instrucción maestra de extracción, transferencia e instalación.
3. [SOURCE-SNAPSHOT.md](SOURCE-SNAPSHOT.md) — identidad y estado concreto del repositorio fuente inspeccionado.
4. [ARCHITECTURE.md](ARCHITECTURE.md) — capas y relación entre agente, herramientas, CI y evidencia.
5. [FILE-CATALOG.md](FILE-CATALOG.md) — rutas, responsabilidades, dependencias y uso de los archivos.
6. [PORTABILITY-MATRIX.md](PORTABILITY-MATRIX.md) — qué se traslada, adapta, excluye o conserva como histórico.
7. [OPERATING-GUIDE.md](OPERATING-GUIDE.md) — funcionamiento real y comandos de la fuente.
8. [INSTALLATION-AND-ADAPTATION.md](INSTALLATION-AND-ADAPTATION.md) — instalación en el repositorio destino.
9. [VALIDATION-AND-ACCEPTANCE.md](VALIDATION-AND-ACCEPTANCE.md) — pruebas y puertas de aceptación.

## Qué se está transfiriendo

El sistema combina:
- instrucciones de agentes y gobierno de permisos;
- catálogo de Skills originales fijadas por commit y sus recursos requeridos;
- selección contextual y cuatro flujos de composición;
- ejecución manual por el agente y herramientas deterministas;
- auditoría selectiva/completa mediante CI;
- contratos de procedencia para jobs y artifacts;
- pruebas unitarias, de integración, seguridad, navegador y visuales;
- memoria verificable de baselines y hallazgos;
- inventario de recursos y planificación por dependencias;
- Knowledge Graph Engine para descubrir componentes, relaciones, cambios e impacto;
- continuidad, recuperación de evidencia y reportes.

La CI no invoca al modelo ChatGPT. Instala/verifica fuentes, ejecuta pruebas y herramientas deterministas y publica evidencia. El agente lee las Skills, razona, decide dentro de los permisos del propietario y registra cómo influyeron en su trabajo.

## Regla central de portabilidad

**Traslada las capacidades, adapta los contratos y sustituye los datos del producto.** No copies rutas, roles, usuarios, fixtures, URLs, secretos, configuración Supabase, viewports ni supuestos de P.P.S. como si fueran universales. La receta Flow D es reusable como diseño, pero su ejecutor actual está acoplado a P.P.S.; debe escribirse un runner del destino.

La documentación es una capacidad futura, no una orden de modificar otro repositorio ni una extensión del pipeline normal de P.P.S.