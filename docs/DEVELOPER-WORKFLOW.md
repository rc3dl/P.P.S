# P.P.S — Flujo de trabajo para desarrolladores y agentes

Esta guía describe el ciclo vigente para preparar, modificar, probar y documentar el repositorio. La instrucción explícita más reciente del propietario determina la rama de destino y el alcance; no se heredan órdenes de rama de documentos históricos.

## 1. Entorno local

- Node.js: `>=22.12.0` (CI usa Node 22).
- El repositorio versiona `package-lock.json`; instala la resolución comprometida con:

```bash
npm ci
```

En Windows PowerShell puede usarse `npm.cmd ci`.

La acción compartida `.github/actions/setup-node-deps` prepara Node 22, restaura la caché de paquetes npm y ejecuta `npm ci --no-audit --no-fund`. La caché comparte descargas, no el directorio `node_modules` entre runners aislados.

## 2. Comandos disponibles

| Comando | Qué comprueba |
|---|---|
| `npm run test:unit` | Pruebas unitarias Node de `tests/unit/*.test.js` |
| `npm run build` | Build de Vite |
| `npm run verify:quick` | Pruebas unitarias + build |
| `npm run test:e2e` | Suite Playwright Chromium de `tests/e2e/` |
| `npm run verify:app` | `verify:quick` + E2E |
| `npm run kge:test` | Pruebas del Knowledge Graph Engine |
| `npm run kge:viewer:build` | Build del viewer local KGE |
| `npm run verify:kge` | Pruebas KGE + build del viewer |
| `npm run verify:all` | Verificación de aplicación + verificación KGE |

Para cambios de interfaz, navegación, permisos o flujos del producto usa al menos `npm run verify:app`. Para cambios exclusivos de KGE usa `npm run verify:kge`. Las pruebas locales no sustituyen la revisión de evidencias de GitHub Actions.

## 3. Auditoría de GitHub Actions

Workflow principal: `.github/workflows/skills-audit.yml`.

Tiene once jobs físicos:
1. Coordinación: `audit-scope`.
2. Dominios: `security-static`, `database-contracts`, `skills-integrity`, `app-quality`, `skills-probes`, `kge-core`, `graph-explorer`.
3. Productor de apoyo: `app-build` (genera un único dist inmutable y ligado a la procedencia exacta).
4. Candidato: `candidate-validation`.
5. Cierre y consolidación: `finalize-review`.

El alias de selección `security-contracts` se expande a dos jobs físicos: `security-static` y `database-contracts`. El catálogo de recursos también puede expresar unidades lógicas de soporte, como pruebas unitarias, sin convertirlas en un job físico independiente.

### Selección de alcance

- Push a `main`: auditoría `full`.
- Push a otras ramas y PR hacia `main`: selector conservador de impacto y ejecución diagnóstica.
- `workflow_dispatch`: permite seleccionar `full` o una unidad diagnóstica con sus dependencias.

Las rutas desconocidas o un diff vacío amplían el alcance de forma conservadora. Una ejecución `impact` no produce candidato publicable. Candidate Validation requiere `full`, `main`, un evento permitido y éxito de todos los dominios y productores obligatorios.

El workflow independiente `.github/workflows/audit-workflow-lint.yml` ejecuta Actionlint cuando cambian workflows o composite actions.

## 4. Evidencia y criterios de aceptación

Una conclusión debe vincularse al repositorio, SHA, run, attempt, job productor, artifact ID, nombre y digest exactos. Distingue:
- job ejecutado de verdad;
- evidencia conservada (`carried-forward`) de un intento anterior;
- job omitido por alcance;
- artifact descargado y validado;
- candidato técnicamente elegible;
- revisión humana y aprobación de publicación.

Un hash acredita integridad del contenido, no autoría ni aprobación. `complete_audit=true` y `candidate_eligible=true` tampoco significan que el sitio se haya publicado.

## 5. Rama y límites de operación

Trabaja en la rama que el propietario haya indicado expresamente. **Para la misión documental actual, la rama de destino es `main`**. No crees ramas ni PR si la orden vigente pide trabajar directamente en `main`. No cambies de rama basándote en nombres antiguos de prompts, snapshots o informes.

No hagas merge, rebase destructivo, force-push ni eliminación de ramas. No despliegues, no cambies Settings de GitHub Pages/Environment, no escribas en Supabase remoto ni apliques migraciones sin autorización específica para esa operación.

## 6. Producto y Supabase

La CI ejecuta contratos SQL sobre PostgreSQL efímero. Eso prueba el contrato versionado, no demuestra que el proyecto Supabase remoto tenga aplicada una migración. La presencia de un archivo SQL en `supabase/migrations/` tampoco prueba que el ledger remoto lo registre.

Antes de tocar Supabase:
1. confirma el proyecto y ref exactos;
2. compara el estado remoto con los archivos de migración;
3. distingue lectura, DDL, DML y cambios de Auth/Storage;
4. no ejecutes migraciones ni reparaciones del ledger sin autorización específica.

Nunca inventes perfiles, nombres, correos, grupos o votos para resolver discrepancias.

## 7. Cierre documental

Documenta en el mismo bloque de trabajo: cambio realizado, motivo, archivos afectados, SHA, pruebas que pasaron, pruebas no ejecutadas, hallazgos abiertos y siguiente paso. No marques como validado lo que solo existe en el código o en un fixture.
