# Estado externo de GitHub — P.P.S.

**Fecha de consulta:** 15/12/2026  
**Repositorio:** `rc3dl/P.P.S`  
**HEAD de `main`:** `b3f78c21e18847e82d08fd8e2deb00aa6c354694`.

## Resultados actuales

| Control | Resultado observado | Estado |
|---|---|---|
| Rama predeterminada | `main` | VERIFICADO |
| API de ramas: `main.protected` | `false` | VERIFICADO: la rama no aparece protegida por el indicador clásico |
| API de repository rulesets | `[]` | VERIFICADO: no se devolvieron rulesets del repositorio |
| Detalle de branch protection clásico | No disponible para esta integración | NO VERIFICABLE |
| Metadatos Pages | La existencia de metadatos `has_pages` no expone fuente/configuración | NO VERIFICABLE |
| Fuente de Pages | No se pudo leer la configuración administrativa | NO VERIFICABLE |
| Environment `github-pages`, reviewers y bypass | Endpoint administrativo no disponible | NO VERIFICABLE |
| Políticas de ramas de deployment | No disponibles | NO VERIFICABLE |
| Permisos globales de Actions | No disponibles | NO VERIFICABLE |

## Código versionado frente a configuración externa

El YAML de `.github/workflows/deploy.yml` sí es verificable en el repositorio:
- se activa solo mediante `workflow_dispatch`;
- exige SHA, run de auditoría, artifact ID y digest explícitos;
- separa un preflight de solo lectura del job `publish`;
- el job de publicación usa el Environment `github-pages` y permisos de Pages limitados a ese job;
- vuelve a verificar el mismo candidato después de la revisión del Environment.

Esto describe el contrato en código, **no prueba que el Environment o los reviewers estén configurados en Settings**.

## Auditoría y candidato vigente

La auditoría #906, run `49471277527`, SHA `b3f78c21e18847e82d08fd8e2deb00aa6c354694`, terminó `success` con `complete_audit=true` y `candidate_eligible=true`. El candidato `pps-pages-candidate-906` (ID `16847412534`, digest `sha256:055af828f6e05e6b64560a6c0ba6cc86efa38cd9a5e118952bd44b513861f92c`) está técnicamente verificado. No se ha ejecutado Deploy ni se afirma aprobación humana.

## Acciones de administrador pendientes

1. Aplicar una regla de protección/ruleset de `main`, con checks actuales y sin bypass accidental.
2. Confirmar Settings → Pages → Source = GitHub Actions.
3. Confirmar Environment `github-pages`, required reviewers y deployment branches.
4. Revisar permisos de Actions y del token por job.
5. Volver a consultar estas APIs después de cualquier cambio administrativo.

No se modificaron Settings, Pages, Environment, deployments ni protección de ramas durante esta revisión. La elegibilidad del candidato no reemplaza estos controles.
