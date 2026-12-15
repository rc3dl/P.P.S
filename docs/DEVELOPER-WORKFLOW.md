# P.P.S — flujo de trabajo para desarrolladores

Esta guía define el ciclo habitual para trabajar en P.P.S sin lanzar más validaciones de las necesarias ni rebajar los controles que protegen los datos y la publicación.

## 1. Preparar el entorno

Usa Node.js 22 (la versión validada en CI) y, desde la raíz del repositorio, instala las dependencias de forma reproducible:

```bash
npm ci --no-audit --no-fund
```

En Windows PowerShell también puedes ejecutar el comando con `npm.cmd`:

```powershell
npm.cmd ci --no-audit --no-fund
```

El repositorio mantiene un `package-lock.json` raíz versionado. `npm ci` instala exactamente el árbol bloqueado y falla si el manifiesto y el lockfile no coinciden; no lo sustituyas por `npm install` durante las verificaciones reproducibles.

## 2. Comprobación rápida durante el trabajo

Antes de subir cambios de lógica o interfaz, ejecuta:

```bash
npm run verify:quick
```

Este comando ejecuta todas las pruebas unitarias y construye la aplicación. Es el ciclo corto recomendado para cambios pequeños.

Cuando se modifique navegación, autenticación, permisos, flujos de estudiantes, pantallas públicas o módulos administrativos:

```bash
npm run verify:app
```

Incluye la comprobación rápida y la suite E2E de Chromium. Para cambios del motor de grafos o del Explorador:

```bash
npm run verify:kge
```

Para una revisión local más amplia antes de cerrar un bloque:

```bash
npm run verify:all
```

La comprobación local no sustituye la suite de Skills, los contratos de procedencia, las pruebas del gate ni la revisión de evidencias generadas por GitHub Actions.

## 3. Cómo decide CI qué ejecutar

Los pushes a ramas de trabajo y los PR usan el selector de impacto. El selector compara los archivos modificados y añade los prerrequisitos de cada unidad:

- Aplicación, estilos y recursos públicos: calidad de la aplicación y las sondas visuales que dependen de ella.
- Migraciones y contratos Supabase: contratos de seguridad y calidad de la aplicación.
- KGE: motor y/o Explorador según los archivos que hayan cambiado.
- Skills: integridad y sondas correspondientes.
- Workflows, acciones, procedencia, artefactos y contratos de evidencia: las seis unidades obligatorias.

Una ruta desconocida o un diff vacío activa el alcance completo. No se excluyen archivos por intuición.

Los cambios normales de una rama no necesitan ejecutar manualmente una auditoría completa en cada commit. Conviene agrupar un bloque coherente, usar las comprobaciones locales adecuadas y dejar que CI haga la selección por impacto.

## 4. Cierre integral

La auditoría completa de los seis módulos es obligatoria cuando se valida el flujo de CI, cuando el trabajo está listo para revisión final y en el gate de `main`. Las ejecuciones parciales son diagnósticas: no producen un candidato publicable.

Una auditoría completa debe terminar en un mismo SHA y sus evidencias deben corresponder exactamente a ese SHA, run, intento, job, artifact ID y digest. No se deben mezclar resultados de commits anteriores.

## 5. Reglas de seguridad y publicación

- Trabaja únicamente en la rama autorizada para la tarea; no uses `main` como rama de experimentación.
- No crees Pull Requests, no hagas merge, no cambies Pages ni despliegues salvo autorización explícita para esa operación concreta.
- No desactives pruebas para hacer pasar la auditoría. Corrige el defecto o demuestra que la prueba está modelando mal el comportamiento.
- No ejecutes migraciones Supabase contra el proyecto remoto ni modifiques Auth, RLS o datos reales. Usa los contratos y fixtures sobre PostgreSQL efímero.
- No publiques ni ejecutes el workflow de Deploy sin aprobación explícita para el SHA y el artefacto candidatos exactos.
- Una compilación correcta no equivale a una validación visual, y un workflow exitoso no sustituye la revisión semántica de capturas e informes.

## 6. Diagnóstico cuando algo falla

Empieza por el primer job fallido y su SHA exacto. Separa estos casos:

1. Defecto de la aplicación.
2. Defecto de la prueba o de su simulador.
3. Defecto del selector de impacto.
4. Defecto del propio pipeline, la procedencia o la recolección de evidencias.

Cuando falle una prueba E2E, inspecciona su captura, contexto y trace. No aumentes timeouts ni marques la prueba como flaky sin encontrar una causa. Tras la corrección, ejecuta primero la prueba afectada; después, la suite del dominio y finalmente la auditoría completa que corresponda.

El objetivo es que cada ciclo sea más corto para el trabajo cotidiano y más riguroso para la validación final.
