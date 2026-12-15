# P.P.S — Preparación y publicación de GitHub Pages

**Actualización:** 15/12/2026  
**Repositorio:** `rc3dl/P.P.S` · rama `main`  
**HEAD verificado:** `b3f78c21e18847e82d08fd8e2deb00aa6c354694`.

## 1. Estado del candidato actual

La auditoría integral [#906](https://github.com/rc3dl/P.P.S/actions/runs/49471277527) terminó en `success` sobre el HEAD anterior. `candidate-validation` verificó el ZIP y el finalizador registró `complete_audit=true` y `candidate_eligible=true`.

| Campo | Valor |
|---|---|
| Artifact | `pps-pages-candidate-906` |
| Artifact ID | `16847412534` |
| Digest ZIP | `sha256:055af828f6e05e6b64560a6c0ba6cc86efa38cd9a5e118952bd44b513861f92c` |
| Audit run ID | `49471277527` |
| SHA candidato | `b3f78c21e18847e82d08fd8e2deb00aa6c354694` |
| Intento | 1 |

**Este candidato es técnicamente elegible, no está aprobado por el propietario y no está publicado.** No reutilices sus datos si `main` avanza: el nuevo HEAD requiere una auditoría y candidato ligados a ese SHA.

## 2. Contrato actual de deploy

El workflow `.github/workflows/deploy.yml` se inicia manualmente mediante `workflow_dispatch` y exige cuatro inputs:
1. SHA exacto de `main`;
2. ID del run de auditoría integral;
3. Artifact ID del candidato;
4. Digest SHA-256 exacto del artifact.

El job `preflight` comprueba el candidato y la procedencia sin publicar. Solo si pasa, el job `publish` vuelve a verificar el mismo ZIP y usa el Environment `github-pages`; los permisos `pages: write` e `id-token: write` están limitados a ese job. No hay despliegue automático desde el workflow de auditoría.

## 3. Controles externos que faltan por verificar

La consulta de GitHub del 15/12/2026 devuelve `main.protected=false` y ninguna regla en el endpoint de repository rulesets. La configuración de Pages y Environment no fue accesible para esta integración. Por lo tanto, antes de publicar un administrador debe confirmar:

- Settings → Pages → Source = **GitHub Actions**.
- Settings → Environments → `github-pages`: required reviewers, bypass y ramas permitidas.
- Settings → Rules / Branches: protección efectiva de `main`, checks y restricción de force-push/borrado.
- Settings → Actions: permisos globales mínimos y permisos por job.

No se debe inferir una fuente activa de Pages solo porque el repositorio tenga metadatos `has_pages`.

## 4. Publicación: condiciones previas

No ejecutar `workflow_dispatch` hasta:
- revisar el paquete GPT-6 y capturas de la misma auditoría;
- confirmar que el candidato sigue ligado al HEAD actual;
- verificar la configuración real de Pages/Environment;
- contar con autorización humana específica para publicar ese SHA y digest.

Una aprobación del candidato y una aprobación del Environment son controles distintos. Un run verde o `candidate_eligible=true` no autoriza la publicación automáticamente.

## 5. Resultado de esta actualización documental

No se ejecutó `deploy.yml`, no se llamó a acciones de upload/deploy de Pages, no se creó un deployment ni se cambiaron Settings. Este documento sustituye los estados #360–#362 como referencia operativa actual; los detalles de esos runs se conservan únicamente como historia.
