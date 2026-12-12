# Propuestas, perfiles y permisos administrativos

> Estado de esta implementación: rama `feature/admin-proposals-profiles-permissions`.
> La migración SQL está preparada para revisión; no se ha aplicado a ningún proyecto Supabase.

## Flujo de propuestas

Los estados definidos son:

- **Borrador (`draft`)**: propuesta guardada, visible únicamente para el equipo administrativo.
- **Pendiente de revisión (`pending_review`)**: propuesta enviada por Admin o Co-owner al Owner.
- **Abierta (`open`)**: propuesta autorizada y disponible para votar.
- **Cerrada (`closed`)**: votación finalizada; el Owner decide si publica resultados.
- **Rechazada (`rejected`)**: propuesta no aprobada por el Owner.

Admin y Co-owner pueden guardar un borrador, editar únicamente sus propios borradores y enviarlos a revisión. Cuando se envía, el autor ya no puede modificarlo mientras siga pendiente. El Owner puede revisar el contenido y la imagen, aprobar y abrir, devolver al borrador o rechazar. El Owner conserva el control de apertura, cierre, reapertura y publicación de resultados.

La creación se realiza mediante `create_proposal_with_option`, que crea la propuesta y exactamente una opción técnica en una sola transacción. Si la operación falla, no debe quedar una propuesta sin su papeleta. La imagen se carga primero a `proposal-images`; si la RPC falla, el cliente intenta retirar el archivo recién cargado.

Las páginas públicas siguen consultando solo propuestas abiertas. La consulta de resultados públicos conserva el acceso a propuestas con `results_published = true`, incluso cuando están cerradas.

## Perfil del estudiante

La sección **Mi perfil** permite editar primer nombre, segundo nombre, primer apellido, segundo apellido y grupo. El selector usa exactamente A–Y e incluye Ñ. El correo de autenticación se muestra como solo lectura.

La actualización usa el ID del participante y `user_id = auth.uid()`. La sesión se mantiene y el estado de participante de React se actualiza con la respuesta confirmada por Supabase.

## Edición administrativa del padrón

Admin y Co-owner solo pueden modificar el grupo. El Owner puede editar nombres, apellidos, correo escolar, grupo y estado activo, pero `id` y `user_id` permanecen inmutables. Para una fila ya vinculada a Auth, el correo escolar nuevo debe coincidir con el correo Auth verificado; primero debe cambiarse y confirmarse el correo de autenticación por el proceso correspondiente. Para filas todavía no vinculadas, el Owner puede corregir el correo escolar directamente.

El guard de base de datos también preserva el proceso histórico `register_student_participant`: una cuenta Student con correo verificado puede vincular únicamente una fila activa que todavía no tenga `user_id` y cuyo correo escolar coincida exactamente con el correo de Auth. Durante ese vínculo solo puede asignarse el propio `auth.uid()` y rellenar campos de nombre vacíos; no puede sobrescribir nombres históricos, grupo, correo ni otros datos. Si la fila ya pertenece a otra cuenta o el correo no coincide, el vínculo se rechaza.

## Matriz de permisos

| Capacidad | Owner | Co-owner | Admin | Estudiante |
|---|---:|---:|---:|---:|
| Crear participantes e importar CSV | Sí | Sí | No | No |
| Editar todos los campos de participantes | Sí | No | No | No |
| Corregir solo grupo de participantes | Sí | Sí | Sí | No |
| Editar su propio perfil escolar | No aplica | No aplica | No aplica | Sí |
| Crear propuestas | Sí | Sí | Sí | No |
| Editar cualquier propuesta | Sí | No | No | No |
| Editar sus propios borradores | Sí | Sí | Sí | No |
| Enviar a revisión | Puede abrir su borrador | Sí | Sí | No |
| Revisar, aprobar o rechazar propuestas | Sí | No | No | No |
| Abrir, cerrar o reabrir votaciones | Sí | No | No | No |
| Publicar u ocultar resultados | Sí | No | No | No |
| Invitar Admin | Sí | Sí | No | No |
| Invitar Co-owner | Sí | No | No | No |
| Cambiar roles | Sí, sujeto a protección del Owner | No | No | No |

La matriz de React sirve para presentar controles. La autorización real debe cumplirse en RLS, triggers y RPC; no se considera segura solo por ocultar botones.

## Migración y comprobaciones previas

Archivo preparado:

`supabase/migrations/20261212190000_admin_proposals_profiles_permissions.sql`

La migración comprueba que existan las tablas y columnas esenciales, conserva estados históricos admitidos, rechaza estados desconocidos, evita reemplazar restricciones compuestas de forma automática y se detiene si ya existen múltiples opciones técnicas para una propuesta.

También crea los límites de RLS, los guardas de actualización de participantes y propuestas, protección de invitaciones y Owner, permisos de Storage, auditoría de campos modificados y las RPC del ciclo de propuestas.

**No ejecutar esta migración directamente en producción.** Primero debe aplicarse a una copia aislada con el esquema real de P.P.S. y verificarse:
1. La compatibilidad con el tipo y restricciones actuales de `voting_proposals.status`.
2. Las políticas y triggers heredados que no están versionados en el repositorio.
3. El comportamiento real de `claim_admin_invite` con su trigger de invitaciones.
4. La estructura y restricciones de `admin_audit_log`.
5. El bucket `proposal-images`, su condición pública de lectura y las políticas actuales.
6. La ausencia de duplicados en `voting_options`.

La integración Supabase disponible para esta sesión no tiene acceso de lectura al proyecto de P.P.S. Por tanto, no se afirma que la migración se haya ejecutado ni que las políticas reales hayan sido verificadas.

## Pruebas

- `npm run test:unit`: matriz de permisos y contrato estático de la migración.
- `npm run build`: compilación de la interfaz.
- `npm run test:e2e`: regresiones de navegador y flujos existentes. `tests/e2e/admin-proposals-profiles.spec.js` añade siete recorridos con datos sintéticos: perfil propio, edición de grupo por Admin, edición completa por Owner, guardado/edición de borrador por Admin, envío por Admin, aprobación/apertura por Owner y devolución/rechazo por Owner.
- Pruebas RLS con usuarios sintéticos Owner/Co-owner/Admin/Student: pendientes de un proyecto Supabase aislado.
- Pruebas de Storage, RPC y transiciones contra Postgres real aislado: pendientes de ese entorno.

Los recorridos E2E interceptan las llamadas de Supabase y comprueban la interfaz, los campos enviados y la continuidad de sesión; no comprueban las políticas RLS ni ejecutan las RPC contra PostgreSQL. Las pruebas de contrato estático tampoco sustituyen la ejecución SQL ni la validación de RLS en una base aislada.
