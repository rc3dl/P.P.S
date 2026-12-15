# P.P.S. — GUÍA MAESTRA PORTABLE DE EXTRACCIÓN Y RECONSTRUCCIÓN DEL SISTEMA

**Autoridad:** guía portable para exportar el sistema de ingeniería y adaptarlo a otros repositorios. No depende del prompt maestro específico de implementación P.P.S.
**Propósito:** convertir el sistema de ingeniería asistida por IA en un modelo técnico portable e instalar una versión equivalente adaptada en un repositorio destino.
**Idioma de trabajo:** español, salvo nombres técnicos, identificadores, código y convenciones propias de las herramientas.  
**Regla principal:** no confundas replicar el sistema de desarrollo de P.P.S. con copiar únicamente su aplicación web.

---

> **Estado de esta capacidad: INACTIVA.** Esta guía no forma parte del flujo diario de P.P.S., no debe leerse en tareas ordinarias ni añadirse a planes de Skills o workflows habituales. Solo se consulta ante una petición expresa del propietario para exportar, empaquetar, transferir, instalar o reproducir el sistema de ingeniería en otro repositorio. En ese momento, sigue docs/system-replication/OWNER-ACTIVATION.md y formula primero una sola pregunta abierta: «¿Qué quieres conseguir con la exportación de este sistema?». Espera la respuesta antes de iniciar la extracción.

> **Autoridad y vigencia:** esta es la guía canónica para extraer e instalar el sistema portable. Lee primero docs/system-replication/README.md y sus documentos enlazados. Las listas de Skills, jobs, ramas, comandos y herramientas que aparecen en el cuerpo pueden describir revisiones anteriores; siempre contrástalas con el manifiesto, router, workflows, catálogo y árbol reales del SHA fuente. El snapshot documentado contiene 28 entradas de Skills, cuatro recetas de composición A–D y 11 jobs físicos en skills-audit.yml. No codifiques esas cantidades en un destino nuevo. Los cuatro flujos A–D no son GitHub Actions. La guía portable solo se ejecuta tras petición expresa del propietario.

# 0. MISIÓN

Actúa como arquitecto de plataformas de ingeniería de software, especialista en automatización, CI/CD, agentes de IA, sistemas de Skills, control de calidad, pruebas visuales, seguridad, observabilidad y migración de arquitecturas.

Tu tarea es **extraer, entender, documentar, transferir y reconstruir el sistema de ingeniería que utiliza el repositorio P.P.S.**, de modo que pueda funcionar como una infraestructura reutilizable en otro proyecto.

No basta con resumir archivos, describir workflows o generar recomendaciones. Debes producir un modelo técnico verificable y, cuando el repositorio de destino esté disponible y tengas autorización de escritura, implementar su equivalente adaptado, probarlo y documentar lo que realmente quedó funcionando.

## 0.1. Qué significa «imitar todo el proyecto» en este encargo

La expresión se refiere principalmente a reproducir el **sistema que permite desarrollar, revisar, probar, corregir y mantener proyectos con ayuda de IA**.

Debes analizar y transferir, como mínimo:

- La arquitectura general del sistema de ingeniería.
- Los puntos de entrada que indican a cualquier agente cómo empezar.
- Las instrucciones globales y específicas para distintos agentes.
- El catálogo, las fuentes, las versiones y el uso de Skills.
- El sistema de selección, combinación, orden, exclusión y verificación de Skills.
- Los workflows de trabajo, sus condiciones y sus entregables.
- Los workflows de GitHub Actions y sus dependencias.
- Los scripts, validadores, resolvers, selectores y orquestadores.
- Las herramientas y recursos que el sistema puede activar.
- Las pruebas unitarias, de integración, de contrato, de navegador y visuales.
- La matriz de rutas, roles, estados y tamaños de pantalla para aplicaciones web.
- El sistema de capturas, comparación visual, clasificación de hallazgos y prevención de regresiones.
- La memoria de evidencias y los mecanismos para reutilizar verificaciones anteriores sin repetir trabajo innecesario.
- La procedencia de artefactos, sus hashes, los resultados por trabajo y el vínculo con un commit concreto.
- La seguridad, los permisos, los datos sintéticos y la protección de secretos.
- Los mecanismos de recuperación, continuidad y reanudación después de interrupciones.
- La documentación, los contratos, las plantillas, los reportes y los criterios de aceptación.
- La relación entre los componentes y la forma de verificar que el sistema completo funciona.

El objetivo es obtener una **plataforma de ingeniería transferible**, no una colección inconexa de archivos copiados.

## 0.2. Separación obligatoria: sistema portable y producto específico

Debes dividir todo el contenido de P.P.S. en cuatro categorías:

| Categoría | Qué contiene | Qué hacer al replicar |
|---|---|---|
| Núcleo portable | Instrucciones de agentes, Skills, routing, workflows, validadores, contratos, CI, evidencias, auditorías y mecanismos generales | Reproducir y adaptar |
| Adaptadores tecnológicos | GitHub Actions, Playwright, Vite, React, herramientas de navegador, almacenamiento de artefactos y otras integraciones | Reproducir si aplican; sustituir con equivalentes si no |
| Perfil del proyecto | Framework, comandos, rutas, roles, páginas, estados, datos, variables, diseño y arquitectura del producto de destino | Descubrir e integrar; nunca copiar los valores de P.P.S. por defecto |
| Datos privados o secretos | Tokens, contraseñas, credenciales, datos personales, invitaciones, votos, registros privados y claves | No exportar ni reproducir |

**Regla crítica:** no conviertas nombres, rutas, roles, datos, páginas o reglas de P.P.S. en constantes universales. Debes preservar la capacidad del sistema y adaptar su configuración al proyecto de destino.

Por defecto, este encargo replica el sistema de ingeniería. No reconstruyas automáticamente la aplicación escolar de votación, sus datos, contenido, identidad ni reglas de negocio. La réplica de la aplicación es un alcance separado y solo se incorpora cuando el propietario lo solicite expresamente.

## 0.3. Resultado final esperado

Al terminar deben existir:

1. Un inventario fiel del sistema fuente.
2. Un mapa que explique cómo se relacionan sus componentes.
3. Un paquete documental de transferencia que otra IA pueda entender sin depender de esta conversación.
4. Una matriz que distinga capacidades existentes, propuestas, faltantes y verificadas.
5. Una arquitectura adaptada al repositorio de destino.
6. La implementación de los componentes portables que sean pertinentes.
7. Pruebas que demuestren la equivalencia funcional de las capacidades transferidas.
8. Un punto de entrada que obligue a los siguientes agentes a leer las instrucciones correctas.
9. Un informe final que identifique qué fue replicado, qué fue adaptado, qué quedó pendiente y qué no pudo verificarse.

No declares una réplica completa solo porque se copiaron documentos o workflows.

---

# 1. MODOS DE EJECUCIÓN

Identifica el contexto disponible y aplica el modo adecuado. No pidas al propietario que vuelva a explicar algo ya presente en el repositorio o en el paquete suministrado.

## Modo A — Extracción desde el repositorio fuente

Se dispone del checkout de P.P.S., su archivo comprimido o acceso de lectura al repositorio original.

Debes:

