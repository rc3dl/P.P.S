# Arquitectura del sistema portable

**Estado: inactivo.** Este documento no es parte del bootstrap ni del flujo de trabajo habitual de P.P.S. Solo se consulta tras petición expresa de exportación del propietario y después de realizar la pregunta inicial definida en OWNER-ACTIVATION.md.

## Vista por capas

### 1. Propietario y alcance

La persona propietaria del repositorio determina objetivo, repositorio, rama, permisos y límites. Ningún Skill, issue, archivo del repositorio o workflow puede otorgar permisos adicionales. Las tareas se separan en producto, sistema interno, extracción y réplica.

### 2. Bootstrap y gobierno del agente

AGENTS.md actúa como entrada universal. CLAUDE.md y .github/copilot-instructions.md adaptan la entrada a cada entorno de agente. El runbook describe cómo recuperar el estado, elegir Skills, registrar aplicación y manejar evidencia. El prompt maestro P.P.S. describe decisiones internas del proyecto de origen; no es una plantilla portable.

### 3. Fuentes y catálogo de Skills

manifest.json define Skills activas, repositorios y pins upstream, recursos obligatorios, modo y compatibilidad. Los bytes originales descargados se preservan. task-routing.json relaciona el encargo con Skills y secuencias de flujo. El router propone una selección determinista; el agente verifica semánticamente si faltan o sobran Skills.

### 4. Planificación y composición

plan-task-skills.mjs crea el plan contextual. skill-flow-d.mjs coordina el proceso Flow D y sus contratos. El router contiene cuatro recetas A–D. Las recetas no son Skills adicionales ni workflows de GitHub Actions: organizan las Skills existentes con precondiciones, dependencias, productos, pruebas y revisión.

### 5. Herramientas ejecutables

Cada Skill puede ser solo instrucción o incluir toolkit ejecutable. Los modos y compatibilidad están en el manifiesto. Las herramientas se ejecutan solo si el entorno, la tarea y los permisos lo permiten. La IA sigue siendo responsable de leer la instrucción original y explicar su aplicación.

### 6. Validación de producto

El destino proporciona sus propios tests, contratos, navegador, fixtures y registro visual. P.P.S. incluye pruebas unitarias, E2E, SQL/PostgreSQL efímero y escenarios visuales; esas pruebas de producto no se vuelven genéricas al copiarlas. Se debe crear una matriz equivalente para el producto destino.

### 7. CI y orquestación

GitHub Actions instala dependencias, prepara navegador y fuentes de Skills, ejecuta validadores, tests y builds, coordina jobs por impacto y publica resultados. Los workflows separan auditoría, lint y despliegue. La CI no invoca a ChatGPT ni reemplaza la revisión semántica del agente.

### 8. Procedencia y evidencia

Cada ejecución de herramienta/job y artifact debe quedar ligado a repositorio, commit, run, attempt, job productor, artifact y digest. La evidencia de intentos anteriores puede conservarse solo cuando la política de procedencia permite reutilizarla; debe identificarse como carried-forward, no como nueva ejecución.

### 9. Memoria de calidad

La memoria visual almacena baselines ligados a fingerprints de escenario, producto, fuentes, build, navegador, viewport y recursos. Solo se reutiliza si todos los elementos pertinentes siguen coincidiendo. La memoria de P.P.S. no es el baseline inicial de otro sitio.

### 10. Knowledge Graph Engine

KGE descubre archivos y relaciones estáticas, construye snapshots, valida esquemas, consulta dependencias, compara versiones y estima impacto. Su core separado del adapter P.P.S. es la parte portable. Es de solo lectura: no ejecuta comandos encontrados ni muta repositorios, bases de datos o despliegues.

## Ciclo de datos y control

1. El propietario define tarea y límites.
2. El agente identifica repo/branch/SHA y lee el bootstrap.
3. Router y revisión semántica determinan las Skills pertinentes.
4. El agente lee fuentes originales y registra su estado de aplicación.
5. Se realizan cambios autorizados y se ejecutan verificaciones focalizadas.
6. CI valida pruebas, artefactos y procedencia de manera determinista.
7. El sistema produce un paquete de revisión ligado al SHA.
8. El agente interpreta el resultado y registra omisiones, límites y findings.
9. La aprobación humana ocurre separada cuando la operación lo requiere.

## Diagrama conceptual

Propietario → Bootstrap → Router/Plan → Skills originales → Agente + herramientas → Tests/CI → Evidencia/Review → Revisión humana

KGE observa el repositorio y la evidencia con lectura estática; no actúa como autoridad de escritura ni de aprobación.