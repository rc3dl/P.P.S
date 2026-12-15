# Sistema portable de ingeniería asistida por IA

Esta carpeta documenta cómo extraer el sistema de ingeniería que existe dentro de P.P.S. e instalar una versión equivalente, adaptada, en otro repositorio.

**No describe cómo copiar la web P.P.S.** La aplicación escolar, sus usuarios, votaciones, base de datos, identidad visual y reglas de negocio son el producto utilizado como entorno de origen. El activo transferible es el sistema que ayuda a una IA a comprender un repositorio, seleccionar Skills, coordinar trabajo, comprobar cambios, recoger evidencias, prevenir regresiones y mantener trazabilidad.

## Lectura obligatoria y orden recomendado

1. [PPS_SYSTEM_REPLICATION_PROMPT.md](../../PPS_SYSTEM_REPLICATION_PROMPT.md) — instrucción maestra para extracción, transferencia e instalación, cuando el propietario autorice esa tarea.
2. [SOURCE-SNAPSHOT.md](SOURCE-SNAPSHOT.md) — identidad y estado concreto del repositorio fuente inspeccionado.
3. [ARCHITECTURE.md](ARCHITECTURE.md) — cómo se conectan las capas del sistema y cuál es la frontera entre el modelo y la automatización.
4. [FILE-CATALOG.md](FILE-CATALOG.md) — mapa de rutas, responsabilidades y dependencias reales.
5. [PORTABILITY-MATRIX.md](PORTABILITY-MATRIX.md) — qué se traslada, qué se adapta, qué es específico de P.P.S. y qué debe excluirse.
6. [INSTALLATION-AND-ADAPTATION.md](INSTALLATION-AND-ADAPTATION.md) — procedimiento para llevar el sistema a un repositorio destino.
7. [VALIDATION-AND-ACCEPTANCE.md](VALIDATION-AND-ACCEPTANCE.md) — pruebas y puertas de aceptación para demostrar que la instalación funciona.

## Qué se está transfiriendo

El sistema combina:
- entrada y gobierno de agentes mediante instrucciones y runbooks;
- manifiesto de Skills originales fijadas por commit y recursos requeridos;
- selección contextual y cuatro flujos de composición;
- ejecución manual por el agente y herramientas deterministas;
- pipelines de auditoría selectiva y completa;
- contratos de procedencia para jobs y artifacts;
- pruebas unitarias, de integración, seguridad, navegador y visuales;
- memoria verificable de baselines visuales y hallazgos;
- inventario de recursos y planificación por dependencias;
- Knowledge Graph Engine para descubrir componentes, relaciones, cambios e impacto;
- documentación de continuidad y reportes.

No es un modelo que corre dentro de GitHub Actions: la CI no llama al modelo ChatGPT. La CI instala/verifica fuentes, ejecuta pruebas y herramientas deterministas y publica evidencia. El agente de IA lee las Skills aplicables, razona, toma decisiones dentro de sus permisos y registra cómo influyeron en su trabajo.

## Regla central de portabilidad

**Traslada las capacidades, adapta los contratos y sustituye los datos del producto.** No copies rutas, roles, usuarios, fixtures, URLs, secretos, configuración Supabase, viewports ni supuestos de P.P.S. como si fueran universales.

El manifiesto y el router pueden servir de estructura de partida, pero deben revisarse para el proyecto destino. La CI y los adaptadores P.P.S. se reconstruyen cuando sus dependencias o conceptos de producto no existen en el destino.

## Cuándo se puede ejecutar

Esta documentación es una guía, no una orden para modificar otro repositorio por sí sola. La extracción o réplica externa requiere una petición expresa del propietario, el destino identificado y permisos adecuados. Antes de ello, solo se puede documentar o analizar la fuente en el alcance permitido.