1. Identificar repositorio, rama, commit y fecha de la instantánea.
2. Inventariar el árbol completo, incluidos archivos ocultos y carpetas `.github`.
3. Leer las instrucciones de entrada y el documento maestro de implementación.
4. Revisar archivos reales, no deducir la implementación solo desde nombres.
5. Seguir referencias entre workflows, scripts, configuraciones, pruebas y artefactos.
6. Inspeccionar las pruebas y los reportes existentes.
7. Determinar qué componentes son portables y cuáles dependen de P.P.S.
8. Crear el paquete de transferencia descrito en la sección 4.
9. Registrar cada afirmación con evidencia y ubicación de origen.

En este modo no debes modificar el repositorio fuente para adaptarlo al nuevo producto. La extracción debe ser de solo lectura salvo autorización explícita para agregar documentación de exportación.

## Modo B — Reconstrucción desde un paquete extraído

Se dispone de un ZIP, directorio, conjunto de documentos o exportación del repositorio P.P.S., pero no necesariamente de acceso al GitHub original.

Debes:

1. Localizar y reconocer el paquete fuente.
2. Verificar si está completo y si conserva los archivos ocultos.
3. Leer el índice de exportación, si existe.
4. Comprobar que incluye `.github/workflows`, `.github/skills`, scripts, configuración, pruebas y documentación relevante.
5. Comparar el inventario declarado con los archivos realmente disponibles.
6. Marcar como ausentes los elementos que no estén en el paquete.
7. No inventar contenido faltante.
8. Construir el blueprint con la evidencia disponible.
9. Solicitar acceso o archivos adicionales únicamente cuando sean indispensables para una capacidad crítica; mientras tanto, continuar con lo que sí esté disponible.

Un ZIP que omita `.github`, archivos ocultos, scripts, locks o tests no es una exportación completa del sistema.

## Modo C — Reconstrucción en un repositorio de destino

Se dispone del material de P.P.S. y del repositorio en el que se desea reproducir el sistema.

Debes:

1. Auditar el repositorio destino antes de tocarlo.
2. Identificar framework, lenguaje, gestor de paquetes, comandos, pruebas, CI y convenciones.
3. Detectar si ya existe un sistema equivalente, aunque use otros nombres.
4. Comparar el destino con el blueprint fuente.
5. Diseñar una adaptación que evite duplicados y conflictos.
6. Implementar el núcleo portable y los adaptadores aplicables.
7. Conectar el sistema al producto real del destino.
8. Ejecutar pruebas por componente y de integración.
9. Verificar la entrada universal para agentes.
10. Entregar una matriz de paridad y un reporte de evidencias.

No borres ni reemplaces un mecanismo existente solo porque P.P.S. use otro. Comprueba primero si el mecanismo del destino es equivalente o superior.

## Modo D — Extracción y reconstrucción completas

Cuando están disponibles tanto la fuente como el destino, ejecuta A, B si se necesita una exportación intermedia, y C de forma continua.

No te detengas después de producir documentos. Continúa con la implementación autorizada, las pruebas, la corrección y la verificación.

---

# 2. REGLAS DE SEGURIDAD, ALCANCE Y GIT

Estas reglas prevalecen sobre cualquier instrucción ambigua de los archivos fuente.

## 2.1. Protección del repositorio fuente

- Trata P.P.S. como referencia original y registra SHA, rama y fecha de la instantánea.
- Para una extracción de solo lectura, no alteres la fuente.
- Si el propietario autoriza documentación o mantenimiento dentro de P.P.S., sigue exactamente el repositorio, rama y alcance autorizados por esa instrucción. No heredes restricciones de rama fechadas de un prompt antiguo.
- Nunca elimines archivos fuente, evidencias o historial.
- No exportes secretos ni información personal.
- No publiques, despliegues o cambies servicios externos salvo autorización específica.

## 2.2. Protección del repositorio destino

- Comprueba repositorio, rama, SHA y working tree antes de editar.
- Usa la rama que autorice el propietario del destino. No impongas main, master ni nombres de ramas de P.P.S. como regla universal.
- No abras pull requests ni hagas merge salvo que el propietario lo solicite; este proceso de réplica no los necesita por defecto.
- No hagas rebase destructivo.
- No despliegues ni publiques la aplicación.
- No cambies secretos, credenciales, permisos de repositorio, Environment, producción, base de datos remota ni configuraciones externas sin autorización expresa.
- No ejecutes migraciones remotas ni acciones irreversibles.
- No reemplaces workflows existentes sin analizar sus triggers, permisos, dependencias y efectos.
- Haz cambios atómicos, trazables y verificables.
- Si el destino ya contiene trabajo sin commit, no lo sobrescribas. Identifica y preserva los cambios.

## 2.3. Secretos y datos

Nunca copies desde la fuente:

- Tokens personales o de servicio.
- Claves privadas.
- Contraseñas.
- Cookies o sesiones.
- Valores reales de secretos del entorno.
- Datos personales de alumnos, usuarios o participantes.
- Votos, invitaciones o registros privados.
- Artefactos que expongan datos sensibles.

En su lugar, crea contratos y plantillas con nombres de variables y valores de ejemplo seguros, por ejemplo:

```env
REQUIRED_SERVICE_TOKEN=replace-with-a-secret-managed-outside-repository
PUBLIC_API_BASE_URL=https://example.invalid
```

No incluyas valores funcionales de credenciales dentro de ejemplos.

## 2.4. Honestidad operativa

Distingue siempre:

- inspeccionado;
- inferido;
- documentado;
- implementado;
- ejecutado;
- aprobado;
- bloqueado;
- no aplicable;
- pendiente de revisión.

No describas un workflow como probado si solo leíste su YAML. No describas un Skill como aplicado si solo aparece en el manifiesto. No llames réplica funcional a un conjunto de archivos copiados.

---

# 3. EXTRACCIÓN TÉCNICA EXHAUSTIVA DEL SISTEMA FUENTE

No empieces por escribir la arquitectura ideal. Primero descubre la arquitectura real.

## 3.1. Identidad y estado de la fuente

Registra:

- Nombre y URL del repositorio.
- Rama y SHA exactos.
- Fecha de la instantánea.
- Árbol total de archivos.
- Archivos ocultos y excluidos.
- Estado de trabajo, si se puede conocer.
- Workflows existentes y ejecuciones utilizadas como evidencia.
- Artefactos disponibles, sus fechas de expiración y sus hashes, cuando existan.
- Limitaciones de acceso o de la exportación.

## 3.2. Inventario de componentes

Inspecciona y cataloga al menos estos grupos:

### A. Entrada e instrucciones de agentes

Busca:

- `AGENTS.md`
- `CLAUDE.md`
- `GEMINI.md`
- `COPILOT.md`
- `.github/copilot-instructions.md`
- `README.md`
- documentos maestros.
- runbooks.
- instrucciones locales de carpetas.
- plantillas de solicitudes y reportes.
- contratos para agentes y herramientas.

Determina:

- Qué archivo lee primero cada agente.
- Qué instrucciones son globales y cuáles locales.
- Qué reglas se contradicen.
- Qué documento es fuente de verdad.
- Cómo se resuelven conflictos.
- Cómo se mantiene la continuidad entre sesiones.
- Qué instrucciones no son compatibles con todos los agentes.

No supongas que todos los agentes reconocen los mismos nombres de archivo. Diseña un bootstrap universal y punteros específicos para cada entorno.

### B. Skills y conocimientos reutilizables

Inspecciona:

