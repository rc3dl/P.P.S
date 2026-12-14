# P.P.S — inventario de recursos del pipeline

Esta es la primera línea base instrumentada. Separa la evidencia de ejecuciones anteriores de lo que la instrumentación nueva medirá automáticamente.

## Identidad de referencia

- Repositorio: \`rc3dl/P.P.S\`
- Ejecución completa: [#571](https://github.com/rc3dl/P.P.S/actions/runs/49185387531)
- SHA de referencia: \`e6b301947f491eecb81c211b8765aafe68775dfa\`
- Rama: \`fix/smart-modular-audit-efficiency\`
- Modalidad: \`impact\`; se ejecutaron las seis unidades obligatorias porque el pipeline formaba parte de los cambios.
- \`candidate-validation\`: omitida por ser una rama de trabajo y una auditoría diagnóstica.

## Preparaciones observadas

| Recurso | Consumidores | Preparaciones | Evidencia |
|---|---|---:|---|
| Dependencias npm raíz | app-quality, skills-probes, kge-core, graph-explorer | 4 | Cada runner ejecutó \`npm install\`; cada uno informó 76 paquetes y aproximadamente 5–6 s. Skills Probes informó cache hit, pero volvió a crear su propio \`node_modules\`. |
| Chromium Playwright Node | app-quality, skills-probes, graph-explorer | 3 | Cada runner descargó Chromium 159.0.8154.6 / revisión 1255 y Chrome Headless Shell. |
| Python Playwright | skills-probes | 1 | Instaló Playwright 1.65.2 y verificó que compartía el ejecutable de Chromium con Node en ese runner. |
| Snapshot actual KGE | kge-core, graph-explorer | 2 | Dos comandos construyeron el snapshot del mismo SHA. |
| Snapshot anterior KGE | kge-core | 1 | Recurso distinto, requerido por la comparación de evolución. |
| Skills verificadas | skills-integrity | 1 | Instaló diez Skills fijadas por el manifiesto y verificó sus hashes. |
| PostgreSQL 16 | security-contracts | 1 servicio | Un servicio por job, compartido por sus contratos SQL. |
| Cliente PostgreSQL | security-contracts | 1 | Instalación mediante apt. |
| Actionlint | workflow syntax diagnostics | 1 job | El workflow se disparaba también con cambios ajenos a workflows. |

### Tiempos existentes en los logs de #571

Los tiempos derivados de marcas UTC son aproximados, no mediciones normalizadas:

- app-quality: npm informó 6 s; Vite informó 1,23 s de build; E2E terminó con 53 pruebas aprobadas en 3,3 min.
- kge-core: npm informó 6 s; generó el snapshot actual y la comparación con el commit anterior.
- graph-explorer: npm informó 6 s; generó otro snapshot actual y descargó otra copia de Chromium.
- skills-probes: npm informó 5 s pese al cache hit; descargó Chromium y Headless Shell, instaló Python Playwright 1.65.2 y ejecutó las sondas del navegador.
- skills-integrity: instaló diez Skills con sus hashes y recuentos de archivos.

No se suman tiempos de jobs paralelos para inferir el ahorro del tiempo total. No se deducen bytes de red del tamaño de carpetas.

## Instrumentación añadida

\`.github/scripts/measure_resource.py\` envuelve el comando real manteniendo sus argumentos y registra un evento JSONL por runner en:

\`artifacts/job-evidence/<job>/resource-telemetry.jsonl\`

Cada evento captura identidad del repositorio y SHA fuente, run, intento, job consumidor, recurso, operación, inicio/fin UTC, duración, resultado, versiones detectables, hash de manifiestos npm, tamaños/cantidad de archivos observados y metadatos de caché/rol. También registra el commit que define el workflow activo y el SHA de su blob, separados del SHA fuente para permitir comparaciones A/B más precisas.

El JSONL queda dentro de la evidencia inmutable existente del job. No crea una vía alternativa de aprobación.

### Cómo interpretar bytes

- \`filesystem_delta_bytes\` es crecimiento o reducción observado en disco; no es tráfico de red.
- \`download_bytes\` queda en \`null\` cuando no existe un contador de tráfico fiable.
- Los artefactos GitHub conservan su tamaño y digest obtenidos de los metadatos oficiales de Actions.
- Los pasos \`setup-node\`, \`setup-python\` y la creación de servicios también se pueden contrastar con los tiempos de pasos de GitHub; el helper mide principalmente comandos ejecutados dentro del runner.

## Operaciones instrumentadas

- npm install y crecimiento de caché/ \`node_modules\`.
- Instalación de cliente PostgreSQL y ejecución de contratos SQL.
- Instalación del bundle de Skills.
- Instalación Chromium/paquetes del sistema en app-quality, skills-probes y graph-explorer.
- Instalación Python Playwright y sus sondas.
- Build de la aplicación, pruebas unitarias y E2E.
- KGE Core, generación de snapshot actual/anterior, comparación y build del visor.
- Invocación de Actionlint.

## Límites de esta fase

1. No agrupa jobs ni cambia paralelismo.
2. No crea \`package-lock.json\`; sigue siendo necesario revisarlo antes de pasar a \`npm ci\`.
3. La caché npm no convierte \`node_modules\` en un recurso compartido entre runners.
4. No se atribuyen bytes de red a los cambios de filesystem.
5. #571 precede a la instrumentación. La primera ejecución con los nuevos registros será la muestra medida y debe compararse por modalidad, SHA de código y SHA del workflow.
