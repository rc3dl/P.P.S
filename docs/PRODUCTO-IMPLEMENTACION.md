# P.P.S. — Registro de implementación funcional y verificación

## Proyecto y límites de seguridad

- Proyecto: Supabase `PPS`, ref `arkojjyaqufiztrycksl`, organización de la cuenta **Escuelas**, región `us-east-1`, estado `ACTIVE_HEALTHY`.
- La URL y la clave publishable configuradas en `src/lib/supabase.js` coinciden con el proyecto P.P.S.
- La conexión se utilizó únicamente para inspección de solo lectura. No se ejecutaron escrituras, migraciones ni cambios de configuración.
- No hay ramas Preview de P.P.S. disponibles. La cotización registrada para crear una rama es US$0.01344/hora más consumo adicional; requiere consentimiento antes de crearla.

## Implementación presente en main

- Registro directo de estudiantes mediante OTP/Google y RPC; no requiere aprobación manual de cuenta.
- Perfil propio: nombres, apellidos y grupo mediante RPC dedicada; no permite cambiar correo, rol, identificadores internos, grado ni votos.
- Edición de participantes por Owner, Admin y Co-owner: nombres, apellidos, grado/año y grupo. Solo Owner puede cambiar activación.
- Lista Grupo → Nombre con orden español y Ñ, filtro por grupo y CSV con neutralización de fórmulas.
- Propuestas: creación atómica con opción inicial, guardado explícito como borrador, vista previa, envío a revisión, decisiones exclusivas de Owner y apertura/cierre por Owner.
- Voto con comentario opcional, estado inicial pendiente y revisión exclusiva de Owner.
- Tutorial de Co-owner en primer inicio, persistente por usuario en el navegador y reabrible desde Ayuda.

La presencia del código y de las RPC no equivale a una prueba de integración con cuentas reales de cada rol. La autenticación externa también requiere completar Google OAuth y SMTP.

## Estado real de Supabase en producción (lectura)

El ledger remoto devuelve **18 migraciones aplicadas**. Las seis migraciones recientes tienen equivalencias por nombre con archivos del repositorio, pero los identificadores de versión remotos difieren de los prefijos de archivo:

| Versión remota | Nombre remoto | Archivo presente en main |
|---|---|---|
| 20261212214153 | student_registration_and_vote_review | 20261212130000_student_registration_and_vote_review.sql |
| 20261212214157 | profiles_and_proposal_review_workflow | 20261212212500_profiles_and_proposal_review_workflow.sql |
| 20261212214238 | harden_private_schema_execution | 20261212220000_harden_private_schema_execution.sql |
| 20261212214609 | limit_proposal_columns_and_writes | 20261212221000_limit_proposal_columns_and_writes.sql |
| 20261212214748 | proposal_review_note_privacy | 20261212223000_proposal_review_note_privacy.sql |
| 20261212214953 | staff_owned_proposal_image_cleanup | 20261212224000_staff_owned_proposal_image_cleanup.sql |

Las otras doce migraciones remotas corresponden a la historia inicial del esquema y no tienen archivos equivalentes en la carpeta actual `supabase/migrations`. No se ha reconstruido esa historia por conjetura. **No ejecutar `supabase db push`, reset ni migraciones hasta reconciliar el ledger con el repositorio y probar en Preview.**

## Hallazgos de seguridad observados

- Supabase reporta Leaked Password Protection deshabilitado (warning); requiere habilitación manual en Auth.
- `registration_requests` tiene RLS habilitado sin políticas y no concede SELECT/INSERT a anon ni authenticated. Es un bloqueo por defecto coherente con su condición de legado; el flujo activo no consulta esa tabla.
- Las funciones internas de negocio usan comprobaciones de identidad/rol y las funciones públicas actúan como wrappers invoker. Se debe completar prueba de comportamiento por rol en Preview.
- Los índices marcados como no utilizados por Supabase son observaciones de rendimiento, no se eliminarán sin carga representativa.

## Validación de la modularización

- Auditoría #263: run `49019176189`, SHA `5831b1214d38cbc5e9ca69135a2eb383501fa487`.
- Intento final: 2.
- `complete_audit=true`, `candidate_eligible=true`, cero jobs fallidos y cero evidencias inválidas.
- Artefacto Pages candidato: `pps-pages-candidate-263-attempt-2`, ID `16636246898`, SHA-256 `4ea2bdf75c2ba1d8c0f8266b786c04e650cd984beff64e6fed125c23d9eea02a`.
- El ZIP descargado coincide con ese digest; el manifiesto schema 2 identifica el mismo run, SHA, productor `candidate-validation` intento 2 y build de `app-quality` intento 2.
- La auditoría #263 queda cerrada. No se reinicia la batería A–J sin un defecto reproducible.

## Pendientes externos verificables

- Completar Google OAuth, SMTP y URL configuration de Auth.
- Habilitar Leaked Password Protection.
- Obtener consentimiento para crear el entorno Preview cotizado y probar RLS/RPC/Storage con cuentas aisladas.
- Verificar/corregir la conciliación de migraciones antes de usar Supabase CLI.
- Asignar Owner y verificar el correo de `2027 PPS Prom`.
- El workflow de Pages sigue deshabilitado; la rama `main` no reporta protección activa y no se ha verificado un Environment `github-pages` con revisor obligatorio. La publicación permanece bloqueada hasta disponer de esos controles.


## Corrección de seguridad preparada (pendiente de Preview)

La revisión de `private.can_cast_vote` encontró que la condición existente comprobaba participante activo y propuesta abierta, pero no exigía explícitamente el rol `student`. En la producción inspeccionada no se encontraron cuentas de staff vinculadas a participantes activos, por lo que no se observó una vía de voto administrativo activa; aun así, el contrato de autorización era incompleto.

Se añadió `supabase/migrations/20261212230000_require_student_role_for_voting.sql` para exigir ambos controles en la base de datos y se amplió el contrato SQL. Esta migración no se ha aplicado ni probado en producción. Requiere Preview y aprobación específica antes de cualquier ejecución productiva.


## Restricción de voto por rol

Se cerró también la brecha de interfaz: `VotingPage` recibe el rol y estado de autenticación, solo consulta votos propios para cuentas Student y no muestra controles de papeleta a Admin/Co-owner aunque exista un registro de participante activo. La autorización de base de datos se prepara en la migración anterior; ambas capas quedan alineadas, pero el comportamiento real de RLS/RPC aún requiere Preview.


## Revalidación de rol durante la sesión

La aplicación vuelve a consultar el rol y el participante cuando la pestaña recupera el foco o vuelve a estar visible. Esto actualiza la interfaz después de cambios de privilegios en Supabase; las políticas y RPC continúan siendo el control definitivo del backend. Se añadió una prueba E2E simulada para una cuenta administrativa degradada a Student durante la sesión.