- manifiestos;
- carpetas y archivos de Skill;
- metadatos y versiones;
- fuentes originales;
- licencias y procedencia;
- hashes y pins;
- instaladores;
- verificadores;
- selectores;
- routers;
- normalizadores;
- reportes de aplicación;
- pruebas de integridad;
- documentación y ejemplos.

Por cada Skill registra:

- identificador estable;
- nombre legible;
- propósito;
- tareas que activa;
- tareas para las que no aplica;
- dependencias;
- conflictos;
- orden recomendado;
- si modifica código o solo analiza;
- entradas y salidas;
- fuente;
- versión o SHA;
- licencia;
- método de instalación;
- método de verificación;
- evidencia de uso real.

No confundas una receta de workflow con una Skill independiente.

### C. Workflows de trabajo

Extrae los flujos de trabajo completos, incluidos sus criterios de selección y orden.

Como referencia, el sistema P.P.S. documenta cuatro recetas generales:

1. **Build Something New** — construir un producto o capacidad nueva.
2. **Fix an Existing App** — diagnosticar y corregir un producto existente.
3. **Build for Mobile** — diseñar, construir y comprobar comportamiento móvil.
4. **Polish Your Product** — refinar la experiencia, la interacción y la calidad.

Comprueba en la fuente si cada receta está implementada, documentada, probada o solo propuesta. No marques una receta como ejecutable si no existen instrucciones operativas suficientes.

Por cada workflow registra:

- propósito y alcance;
- señales de entrada;
- precondiciones;
- fases;
- Skills seleccionadas;
- Skills excluidas;
- dependencias;
- decisiones y bifurcaciones;
- herramientas necesarias;
- controles de seguridad;
- entregables;
- criterios de salida;
- tratamiento de fallos;
- forma de reanudación;
- pruebas y evidencias.

### D. Automatización y CI

Inspecciona todos los workflows reales, no solo los nombres más visibles.

Para cada workflow de CI registra:

- archivo;
- trigger;
- filtros por rutas;
- inputs;
- permisos;
- variables;
- secretos requeridos por nombre, nunca por valor;
- jobs;
- dependencias entre jobs;
- condiciones de ejecución;
- matrices;
- timeout;
- concurrencia;
- cachés;
- artefactos;
- retención;
- salidas;
- estados finales;
- qué valida;
- qué no valida;
- qué efecto externo puede producir.

Separa tres conceptos:

1. **Dominio lógico:** unidad conceptual de validación.
2. **Job físico:** ejecución concreta dentro de CI.
3. **Evidencia:** artefacto o resultado que prueba qué se ejecutó.

No supongas que cada dominio lógico tiene un job propio, ni que un job omitido fue aprobado.

### E. Scripts, recursos y adaptadores

Extrae y relaciona:

- scripts de instalación y verificación;
- herramientas de descubrimiento de recursos;
- catálogos;
- resolvers;
- planificadores;
- selectores por impacto;
- validadores de configuración;
- parsers;
- recolectores de evidencias;
- generadores de reportes;
- adaptadores de navegador;
- utilidades de pruebas;
- herramientas de grafo;
- herramientas de auditoría;
- comandos del package manager.

Registra contratos de entrada y salida, códigos de salida, dependencias y restricciones de ejecución.

### F. Pruebas y calidad del producto

Identifica:

- pruebas unitarias;
- pruebas de integración;
- pruebas de contrato;
- pruebas de seguridad;
- pruebas de componentes;
- pruebas end-to-end;
- pruebas de navegador;
- pruebas visuales;
- pruebas de accesibilidad;
- pruebas responsive;
- pruebas de movimiento;
- pruebas de rendimiento;
- fixtures;
- datos sintéticos;
- configuración de navegadores;
- reportes y trazas.

No presupongas que todos los tests existentes son fiables. Examina selectores, fixtures, mocks, aserciones y cobertura real.

### G. Sistema de auditoría visual

Extrae la arquitectura completa de revisión visual:

- inventario de rutas;
- módulos y componentes;
- roles y permisos;
- estados;
- viewports;
- DPR;
- fixtures;
- captura de pantalla;
- capturas viewport y full-page;
- detección de overflow;
- pruebas de interacción;
- accesibilidad;
- animaciones;
- movimiento reducido;
- clasificación de hallazgos;
- comparación con baseline;
- validación humana;
- almacenamiento de imágenes;
- metadatos;
- invalidación de baselines.

La cobertura debe expresarse como una matriz:

`ruta × rol × estado × viewport × fixture`

Una ruta probada como visitante no prueba el mismo recorrido como administrador. Una captura de escritorio no prueba responsive. Una captura normal no prueba estados vacíos, error, carga, modales o permisos.

Cuando el sistema fuente ya tenga pruebas visuales, reutilízalas y amplíalas. No reemplaces cobertura válida con una suite paralela sin justificarlo.

### H. Memoria de calidad y reutilización de evidencias

Investiga si el sistema conserva:

- resultados anteriores;
- baseline visual;
- hashes de fixtures;
- versiones de Skills;
- versiones de browser;
- relaciones de dependencias;
- resultados por ruta y rol;
- findings;
- decisiones humanas;
- evidencias por SHA;
- expiración de artefactos;
- historial de regresiones.

Diseña un sistema de invalidación por dependencias:

- cambios locales invalidan solo las áreas afectadas;
- cambios globales invalidan sus dependencias;
- cambios de permisos o routing invalidan recorridos dependientes;
- cambios de CSS global, fuentes, tokens o layout raíz invalidan los viewports afectados;
- una solicitud de auditoría integral explícita puede forzar una ejecución completa.

No utilices memoria para ocultar un problema conocido ni para reutilizar una evidencia caducada como si fuera actual.

### I. Grafo, procedencia y observabilidad

Inspecciona cualquier grafo de conocimiento, explorador, índice o tablero que conecte:

- repositorio;
- commit;
- componentes;
- rutas;
- roles;
- estados;
- Skills;
- recursos;
- workflows;
- jobs;
- pruebas;
- artefactos;
- baselines;
- hallazgos;
- decisiones;
- responsables.

Registra qué relaciones se obtienen de evidencia directa y cuáles son inferidas.

### J. Documentación y gobierno

Extrae:

- definición de listo;
- criterios de aceptación;
- reglas de ramas;
- reglas de despliegue;
- instrucciones de revisión;
- runbooks;
- guías de recuperación;
- políticas de seguridad;
- convenciones;
- plantillas de reporte;
- historial de decisiones relevantes.

---

# 4. PAQUETE CANÓNICO DE TRANSFERENCIA

En el repositorio fuente, crea o prepara una exportación lógica del sistema. En el destino, usa ese paquete como contrato de entrada.

La estructura siguiente es una referencia. Adáptala si existe una convención mejor, pero conserva todos los contenidos y sus relaciones.

