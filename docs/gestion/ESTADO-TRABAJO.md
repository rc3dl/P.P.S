# P.P.S — Estado de trabajo

**Actualización:** 13/12/2026
**Repositorio:** rc3dl/P.P.S
**Rama:** main
**SHA de código auditado:** 85925c9d03966da360f3797dc4bfad9e36e59394
**Auditoría:** #469 · run 49160099726 · intento 1 · resultado success
**Supabase autorizado:** PPS · arkojjyaqufiztrycksl · https://arkojjyaqufiztrycksl.supabase.co

## Instrucción y límites vigentes

Se conserva el prompt maestro V3; este estado no lo sustituye. Continuar en main, sin ramas ni PR, no reiniciar tareas completadas, no debilitar pruebas ni inventar identidades. No desplegar. Toda aprobación de publicación debe corresponder al SHA y artefacto exactos.

## Cierre de la auditoría modular

- La ejecución #263 (run 49019176189), SHA 5831b1214d38cbc5e9ca69135a2eb383501fa487, terminó con complete_audit=true y candidate_eligible=true en el intento 2.
- Su índice de evidencia registra ocho unidades: cuatro ejecutadas de nuevo en el intento 2 (app-quality, skills-probes, candidate-validation y finalize-review) y cuatro conservadas válidamente del intento 1 (security-contracts, skills-integrity, kge-core y graph-explorer). No se presentaron como ocho reejecuciones.
- Candidato histórico #263: artefacto 16636246898, digest sha256:4ea2bdf75c2ba1d8c0f8266b786c04e650cd984beff64e6fed125c23d9eea02a. No es candidato actual.

## Correcciones y auditoría más reciente

- #454 detectó dos fallos E2E: mock de update_own_student_profile y selector amplio para cerrar propuestas. Se corrigieron en d17a77bf578fa5243e7b173b8096b090750e7a60 y afc3a44cd0c9acfbfb59c03469d1d96785b38d4a.
- #458 validó esas correcciones: 44 E2E pasaron, 0 fallaron.
- Se eliminó la aprobación paralela por comentario en Issue #1. GitHub Environment queda como único mecanismo de aprobación humana para publicar. deploy.yml ya no solicita issues:read ni llama approval_gate.py.
- deployment_preflight.py ahora obtiene la identidad del candidato del paquete de revisión, exige el artefacto y digest exactos, valida el SHA/run/attempt del informe productor y reconoce nombres de paquete con sufijo de reintento. Añadidas pruebas positivas y negativas de procedencia.
- #469 validó el código resultante: ocho trabajos completados y verdes; 44 E2E pasaron, 0 fallaron, 0 omitidos; candidate-validation y finalize-review pasaron; complete_audit=true y candidate_eligible=true.

### Identidad exacta del candidato #469

- SHA: 85925c9d03966da360f3797dc4bfad9e36e59394
- Workflow run: 49160099726 · #469 · intento 1
- Artefacto: pps-pages-candidate-469 · ID 16695917211
- Digest: sha256:11d1400248fe2dc909e1974e75c428fff186c77e67cff36f7886484edacbb4ac
- Manifest SHA-256: 61d703a7250106795be56ee6dc4e634a74f9740c05b39bfef12952f1b4c39c47
- App build: ID 16695632727 · digest sha256:f41f213f32d80876d2c3cad096ec29522fb9ada562e87afaa6e2ff958dd57d5b
- Review packet: ID 16696006027 · digest sha256:d21208b7e52405fedeafd522af19b99dbcef0a920559a9b142a37f550b2f34e0

El commit documental de esta actualización cambia el HEAD y, por tanto, invalida la vigencia del candidato #469 como candidato de HEAD. La siguiente auditoría completa (#470) debe validar el SHA resultante y producir el candidato que se someterá a aprobación.

## Revisión de Skills y visual

- Skills integrity verificó el bundle de diez Skills fijadas.
- webapp-testing pasó desktop 1440/1024, tablet 768 y móvil 390/320; page_errors=[]; teclado/skip link y reduced-motion pasaron.
- ui-ux-pro-max completó data validation, búsqueda exploratoria de sistema de diseño, UX guidelines y React stack guidelines.
- design-taste-frontend produjo hallazgos heurísticos de composición y una incompatibilidad estructural en layout-check (espera .wrap y sections[]; P.P.S usa una SPA React con .app-shell/.inner-page/.public-category). layout-adapter no detectó overflow horizontal. Se revisaron las capturas: no se justifican cambios de diseño que contradigan la identidad aprobada.
- impeccable señaló un acento lateral y un patrón de cuadrícula como advertencias/advisory; se mantienen por su función y contexto visual, no se trataron como fallos funcionales.

## Supabase: verificación de solo lectura

- Se confirmó el proyecto PPS exacto arkojjyaqufiztrycksl, estado ACTIVE_HEALTHY, PostgreSQL 17.12.
- Ledger remoto: 22 migraciones. Repositorio: 10 archivos SQL; los diez aparecen en el ledger remoto y doce entradas remotas antiguas no tienen fuente SQL local. No fabricar ni reconstruir migraciones ausentes.
- Migraciones relevantes presentes en ambos lados y aplicadas: revoke_excess_public_table_privileges, require_student_role_for_voting, admin_participant_directory_rpc y participant_directory_invoker_security.
- Consulta read-only: private.can_cast_vote exige la condición Student; EXECUTE para anon=false y authenticated=true. registration_requests mantiene RLS sin políticas y sin grants a anon/authenticated; el linter INFO es esperado por el bloqueo intencional de la tabla.
- No hay ramas Preview. No se creó ninguna.
- Security Advisor: una advertencia de leaked password protection desactivada (requiere plan superior); una nota INFO de RLS sin políticas en registration_requests (intencional); once índices sin uso informativos. No eliminar índices sin evidencia de uso y plan de impacto.
- OAuth Site URL / redirect allowlist todavía requiere comprobación manual en Dashboard.
- Esta reactivación no ejecutó DDL, DML, migraciones ni cambios de configuración en Supabase.

## Pendientes y salvaguardas

- Tres cuentas Student continúan sin participante y no tienen datos verificables de nombre/grupo; no crear perfiles por inferencia.
- Un grupo histórico '12' sigue ambiguo; conservarlo hasta obtener fuente institucional.
- La protección contra contraseñas filtradas depende de actualizar el plan.
- Verificar manualmente OAuth Site URL y Redirect URLs.
- Revisar el resultado completo de #470 y su paquete visual; solo entonces presentar el candidato exacto al propietario.
- No desplegar, no crear deployments, no modificar votos/participantes y no aplicar migraciones.