# P.P.S — Matriz de auditoría histórica y funcional

**Fecha:** 13/12/2026
**Repositorio:** rc3dl/P.P.S
**Rama:** main
**SHA de código auditado:** 85925c9d03966da360f3797dc4bfad9e36e59394
**Auditoría:** #469 · run 49160099726 · intento 1 · success
**Supabase:** PPS · arkojjyaqufiztrycksl
**Publicación:** no desplegada; requiere aprobación explícita para SHA y artefacto exactos.

## Matriz

| Requisito | Estado verificado | Evidencia | Límite / siguiente paso |
|---|---|---|---|
| Acceso Student en viewport 320 px | COMPLETADO | E2E #469: 44/44; Skills webapp-testing pasó 320 px y 390 px. | Mantener regresión. |
| Hub público en tablet | COMPLETADO | Skills webapp-testing pasó 768 px; layout-adapter sin overflow horizontal. | Hallazgo hero-fill es heurístico: la siguiente sección asoma intencionalmente. |
| Perfil y acciones de Student | COMPLETADO | Suite E2E #469; mock update_own_student_profile restaurado tras #454. | Mantener cobertura. |
| Directorio de 500+ participantes | COMPLETADO (funcionalidad base) | RPC paginada; prueba transaccional de 520 filas sintéticas con páginas 50/50/20, sin solapamiento; E2E de directorio. | No confundir fixtures revertidos con datos reales. |
| Búsqueda, filtros, orden, paginación y exportación | COMPLETADO | E2E #469 y prueba sintética de 520 filas; límites de page size validados. | Mantener regresiones. |
| CSV y duplicados | COMPLETADO | Vista previa, rechazo de correo duplicado y protección de celdas/formulas CSV en pruebas. | Mantener validación de importación. |
| Roles Owner / Co-owner / Admin / Student | COMPLETADO | Flujos por rol y cinco viewports; contratos de permisos y RPC. | Sin nuevos permisos implícitos. |
| Registro Student sin aprobación manual | COMPLETADO | E2E de autoconsulta para cuenta Student sin participante; RPC valida sesión, rol, correo, cuatro nombres y grupo. | Las tres cuentas existentes deben completar sus propios datos. |
| Nombres separados y grupos A–Y/Ñ | COMPLETADO | Pruebas de registro/perfil; Ñ conservada como letra propia. | No inferir nombres ni sección. |
| Voto con comentario opcional y voto único | COMPLETADO | E2E de voto sin comentario/con comentario y duplicado; contratos SQL. | Comentarios privados. |
| Revisión Owner-only de votos | COMPLETADO | E2E y contratos de rol; private.can_cast_vote Student-only verificado en producción. | No crear votos reales para probar. |
| Ciclo de propuestas | COMPLETADO | E2E de borrador, revisión Owner, apertura y cierre. | Mantener separación entre guardar, revisar y publicar. |
| Propuesta abierta con plazo vencido | COMPLETADO | E2E de etiqueta 'Vencida · pendiente de cierre' y acción Owner-only; no se alteró la fila real. | El cierre real requiere acción del Owner. |
| Directorio administrativo seguro | COMPLETADO | RPC SECURITY INVOKER, comprobación de staff en servidor, filtros/paginación acotados; migraciones aplicadas. | Mantener pruebas RLS. |
| Privilegios públicos y guard Student de voto | COMPLETADO | Migraciones aplicadas; contratos de seguridad; consulta read-only anon EXECUTE=false y authenticated=true. | No ampliar grants sin necesidad. |
| Calidad visual y responsive | VERIFICADO CON OBSERVACIONES | Capturas 1440/1024/768/390/320; sin errores de página ni overflow horizontal. | Hallazgos heurísticos de composición no son fallos funcionales; conservar identidad aprobada. |
| Skills y análisis de diseño | COMPLETADO CON COMPATIBILIDAD PARCIAL | Skills integrity y webapp-testing pasaron; ui-ux-pro-max pasó; layout-check de design-taste no es compatible con el contrato DOM .wrap/sections[]. | Mantener la incompatibilidad documentada; no falsear como pass completo. |
| Gate de publicación | COMPLETADO EN CÓDIGO | GitHub Environment es el único gate humano; 16 pruebas de preflight, procedencia exacta SHA/run/attempt y digest. | La configuración real del Environment se verifica durante preflight; no se inició deployment. |
| Historial de auditoría modular | COMPLETADO | #263: complete_audit=true, candidate_eligible=true; 4 jobs ejecutados en intento 2 y 4 evidencias válidas conservadas del intento 1. | No afirmar que todos se reejecutaron. |
| Migraciones Supabase | PARCIAL / HISTORIAL INCOMPLETO | 22 remotas, 10 fuentes locales; 10/10 locales aparecen en ledger, 12 remotas carecen de fuente en Git. | No fabricar migraciones antiguas. |
| Preview Supabase | BLOQUEADO POR COSTO/AUTORIZACIÓN | Proyecto sin ramas Preview. | No crear rama sin autorización de coste. |
| Tres cuentas Student sin participante | BLOQUEADO POR IDENTIDAD | No hay nombres, grupo ni solicitud verificable. | El estudiante debe completar el registro; no inventar filas. |
| Grupo histórico '12' | BLOQUEADO POR AMBIGÜEDAD | Valor sin sección verificable. | Conservar hasta recibir fuente institucional. |
| Protección de contraseñas filtradas | BLOQUEADO POR PLAN | Supabase Advisor mantiene warning. | Requiere plan superior. |
| OAuth Site URL / redirect allowlist | PENDIENTE EXTERNO | No se pudo verificar el conjunto completo desde el conector. | Revisar Dashboard Supabase/Google. |
| Publicación | NO AUTORIZADA | No se ejecutó deploy. | Esperar aprobación explícita del candidato #470 exacto. |