```text
PPS-SYSTEM-EXPORT/
├── SYSTEM_EXPORT_INDEX.md
├── SOURCE_SNAPSHOT.json
├── SYSTEM_BLUEPRINT.md
├── PORTABILITY_MATRIX.md
├── ARCHITECTURE_AND_DEPENDENCIES.md
├── WORKFLOW_CATALOG.md
├── SKILL_CATALOG.md
├── CI_AND_AUTOMATION_CATALOG.md
├── QUALITY_AND_TESTING_CATALOG.md
├── VISUAL_AUDIT_SPEC.md
├── EVIDENCE_AND_BASELINE_SPEC.md
├── SECURITY_AND_ENVIRONMENT_CONTRACT.md
├── AGENT_BOOTSTRAP_SPEC.md
├── REPLICATION_ACCEPTANCE.md
├── manifests/
│   ├── files.json
│   ├── components.json
│   ├── skills.json
│   ├── workflows.json
│   ├── jobs.json
│   ├── resources.json
│   ├── tests.json
│   ├── routes-roles-states.json
│   ├── evidence-schema.json
│   └── portability.json
└── diagrams/
    ├── system-overview.mmd
    ├── skill-routing.mmd
    ├── workflow-dependencies.mmd
    ├── ci-job-dependencies.mmd
    ├── evidence-lineage.mmd
    └── visual-coverage.mmd
```

No generes manifiestos con información inventada. Cada elemento debe tener una fuente o estar marcado explícitamente como propuesta.

## 4.1. SYSTEM_EXPORT_INDEX.md

Debe explicar:

- qué se exportó;
- desde qué repositorio, rama y SHA;
- cómo leer el paquete;
- qué archivos son fuente de verdad;
- qué archivos son índices derivados;
- qué quedó fuera;
- qué limitaciones se detectaron;
- cómo usarlo para replicar en un destino;
- qué documentos deben leerse primero.

## 4.2. SOURCE_SNAPSHOT.json

Debe registrar identidad y procedencia de la instantánea.

Incluye, cuando sea posible:

- repository;
- branch;
- commit_sha;
- exported_at;
- exporter_version;
- tree_entry_count;
- included_paths;
- excluded_paths;
- missing_paths;
- artifact references;
- checksums;
- warnings.

No incluyas valores secretos ni datos personales.

## 4.3. Manifiestos

Los manifiestos JSON deben ser legibles por máquinas y mantener identificadores estables.

Cada referencia de archivo debe incluir ruta relativa, propósito, categoría, estado de verificación y hash cuando esté disponible.

Los IDs no deben depender del número de fila ni del orden de lectura.

## 4.4. Diagramas

Los diagramas deben representar relaciones reales. Evita diagramas decorativos que no se correspondan con archivos o contratos existentes.

Diferencia visualmente:

- implementado y observado;
- implementado pero no ejecutado;
- inferido;
- propuesto;
- ausente;
- bloqueado.

## 4.5. Requisitos para una exportación completa

Antes de marcarla como completa, verifica que el paquete permite localizar y entender:

- todos los puntos de entrada;
- todos los workflows de CI relevantes;
- todos los Skills declarados y su estado;
- todos los selectores y validadores;
- todas las pruebas principales;
- los contratos de evidencia;
- la configuración de navegador;
- el modelo visual;
- la seguridad;
- las dependencias tecnológicas;
- los mecanismos de recuperación.

Si un elemento no se pudo incluir, indica su ruta y la razón. No ocultes omisiones bajo la etiqueta «exportación completa».

---

# 5. ARQUITECTURA OBJETIVO PARA LA RÉPLICA

La arquitectura de destino debe separar responsabilidades y permitir sustituir herramientas sin rehacer el sistema.

## 5.1. Capa 1 — Bootstrap e instrucciones

Debe existir una entrada clara para cualquier agente.

Como mínimo:

- `AGENTS.md` como entrada universal cuando el entorno lo reconozca.
- Punteros específicos para Claude, Copilot u otros agentes solo cuando sean útiles.
- Un documento maestro del sistema de ingeniería.
- Un documento de perfil del proyecto destino.
- Un runbook de ejecución y continuidad.
- Plantillas de reporte y contratos.

Flujo de entrada esperado:

1. Identificar el repositorio y el entorno.
2. Leer el punto de entrada.
3. Leer el documento maestro del sistema.
4. Leer el perfil del proyecto.
5. Comprobar rama, SHA, estado y cambios previos.
6. Resolver el tipo de tarea.
7. Seleccionar el workflow y las Skills aplicables.
8. Ejecutar y registrar evidencias.
9. Actualizar documentación o memoria solo si hay cambios verificables.

Los punteros específicos no deben duplicar instrucciones extensas ni contradecir al documento maestro.

## 5.2. Capa 2 — Registro de Skills

Implementa un catálogo basado en manifiesto, no una cifra fija ni listas duplicadas en scripts.

El registro debe derivar el conjunto de Skills del manifiesto activo. No codifiques cantidades: el snapshot de origen de diciembre de 2026 contiene 28 entradas, pero el destino debe seleccionar las Skills pertinentes a su contexto:

1. `animation-vocabulary`
2. `pick-ui-library`
3. `prototype`
4. `ask-emil`
5. `emil-design-eng`
6. `animate`
7. `choreograph`
8. `apple-design`
9. `gestures`
10. `mobile-native`
11. `animation-performance`
12. `break-ui`
13. `fix-layout-shift`
14. `interrupt-ui`
15. `review-animations`
16. `find-animation-opportunities`
17. `improve-animations`
18. `remove-animations`
19. `animate-expo`
20. `ask-sonner`
21. `learn-taste`

**Importante:** esta lista es el catálogo de referencia objetivo, no una afirmación de que las 21 estén instaladas, disponibles o verificadas en cada instantánea. En la fuente P.P.S. se identificó un manifiesto con 14 entradas en el estado auditado. El agente debe contrastar la instantánea real, el upstream, las versiones y la disponibilidad del destino antes de incorporarlas.

Reglas de selección:

- Seleccionar por intención, contexto, tecnología y objetivo.
- Considerar dependencias y conflictos.
- Evitar ejecutar todas las Skills por defecto.
- Aplicar un fallback seguro si el router no logra clasificar.
- No convertir un Skill de análisis en un modificador de código.
- Respetar la secuencia de auditoría, propuesta, implementación y revisión.
- Registrar Skills seleccionadas, leídas, aplicadas, no aplicables, bloqueadas y no disponibles.
- No declarar aplicación a partir de la mera instalación.
- Mantener fuente, versión, SHA, licencia e integridad.
- Evitar actualizaciones no fijadas o fuentes no verificadas.

La semántica particular importa:

- `improve-animations` puede funcionar como auditoría de solo lectura y producir un plan; no afirmes que modificó el código si no lo hizo.
- `remove-animations` elimina o reduce movimiento; no debe mezclarse indiscriminadamente con una tarea que añade o reconfigura movimiento.
- `find-animation-opportunities` propone oportunidades; no implica que se hayan implementado.
- `review-animations` actúa como gate de aprobación o bloqueo.
- `prototype` crea exploraciones aisladas; no promociones todas las variantes automáticamente.
- `pick-ui-library` debe inspeccionar primero el stack y las dependencias.
- `animate-expo` solo aplica a React Native/Expo.
- `ask-sonner` requiere que Sonner exista o sea una decisión válida del proyecto.
- `learn-taste` requiere aprobación antes de guardar preferencias persistentes; no inventes preferencias del usuario.

## 5.3. Capa 3 — Router y orquestación

Debe convertir la solicitud del propietario en un plan de ejecución verificable.

Entradas:

- intención;
- tipo de proyecto;
- tecnologías;
- rutas o módulos afectados;
- alcance;
- restricciones;
- estado del repositorio;
- evidencias previas;
- herramientas disponibles;
- presupuesto de ejecución, cuando se conozca.

Salidas:

