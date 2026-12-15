# P.P.S — Estado de trabajo

**Actualización:** 15/12/2026  
**Repositorio:** [rc3dl/P.P.S](https://github.com/rc3dl/P.P.S)  
**Rama:** `main`  
**HEAD de referencia:** `b3f78c21e18847e82d08fd8e2deb00aa6c354694`

## Última auditoría integral comprobada

- Workflow: **P.P.S Skills and Quality Audit**.
- Run: [#906](https://github.com/rc3dl/P.P.S/actions/runs/49471277527) · ID `49471277527` · intento 1 · evento `push`.
- SHA evaluado: `b3f78c21e18847e82d08fd8e2deb00aa6c354694`.
- Resultado global: `success`.
- `complete_audit=true`, `candidate_eligible=true`, `diagnostic_only=false`.
- Los once jobs físicos terminaron en `success`: `audit-scope`, `security-static`, `database-contracts`, `skills-integrity`, `app-build`, `app-quality`, `skills-probes`, `kge-core`, `graph-explorer`, `candidate-validation` y `finalize-review`.
- App Quality registró cobertura visual `PASSED_CLEAN`: **68/68 escenarios**.
- El workflow de sintaxis [#387](https://github.com/rc3dl/P.P.S/actions/runs/49471277537), sobre el mismo SHA, terminó en `success`.

## Identidad del candidato de Pages

| Elemento | Identidad verificada |
|---|---|
| Artefacto candidato | `pps-pages-candidate-906` |
| Artifact ID | `16847412534` |
| Digest ZIP GitHub | `sha256:055af828f6e05e6b64560a6c0ba6cc86efa38cd9a5e118952bd44b513861f92c` |
| Productor | `candidate-validation`, job ID `152294543913`, intento 1 |
| SHA productor | `b3f78c21e18847e82d08fd8e2deb00aa6c354694` |
| Build de origen | `pps-app-dist-906-attempt-1`, ID `16847845277` |
| Digest del build | `sha256:f4a4b875ef9741570ae5cc2a82c8ac96561b93612a23e5255ac5247856fdeb59` |

Candidate Validation descargó y verificó de forma independiente el ZIP candidato y ejecutó la simulación positiva y adversarial de su contrato. **Elegible no significa aprobado por el propietario ni publicado.** No se ejecutó Deploy ni se creó un deployment en esta tarea.

## Paquetes de revisión y memoria visual

- Paquete GPT-6: `pps-gpt6-review-packet-906`, ID `16846789843`, digest `sha256:ed32070647ad9c9475bad9824dea0bc9d6ebe07f40a862ec1e09d1aa609d34ae`.
- Memoria visual: `pps-visual-baseline-memory`, ID `16847094511`, digest `sha256:625aad380ce0d23cd1f388b5b341d5ebfb19be72d438111f005d32d29fe9c129`.
- La memoria de #906 conserva 65 escenarios y 261 capturas. La compactación detectó 120 pares de escenarios cambiados, pero los 120 fueron promovidos como baselines sin conservar pares de comparación; 141 pares fueron idénticos.
- Tras verificar la memoria nueva y el paquete de revisión, la limpieza de #906 eliminó 705 artifacts visuales antiguos y conservó 1.350 artifacts no visuales. Estos números describen esa ejecución, no una política de borrado general para otros artifacts.

Los artifacts de esta ejecución indicaban expiración el 14/01/2027. La disponibilidad debe comprobarse de nuevo antes de depender de ellos.

## Estado funcional representado por el código

- Registro estudiantil directo, con identidad dividida en cuatro campos y grupo institucional A–Y incluyendo Ñ; no existe aprobación manual de cuentas.
- La papeleta Student queda pendiente al insertarse; el comentario es opcional y privado. El acceso de revisión se controla mediante permisos efectivos.
- El Owner dispone de un Centro de permisos para delegar capacidades por cuenta a Admin y Co-owner. Los permisos se aplican tanto en la interfaz como en Supabase.
- El workflow de auditoría es modular; `app-build` es productor de apoyo y Candidate Validation solo se habilita en una auditoría completa elegible de `main`.

Para los detalles del producto y de autorización, consulta [Arquitectura y permisos](../ARQUITECTURA-Y-PERMISOS.md), [Producto e implementación](../PRODUCTO-IMPLEMENTACION.md) y [Registro y revisión de votos](../REGISTRO-Y-REVISION-DE-VOTOS.md).

## Límites y pendientes reales

1. **Revisión humana:** inspeccionar el paquete GPT-6 y el candidato #906. La elegibilidad automática no sustituye esta revisión.
2. **Protección de GitHub:** la API de ramas devuelve `main.protected=false` y el endpoint de rulesets devuelve una lista vacía. No se debe describir `main` como protegido.
3. **Pages y Environment:** la integración disponible no permite confirmar la fuente de Pages ni los reviewers/bypass del Environment `github-pages`. El workflow está preparado para comprobarlos, pero su configuración externa sigue sin verificarse.
4. **Supabase remoto:** esta actualización documental no consultó el ledger ni ejecutó SQL contra el proyecto remoto. El repositorio contiene 14 archivos de migración; eso no demuestra que los 14 estén aplicados en producción.
5. **Autenticación externa:** Google OAuth, URLs de Auth, plantilla OTP/SMTP y Leaked Password Protection requieren comprobación directa en los dashboards; no se marcarán como configurados basándose solo en el código.
6. **Publicación:** no ejecutar `deploy.yml`, no crear deployments y no publicar el candidato sin autorización humana explícita para el SHA y digest exactos.

## Regla de vigencia

Los SHA, runs, artifacts y conteos de documentos históricos siguen describiendo exclusivamente sus ejecuciones de origen. Para el estado operativo más reciente, usar este documento junto con el HEAD real de `main`, el workflow y sus artifacts; nunca reciclar un resultado anterior como evidencia del HEAD nuevo.