## Ejecuciones y procedencia

- #445 · run 49146825088 · SHA b771993cce21a6f427cd394a29b43b566bd587ae: 42 E2E pasaron; evidencia histórica.
- #454 · run 49149016214 · SHA 1832178e2d5fb4c649d418d92d0923b1785173f1: 42 pasaron y 2 fallaron; se corrigieron el mock de perfil Student y el selector de propuesta vencida.
- #458 · run 49149645421 · SHA afc3a44cd0c9acfbfb59c03469d1d96785b38d4a: 44 E2E pasaron, 0 fallaron; candidato histórico.
- #263 · run 49019176189 · SHA 5831b1214d38cbc5e9ca69135a2eb383501fa487: cierre modular completo, candidato elegible en intento 2; cuatro unidades llevadas válidamente desde intento 1.
- #469 · run 49160099726 · SHA 85925c9d03966da360f3797dc4bfad9e36e59394: ocho trabajos success, 44 E2E pasaron, candidate-validation y finalize-review success; complete_audit=true y candidate_eligible=true.

## Candidato #469 (histórico tras este commit documental)

- Artefacto pps-pages-candidate-469 · ID 16695917211 · digest sha256:11d1400248fe2dc909e1974e75c428fff186c77e67cff36f7886484edacbb4ac.
- Manifest SHA-256 61d703a7250106795be56ee6dc4e634a74f9740c05b39bfef12952f1b4c39c47; review packet ID 16696006027.
- Este commit modifica documentación y mueve HEAD; #469 deja de ser candidato del HEAD. La auditoría #470 debe validar el nuevo SHA antes de solicitar aprobación.

## Salvaguardas

No se alteraron nombres, grupos, participantes ni votos para corregir problemas visuales o de prueba. Las 520 filas de volumen fueron sintéticas dentro de una transacción revertida. La revisión Supabase de esta tanda fue de solo lectura. No se desplegó.