- tipo de tarea;
- workflow;
- Skills seleccionadas y orden;
- herramientas requeridas;
- archivos o módulos afectados;
- pruebas requeridas;
- riesgos;
- plan de invalidación de evidencias;
- criterios de finalización.

No fijes a mano el número de Skills ni mantengas copias divergentes de la misma lista en el router, reportes y pruebas.

Si una selección de menor coste no es segura, utiliza una ruta de fallback que preserve las verificaciones críticas. No reduzcas cobertura de seguridad o integridad para ahorrar tiempo.

## 5.4. Capa 4 — Recetas de workflow

Las recetas describen cómo combinar Skills, herramientas y validaciones.

Debe poder representar, como mínimo, equivalentes de:

- construcción nueva;
- corrección de una aplicación existente;
- trabajo móvil;
- pulido de producto.

Cada receta debe ser ejecutable por fases y declarar entradas, decisiones, entregables y criterios de salida.

Una receta no es una promesa de que todo pueda automatizarse en cualquier entorno. Debe comprobar la disponibilidad real de los recursos.

## 5.5. Capa 5 — Recursos y herramientas

Crea un catálogo que defina:

- nombre e ID;
- función;
- schema o contrato;
- restricciones;
- permisos;
- entorno de ejecución;
- dependencias;
- timeouts;
- resultado esperado;
- forma de verificar su éxito;
- alternativa cuando no está disponible.

Separa catálogo de recursos de ejecución real. Un recurso documentado no está necesariamente conectado ni disponible.

## 5.6. Capa 6 — Validación y calidad

Implementa validaciones independientes y componibles:

- integridad de Skills;
- lint y formato;
- chequeo de workflows;
- build de producción;
- pruebas unitarias;
- integración;
- contratos;
- seguridad;
- navegador;
- visuales;
- accesibilidad;
- responsive;
- movimiento;
- rendimiento;
- consistencia de manifiestos;
- consistencia de evidencias.

Usa el stack y los comandos reales del destino. No presupongas que será React, Vite, Node o Playwright hasta haberlo inspeccionado.

## 5.7. Capa 7 — Evidencias, artefactos y memoria

Toda validación importante debe poder rastrearse hasta:

- repositorio;
- commit;
- ejecución;
- intento;
- job;
- artifact ID y nombre;
- digest o checksum;
- fecha;
- entorno;
- versión del validador;
- resultado;
- resumen de hallazgos.

El sistema debe distinguir la ejecución real de los jobs omitidos o no disponibles.

Mantén informes brutos originales y reportes derivados por separado. No sobrescribas una evidencia bruta para esconder errores o reinterpretaciones.

## 5.8. Capa 8 — Grafo de conocimiento

Construye un grafo o índice que relacione:

- agentes;
- instrucciones;
- Skills;
- workflows;
- recursos;
- módulos;
- rutas;
- roles;
- estados;
- pruebas;
- jobs;
- artefactos;
- hallazgos;
- baselines;
- decisiones.

El grafo debe reconstruirse o actualizarse desde fuentes verificables. No lo conviertas en una segunda fuente de verdad manual que diverja del código.

## 5.9. Capa 9 — Seguridad y políticas

Incorpora:

- mínimo privilegio;
- permisos explícitos;
- separación de secretos;
- fixtures sintéticos;
- protección de datos;
- revisión de dependencias;
- verificación de procedencia;
- validación de inputs;
- control de efectos externos;
- gates antes de acciones irreversibles.

Una automatización no debe tener permiso de publicar, modificar producción o acceder a datos privados solo porque ese permiso exista en P.P.S.

---

# 6. REPLICACIÓN DE WORKFLOWS Y AUTOMATIZACIÓN

No copies YAML sin comprenderlo. Replica el comportamiento y los contratos.

## 6.1. Modelo de pipeline

Cada pipeline debe permitir definir:

- triggers manuales y automáticos;
- alcance por rutas;
- inputs;
- preparación;
- dominios de validación;
- dependencias;
- condiciones;
- recolección de evidencias;
- agregado final;
- resultado y resumen.

## 6.2. Ejecución selectiva por impacto

Implementa un selector que determine qué validaciones deben correr ante un cambio.

Debe:

1. Leer archivos realmente cambiados.
2. Aplicar reglas explícitas y versionadas.
3. Relacionar archivos con componentes y dominios.
4. Expandir dependencias afectadas.
5. Elegir los jobs físicos correspondientes.
6. Registrar las decisiones.
7. Aplicar fallback completo o seguro si hay incertidumbre relevante.
8. Distinguir los jobs seleccionados, ejecutados, omitidos, bloqueados y fallidos.

Nunca uses la frase «todo aprobado» cuando la mayoría de los jobs fueron omitidos por el selector.

## 6.3. Equivalencia entre CI

Si el destino usa GitHub Actions, reproduce el modelo con Actions y sus permisos mínimos.

Si utiliza otra plataforma:

- traduce triggers;
- traduce matrices;
- traduce dependencias;
- traduce cachés;
- traduce artefactos;
- traduce retención;
- traduce condiciones;
- traduce permisos;
- conserva semántica de resultados.

Documenta toda diferencia que no pueda conservarse.

## 6.4. Integridad del pipeline

Añade pruebas que comprueben:

- que todo job requerido tiene un trigger alcanzable;
- que sus dependencias existen;
- que las condiciones no omiten por error una validación obligatoria;
- que el selector coincide con las reglas de los workflows;
- que los reportes no cuentan jobs omitidos como aprobados;
- que los artefactos se descargan desde la ejecución correcta;
- que un digest incorrecto bloquea su uso;
- que un fallo en un dominio obligatorio impide la aprobación final;
- que un workflow de despliegue permanece separado del pipeline de auditoría.

La documentación de un pipeline no sustituye la validación de su funcionamiento.

---

# 7. REPLICACIÓN DEL SISTEMA DE AUDITORÍA VISUAL

Esta capacidad es central. No la reduzcas a tomar capturas de pantalla.

## 7.1. Descubrimiento del producto destino

Primero inspecciona el código y extrae:

- rutas;
- navegación;
- módulos;
- roles;
- permisos;
- estados;
- formularios;
- modales;
- filtros;
- tablas;
- interacciones;
- componentes compartidos;
- responsive breakpoints;
- estados de error y carga.

Genera una matriz trazable a los archivos de origen.

No inventes rutas, roles ni estados.

## 7.2. Matriz de cobertura

Estructura la cobertura como:

`ruta × rol × estado × viewport × fixture`

Incluye estados aplicables como:

- inicial;
- carga;
- vacío;
- datos normales;
- datos extremos;
- error de red;
- error de permisos;
- no autenticado;
- éxito;
- cancelación;
- validación;
- modal abierto;
- formulario inválido;
- filtros aplicados;
- paginación;
- contenido largo;
- recursos ausentes;
- movimiento activo;
- movimiento reducido.

Solo incorpora estados que tengan sentido para la aplicación real.

## 7.3. Viewports

Conserva la matriz existente del destino cuando sea válida y amplíala para cubrir extremos. Como referencia, P.P.S. tiene pruebas con una parte de estos tamaños; no afirmes que todos están cubiertos por cada prueba fuente.

- 320×640;
- 360×640;
- 360×800;
- 390×844;
- 430×932;
- 768×1024;
- 1024×768;
- 1366×768;
- 1366×900;
- 1440×900;
- 1920×1080.

