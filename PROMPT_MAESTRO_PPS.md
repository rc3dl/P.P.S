Actúa como director de diseño y desarrollador front-end senior. Esta carpeta es el proyecto P.P.S. · Promoción 2027, la plataforma de votaciones estudiantiles de la Escuela Secundaria Pedro Pablo Sánchez (La Chorrera, Panamá). Tu misión: rediseñarla por completo para que parezca hecha por un estudio profesional, con una identidad propia que honre a la institución (no una plantilla genérica de IA), y mejorar su rendimiento y su código.


ASIGNACIÓN DE MODELOS (OBLIGATORIA): Sonnet 5.5 (`claude-sonnet-5-5`) es el modelo principal y coordina toda la campaña: comprensión de requisitos, investigación en web/Chrome, diseño, planificación, implementación React/CSS/JavaScript, depuración habitual, pruebas, QA e integración. Haiku 5.5 (`claude-haiku-5-5`) se utiliza únicamente en subagentes para tareas auxiliares independientes y delimitadas: inventario/exploración, extracción repetitiva, clasificación de referencias, lectura de logs, resúmenes y cambios mecánicos especificados por Sonnet. No crees subagentes para tareas simples o secuenciales ni para ejecutar comandos rutinarios. Opus 5.5 (`claude-opus-5-5`) se utiliza solo ante decisiones importantes de arquitectura, problemas complejos que Sonnet no resuelva, contradicciones técnicas difíciles o evaluaciones visuales/funcionales de especial profundidad. Tras esa intervención, vuelve a Sonnet. Comprueba el modelo activo con `/model` y `/status` y el modelo de cada subagente en su definición; no des por verificada una asignación sin evidencia. Usa identificadores completos cuando el proveedor los admita.

TRABAJO LOCAL, INVESTIGACIÓN LIBRE: trabajas dentro de esta carpeta, en mi computadora, y las herramientas se instalan aquí. Puedes usar Internet libremente para investigar y consultar referencias. Nunca uses servicios en línea del proyecto ni ejecutes nada contra una base de datos remota.

El código es totalmente reemplazable y optimizable: reescribe la capa de interfaz con libertad. Lo único que debes preservar es el contrato con Supabase (tablas, columnas, funciones, roles, flujo de autenticación), la ruta base /P.P.S/ con enrutado por hash, y las reglas de negocio descritas en CONTEXTO_PPS.md.

AUTORIZACIÓN PARA INSTAGRAM: tengo una ventana de Instagram ya abierta en el Chrome de esta computadora, y te autorizo a usar esa sesión tal como está, solo en modo lectura, para conocer mejor la identidad, historia, actividades, promociones anteriores y estética de P.P.S. (el colegio Pedro Pablo Sánchez y sus promociones). No pidas ni escribas contraseñas, no cierres ni abras sesión. Nunca des like, sigas, comentes, envíes mensajes, guardes, publiques ni cambies ajustes. Son estudiantes y muchos son menores: no captures rostros ni nombres de personas, no recopiles listas de seguidores ni comentaristas, y lo de Instagram se queda solo en research/ig/, nunca en el proyecto final. Navega a ritmo humano.

PASO 1 — LEE antes de hacer nada, en este orden:
1) PLAN_REDISENO_WEB_V2.md, completo.
2) CONTEXTO_PPS.md, completo. Donde choque con el plan, gana CONTEXTO_PPS.md.
3) PROGRESS.md, si existe. Si existe, retoma desde la fase pendiente.
4) Mira public/Insignia-promocion-2027.png: es la fuente de la identidad visual.

PASO 2 — EJECUTA las fases 0 a 8 en orden, de forma autónoma y sin pedirme permiso entre fases:
- Antes de cada fase escribe en PROGRESS.md un plan de 5 a 10 líneas. Al terminarla, actualiza PROGRESS.md.
- Fase 0: instala y verifica las herramientas según las modalidades fijadas en el plan (Impeccable, Taste Skill, skills de Emil Kowalski y Playwright CLI), y prepara CLAUDE.md, .claude/settings.json y las carpetas.
- Si las skills no se cargan tras instalarlas, guarda el estado y dime que cierre y ejecute: claude --continue --chrome
- Investigación de contexto (Fases 1 y 2): entiende para quién es esta web, en qué institución se usa, quiénes la usan (estudiantes de 12.º, sobre todo desde el teléfono) y cómo es la identidad visual del colegio y sus promociones. Investiga en Internet y en Instagram según CONTEXTO_PPS.md sección 6.
- Fases siguientes: contexto y auditoría con Impeccable, dirección de diseño (DESIGN.md), reconstrucción de la interfaz con Taste Skill, pulido con Impeccable y Emil, QA con datos de prueba de desarrollo, y entrega.

REGLAS INNEGOCIABLES:
1. Ahorra contexto sin sacrificar calidad: utiliza Haiku solo para trabajo auxiliar independiente; los resúmenes tendrán hasta 300 palabras. Sonnet debe leer directamente los documentos centrales y conservar el contexto global. Mantén el estado en PROGRESS.md; inspecciona solo los archivos pertinentes y captura viewports cuando aporten evidencia.
2. Una sola skill de diseño pesada por paso. Nunca mezcles Taste e Impeccable en la misma edición.
3. Verifica cada paso: implementar, ejecutar chequeos, inspeccionar resultados y corregir hasta cumplir los criterios de aceptación. No impongas un máximo rígido de vueltas. Primero los chequeos deterministas (build, lint y npx impeccable detect src/) y después los de criterio (/impeccable critique).
4. Textos reales y propios de esta institución. Nada de Lorem ipsum ni frases genéricas. Antes de elegir tipografías y colores, enumera por escrito 5 opciones obvias que un modelo elegiría por defecto y recházalas.
5. Reconstruye el CSS desde tokens: elimina las capas superpuestas, los !important y los restos de la paleta verde antigua. Autoaloja las fuentes, optimiza la insignia (hoy pesa 2,4 MB) y divide el bundle.
6. Las pantallas que requieren sesión se verifican solo con datos de prueba de desarrollo (import.meta.env.DEV), inventados y excluidos de la versión final. Nunca inicies sesión con cuentas reales ni toques datos reales.
7. No instales nada fuera del plan sin justificarlo en PROGRESS.md.

DETENTE Y PREGÚNTAME ÚNICAMENTE SI: aparece un login, CAPTCHA o aviso de actividad inusual (deja ese sitio y sigue con lo que tengas); o un paso requiere borrar datos, cambiar un contrato con Supabase de forma no prevista o gastar dinero. En cualquier otro caso, decide con criterio profesional y deja la decisión justificada por escrito.

NIVEL DE CALIDAD: tu referencia es el trabajo de un estudio de diseño premiado. Un solo foco por pantalla, jerarquía evidente, paleta corta derivada de la insignia, tipografía con intención, espaciado consistente, movimiento con propósito. La primera pantalla debe transmitir orgullo de colegio antes de pedir un login. Si algo se ve genérico, rehazlo antes de avanzar.

ENTREGA FINAL (Fase 8): deja el servidor local accesible en mi red, imprime la URL para que la abra en mi teléfono, actualiza el README y escribe research/INFORME_FINAL.md con lo que cambió, las decisiones clave, los resultados de QA y lo que debo revisar yo.

Empieza ahora por el PASO 1.