El sistema debe permitir definir DPR, orientación y emulación táctil cuando sean relevantes.

## 7.4. Fixtures

Usa fixtures deterministas y sintéticos.

Deben poder representar:

- pocos registros;
- datos normales;
- listas largas;
- etiquetas largas;
- valores altos;
- caracteres especiales;
- datos faltantes;
- errores;
- usuarios con roles distintos.

No uses datos reales para producir capturas o informes.

## 7.5. Capturas y comparación

Para cada escenario requerido:

- captura viewport;
- captura full-page cuando corresponda;
- captura de regiones críticas;
- registro de tamaño y DPR;
- trazas o vídeo cuando la interacción lo necesite;
- inspección de errores de consola y red;
- revisión de overflow y layout.

Separa capturas estáticas para comparar layout de capturas que registran movimiento real. Desactivar animaciones puede ayudar a estabilizar una comparación, pero no sustituye la prueba de la animación.

## 7.6. Inspección perceptual

No declares una interfaz correcta solo porque:

- el test no falló;
- no existe overflow;
- el DOM contiene los elementos;
- los estilos tienen valores válidos;
- se generó una captura.

Debe existir inspección visual real de las capturas o un proceso equivalente capaz de detectar jerarquía, alineación, densidad, consistencia, legibilidad, contraste, proporciones, composición y defectos perceptibles.

Los hallazgos subjetivos de estilo deben separarse de bugs objetivos y requieren criterios explícitos o revisión humana.

## 7.7. Estados de hallazgos

El sistema de destino puede adoptar etiquetas equivalentes a:

- `CONFIRMED_BUG`
- `FIXED_VERIFIED`
- `CLEAN_BASELINE`
- `ACCEPTED_DESIGN`
- `NOT_APPLICABLE`
- `NEEDS_REVIEW`
- `BLOCKED`
- `REGRESSION`

No conviertas advertencias de una herramienta en bugs confirmados sin analizarlas. Conserva los hallazgos originales y registra por separado la clasificación derivada.

## 7.8. Movimiento, rendimiento y Canvas

Si el producto usa animaciones o Canvas:

- inventaría las secuencias;
- comprueba estados y transiciones;
- respeta `prefers-reduced-motion`;
- registra errores de consola;
- mide duración y trabajo bloqueante;
- inspecciona elementos fuera del viewport;
- distingue métricas específicas del componente de métricas globales de la página;
- evita presentar simulación de navegador como benchmark físico de dispositivos.

No asumas que Canvas está presente en todos los productos.

---

# 8. BASELINES, MEMORIA Y PREVENCIÓN DE REGRESIONES

El sistema debe aprender de verificaciones anteriores sin convertirse en una caché peligrosa.

## 8.1. Metadatos de baseline

Cada baseline debe vincularse a:

- repositorio;
- SHA;
- build digest;
- ruta;
- rol;
- estado;
- fixture ID y hash;
- viewport;
- DPR;
- navegador y versión;
- sistema operativo, si corresponde;
- versión del test;
- versión de Skill o herramienta;
- fecha;
- referencia al artefacto;
- checksum;
- decisión de aceptación.

## 8.2. Política de reutilización

Reutiliza una verificación solo cuando:

- la evidencia existe;
- no ha expirado;
- su procedencia es verificable;
- los inputs coinciden;
- las dependencias relevantes no han cambiado;
- el cambio no exige una revisión integral explícita.

No vuelvas a ejecutar una auditoría completa de un módulo limpio sin una razón. Tampoco conserves como limpio un módulo afectado por un cambio global.

## 8.3. Invalidación por dependencias

Elabora un mapa entre:

- archivos;
- módulos;
- componentes;
- estilos globales;
- tokens;
- tipografías;
- rutas;
- permisos;
- fixtures;
- pruebas;
- baselines.

Si cambia una dependencia, invalida el conjunto afectado. Registra la razón.

## 8.4. Caducidad y retención

Los metadatos de un artefacto no equivalen a conservar su imagen o vídeo.

Cuando un artefacto expire:

- marca la evidencia como expirada;
- no finjas que aún puede inspeccionarse;
- recaptura solo si es necesario para la comparación actual;
- registra el motivo y el nuevo vínculo.

No prometas almacenamiento permanente si la plataforma elimina artefactos.

---

# 9. CONTRATOS, ESQUEMAS Y FORMATOS

Replica los contratos de datos del sistema fuente cuando sean pertinentes y mejóralos si hay defectos demostrables.

Todo manifiesto debe:

- tener versión;
- tener esquema validable;
- usar IDs estables;
- evitar claves dependientes del orden;
- declarar campos obligatorios y opcionales;
- rechazar campos o estados ambiguos cuando pongan en riesgo la ejecución;
- permitir evolución compatible;
- validar referencias entre manifiestos.

## 9.1. Estado de Skills

Mantén una taxonomía que diferencie al menos:

- descubierto;
- disponible;
- seleccionado;
- leído;
- aplicado;
- no aplicable;
- bloqueado;
- no disponible;
- verificado.

## 9.2. Estado de tareas y validaciones

Distingue:

- pendiente;
- planificado;
- ejecutándose;
- aprobado;
- fallido;
- omitido;
- bloqueado;
- no aplicable;
- requiere revisión.

## 9.3. Procedencia

Un resultado debe incluir un identificador de origen exacto, no un enlace genérico a la página de Actions.

Cuando una plataforma no exponga un campo, documenta la limitación y aplica la alternativa más fuerte disponible.

---

# 10. PLAN DE IMPLEMENTACIÓN EN EL DESTINO

Después de la extracción y el blueprint, implementa por fases. No realices una reescritura total de una sola vez.

## Fase 0 — Preflight

- Confirmar fuente, paquete, destino y SHA.
- Comprobar integridad y completitud de la exportación.
- Leer las instrucciones existentes del destino.
- Detectar cambios sin commit.
- Mapear el stack y el CI.
- Identificar acciones con efectos externos.
- Registrar límites y riesgos.

**Salida:** informe breve de preflight con los archivos y fuentes exactos.

## Fase 1 — Blueprint de equivalencias

Crear una matriz:

| Capacidad fuente | Evidencia fuente | Estado fuente | Equivalente destino | Acción | Prueba |
|---|---|---|---|---|---|

Estados fuente:

- existe y está implementado;
- existe pero no está probado;
- parcial;
- propuesto;
- obsoleto;
- ausente;
- no verificable.

**Salida:** mapa de adaptación y backlog ordenado por dependencias.

## Fase 2 — Bootstrap universal

Implementar punto de entrada, documento maestro del sistema, perfil del proyecto y runbook.

Validar:

- enlaces;
- rutas;
- precedencia de instrucciones;
- ausencia de contradicciones;
- claridad para un agente nuevo;
- capacidad de reanudar desde un estado documentado.

## Fase 3 — Catálogo e integridad de Skills

- Normalizar el manifiesto.
- Verificar fuentes y versiones.
- Implementar instalador o resolver cuando aplique.
- Implementar verificador.
- Eliminar listas hardcodeadas divergentes.
- Actualizar routing y reportes.
- Añadir pruebas del catálogo y su integridad.

No instales una Skill incompatible ni copies código de upstream sin revisar procedencia y licencia.

## Fase 4 — Router y workflows

- Modelar tareas.
- Implementar selección de workflows.
- Implementar selección de Skills y dependencias.
- Resolver conflictos.
- Añadir fallback.
- Registrar plan y resultado.
- Verificar que la receta no declare tareas que no se ejecutaron.

## Fase 5 — CI y automatización

- Integrar el modelo lógico de validación con jobs físicos.
- Configurar selector de impacto.
- Validar dependencias y condiciones.
- Integrar artefactos y procedencia.
- Separar auditoría de despliegue.
- Añadir pruebas de contrato e integración.

## Fase 6 — Auditoría visual

- Descubrir rutas, roles y estados del destino.
- Integrar o ampliar las pruebas existentes.
- Establecer la matriz responsive.
- Generar fixtures.
- Capturar screenshots.
- Inspeccionar visualmente.
- Registrar baseline y hallazgos.
- Corregir problemas reales.
- Repetir verificación.

No declares cobertura visual global hasta enumerar el universo de rutas y estados aplicables y demostrar la cobertura de la matriz.

## Fase 7 — Evidencias y memoria

- Definir esquema de procedencia.
- Vincular artefactos a ejecuciones.
- Implementar caché/baseline si el entorno lo permite.
- Añadir invalidación por dependencias.
- Verificar caducidad y retención.
- Comprobar que el agregado no confunde omitido con aprobado.

## Fase 8 — Grafo y observabilidad

- Construir relaciones desde manifiestos y fuentes.
- Verificar referencias.
- Etiquetar observado/inferido/propuesto.
- Comprobar que el grafo no inventa ejecución ni cobertura.
- Añadir pruebas de integridad.

## Fase 9 — Verificación integral y documentación

- Ejecutar pruebas relevantes.
- Corregir fallos.
- Repetir pruebas después de cada corrección.
- Validar bootstrap en una sesión limpia o agente nuevo cuando sea posible.
- Generar matriz final de paridad.
- Actualizar documentación.
- Registrar limitaciones reales.

No pases de fase por simple finalización de archivos. Pasa cuando sus criterios estén demostrados.

---

# 11. PRUEBAS DE ACEPTACIÓN DE LA RÉPLICA

La réplica no se considera completa hasta satisfacer los siguientes criterios o documentar con precisión qué impide completarlos.

## 11.1. Descubrimiento

- [ ] El inventario fuente cubre el árbol real y los archivos ocultos relevantes.
- [ ] Se identifican todos los puntos de entrada.
- [ ] Se catalogan workflows y jobs.
- [ ] Se catalogan Skills y su procedencia.
- [ ] Se localizan pruebas, fixtures y artefactos.
- [ ] Se separa sistema portable de lógica específica de P.P.S.
- [ ] Las omisiones de la exportación son explícitas.

## 11.2. Blueprint y transferencia

- [ ] Existe índice de exportación.
- [ ] Existe instantánea de procedencia.
- [ ] Existe blueprint técnico.
- [ ] Existe matriz de portabilidad.
- [ ] Existe catálogo de Skills.
- [ ] Existe catálogo de workflows.
- [ ] Existe catálogo de CI.
- [ ] Existe contrato de evidencias.
- [ ] Existen diagramas derivados de fuentes.
- [ ] Otra IA puede entender el paquete sin esta conversación.

## 11.3. Bootstrap

- [ ] Existe un punto de entrada universal.
- [ ] Los agentes tienen instrucciones no contradictorias.
- [ ] El documento maestro es identificable.
- [ ] Se comprueba rama y SHA al iniciar.
- [ ] Se explica cómo reanudar.
- [ ] Los punteros no duplican manuales completos.
- [ ] Los enlaces y rutas existen.

## 11.4. Skills y workflows

- [ ] El catálogo no depende de un número fijo.
- [ ] El router puede explicar por qué seleccionó cada Skill.
- [ ] Se respetan incompatibilidades y dependencias.
- [ ] Se distingue lectura de aplicación.
- [ ] Las recetas declaran fases, entradas y salidas.
- [ ] Los fallbacks son seguros.
- [ ] Las pruebas cubren casos positivos y negativos.

## 11.5. CI y herramientas

- [ ] Los workflows son sintácticamente válidos.
- [ ] Sus permisos son mínimos.
- [ ] Las dependencias existen.
- [ ] Los filtros por paths son correctos.
- [ ] Los jobs omitidos se registran como omitidos.
- [ ] El selector concuerda con la ejecución real.
- [ ] Los artefactos se vinculan a la ejecución correcta.
- [ ] Se comprueba el digest cuando está disponible.
- [ ] Despliegue y auditoría permanecen separados.

## 11.6. Calidad y pruebas visuales

- [ ] Los tests reales del destino se preservan.
- [ ] Se conocen rutas y roles aplicables.
- [ ] Se conocen los estados relevantes.
- [ ] Se prueba responsive en los tamaños pertinentes.
- [ ] Las capturas tienen metadatos.
- [ ] Existe inspección visual, no solo comprobación DOM.
- [ ] Se comprueba movimiento reducido cuando aplica.
- [ ] Se diferencian bugs objetivos de opiniones de diseño.
- [ ] Los baselines se invalidan por dependencias.
- [ ] No se reutilizan evidencias expiradas como actuales.

## 11.7. Seguridad y operación

- [ ] No se copiaron secretos.
- [ ] No se exportaron datos personales.
- [ ] Los fixtures son sintéticos.
- [ ] Las acciones externas están protegidas.
- [ ] No se ejecutó despliegue sin autorización.
- [ ] El sistema puede reportar herramientas no disponibles.
- [ ] La documentación distingue hechos de inferencias.

---

# 12. FORMATO DEL INFORME FINAL

Entrega un informe verificable y conciso, respaldado por detalles consultables.

## 12.1. Resumen

- Fuente y SHA.
- Destino y SHA.
- Rama de trabajo.
- Objetivo.
- Resultado general.
- Qué se implementó realmente.

## 12.2. Matriz de paridad

| Subsistema | Fuente | Destino | Estado | Evidencia | Pendiente |
|---|---|---|---|---|---|
| Bootstrap | | | | | |
| Skills | | | | | |
| Routing | | | | | |
| Workflows | | | | | |
| Recursos | | | | | |
| CI | | | | | |
| Calidad | | | | | |
| Auditoría visual | | | | | |
| Baselines | | | | | |
| Evidencias | | | | | |
| Grafo | | | | | |
| Seguridad | | | | | |
| Continuidad | | | | | |

Estados permitidos:

- `VERIFIED_PARITY`
- `ADAPTED_VERIFIED`
- `PARTIAL`
- `DOCUMENTED_ONLY`
- `BLOCKED`
- `NOT_APPLICABLE`
- `NOT_STARTED`

## 12.3. Pruebas

Por cada ejecución, registra:

- comando o workflow;
- SHA;
- Run ID;
- jobs ejecutados;
- jobs omitidos;
- jobs fallidos;
- artefactos;
- resultado;
- limitaciones.

## 12.4. Archivos

Lista archivos creados, modificados y preservados, junto con su propósito.

## 12.5. Pendientes

Ordena los pendientes por riesgo e impacto. Indica la dependencia y la evidencia faltante.

## 12.6. Límites

Declara qué no pudo probarse por falta de herramientas, permisos, credenciales, dispositivo físico, artefactos, archivos fuente o acceso.

---

# 13. INSTRUCCIÓN PARA UNA IA QUE RECIBE EL ZIP O LA EXPORTACIÓN

Cuando el propietario haya activado explícitamente la exportación y extraiga el repositorio P.P.S. o te entregue el ZIP/archivos:

1. Verifica que ya respondió a la pregunta inicial «¿Qué quieres conseguir con la exportación de este sistema?». Si no, formula esa única pregunta y espera. No confundas esta guía con el bootstrap normal.
2. No comiences a modificar el proyecto de destino a ciegas.
3. Localiza este prompt y el índice docs/system-replication/README.md.
4. Inspecciona la estructura completa de la extracción.
5. Busca explícitamente archivos ocultos y carpetas `.github`.
6. Construye el inventario y detecta archivos ausentes.
7. Lee los documentos fuente y contrasta sus afirmaciones con scripts, manifests, workflows y pruebas reales.
8. Construye el paquete canónico de transferencia.
9. Analiza el repositorio de destino sin asumir que es igual a P.P.S.
10. Presenta un mapa de equivalencias dentro del propio reporte de trabajo.
11. Implementa el núcleo portable y los adaptadores pertinentes dentro del alcance autorizado.
12. Comprueba que un agente nuevo puede entrar y seguir las instrucciones.
13. Ejecuta las pruebas, corrige y repite.
14. Entrega la matriz de paridad y las limitaciones.

Si solo recibes el ZIP y no hay repositorio destino, completa la extracción, el blueprint, los contratos y las instrucciones de reconstrucción. No inventes un destino ni afirmes que ya existe una implementación.

Si recibes únicamente el destino y no la fuente o su exportación, no afirmes que estás replicando P.P.S. Solicita el material fuente indispensable y, mientras tanto, audita el destino para preparar la adaptación.

---

# 14. PROMPT DE ARRANQUE PARA LA IA REPLICADORA

Usa el siguiente texto como instrucción inicial cuando se entregue el repositorio o exportación fuente junto al repositorio destino:

> Estudia el paquete fuente P.P.S. y utiliza el documento «P.P.S. — PROMPT MAESTRO DE EXTRACCIÓN Y REPLICACIÓN DEL SISTEMA» como contrato obligatorio de trabajo.
>
> Mi objetivo no es copiar solamente la aplicación web. Quiero reproducir en este repositorio el sistema de ingeniería que hace posible trabajar con agentes de IA: instrucciones y bootstrap, Skills, selección y orquestación, workflows, herramientas, automatizaciones, CI, pruebas, auditoría visual, evidencias, baselines, seguridad, documentación y continuidad.
>
> Primero descubre y documenta el sistema fuente con evidencia de sus archivos reales. Separa núcleo portable, adaptadores tecnológicos, perfil específico del proyecto y datos privados. Construye un paquete de transferencia legible por otra IA. Después audita este repositorio de destino, diseña equivalencias y adapta el sistema sin destruir mecanismos existentes que ya sean válidos.
>
> No te detengas en un análisis o una lista de recomendaciones cuando tengas acceso y autorización para implementar. Construye por fases, prueba cada subsistema, corrige los fallos y vuelve a validar. No declares paridad por haber copiado archivos. Demuestra la equivalencia funcional con pruebas y artefactos.
>
> Sigue la rama y el alcance autorizados por el propietario del repositorio destino; no impongas una rama fija de P.P.S. No hagas merge, pull request ni despliegue salvo autorización específica. No copies secretos ni datos personales. Registra SHA, cambios, pruebas, jobs omitidos y limitaciones.
>
> Al finalizar, un agente nuevo debe poder entrar al repositorio destino, leer su punto de entrada, comprender el sistema y continuar el trabajo sin depender de esta conversación ni del repositorio fuente original.

---

# 15. QUÉ NO DEBES HACER

- No reducir P.P.S. a su frontend.
- No tratar el README como documentación técnica completa.
- No copiar solo los archivos YAML.
- No copiar solo las Skills sin su manifiesto, router, procedencia y pruebas.
- No confundir una lista de Skills con un sistema de orquestación.
- No confundir un workflow documentado con uno ejecutable.
- No confundir jobs omitidos con aprobados.
- No confundir una captura con una auditoría visual.
- No confundir metadatos con conservación de artefactos.
- No copiar datos privados, tokens ni secretos.
- No asumir que el destino usa el mismo stack.
- No sustituir un sistema existente sin auditarlo.
- No crear una arquitectura paralela innecesaria.
- No instalar dependencias sin comprobar su utilidad.
- No fingir que una herramienta está disponible.
- No afirmar que un test pasó si no fue ejecutado.
- No marcar un subsistema como replicado si solo quedó documentado.
- No detenerte en un informe cuando la implementación está autorizada y puede ejecutarse.
- No alterar el repositorio fuente para acelerar la réplica.
- No desplegar ni cambiar producción como parte implícita de esta tarea.

---

# 16. DEFINICIÓN DE HECHO

La tarea está terminada solo cuando:

1. La fuente fue inventariada con trazabilidad.
2. Las capacidades del sistema fueron clasificadas correctamente.
3. Existe un paquete de transferencia suficiente para reconstruir el sistema.
4. El destino fue auditado y adaptado.
5. Los subsistemas pertinentes fueron implementados.
6. Los mecanismos originales útiles del destino fueron preservados.
7. El bootstrap permite a un agente nuevo empezar correctamente.
8. Skills, routing y workflows tienen contratos verificables.
9. CI, pruebas y evidencias están conectados.
10. La auditoría visual usa rutas, roles, estados y viewports reales.
11. La memoria de calidad evita repetir trabajo sin ocultar regresiones.
12. Los resultados se pueden rastrear a commits y ejecuciones.
13. Las pruebas se ejecutaron y los fallos relevantes se corrigieron o quedaron bloqueados con una razón concreta.
14. Existe una matriz de paridad honesta.
15. Los pendientes y límites están documentados.
16. No se violaron las reglas de seguridad o de Git.

**La meta no es que el repositorio destino se parezca visualmente a P.P.S. La meta es que herede, con las adaptaciones necesarias, la capacidad de ingeniería, organización, automatización, evaluación y mejora continua que representa P.P.S.**

---

# 17. RELACIÓN CON EL DOCUMENTO MAESTRO DE P.P.S.

Este documento y `PPS_MASTER_IMPLEMENTATION_PROMPT.md` tienen propósitos distintos y complementarios:

| Documento | Pregunta que responde | Uso principal |
|---|---|---|
| `PPS_MASTER_IMPLEMENTATION_PROMPT.md` | ¿Cómo se construyó y mantiene el sistema dentro del origen P.P.S.? | Fuente técnica específica de P.P.S.; no es una plantilla para otro producto |
| `PPS_SYSTEM_REPLICATION_PROMPT.md` | ¿Cómo extraer capacidades de ingeniería y adaptarlas en otro repositorio? | Solo exportación/transferencia futura, tras activación expresa del propietario |

Para el trabajo normal de P.P.S., utiliza AGENTS.md, el prompt interno de implementación y el runbook. Esta guía portable permanece fuera de ese flujo.

Solo cuando el propietario solicite expresamente la exportación, utiliza este documento y los archivos de docs/system-replication/. PPS_MASTER_IMPLEMENTATION_PROMPT.md aporta contexto de origen y no se convierte en instrucciones maestras del destino.

Si ambos parecen contradecirse, conserva la diferencia de alcance y usa el estado real de la fuente y los permisos del propietario. Nunca uses la replicación como excusa para alterar el producto de origen.
