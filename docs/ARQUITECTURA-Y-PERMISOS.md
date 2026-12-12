# Arquitectura y permisos — P.P.S.

## Roles y responsabilidades

- **Owner:** autoridad principal; gestiona roles/invitaciones, propuestas, votaciones, votos, resultados y configuración. Puede editar todos los campos del padrón. El Owner oficial no puede ser demovido ni reasignado por un cliente autenticado.
- **Co-owner:** mantiene capacidades operativas; puede añadir participantes, corregir grupos, crear y editar sus propios borradores, enviarlos a revisión e invitar Admin. No puede invitar Co-owner, revisar propuestas ni controlar aperturas/cierres/resultados.
- **Admin:** puede corregir únicamente el grupo de participantes y crear/editar sus propios borradores para enviarlos al Owner. No puede crear/importar participantes, modificar nombres/apellidos/correos/estado, eliminar, invitar, cambiar roles, revisar votos o controlar votaciones.
- **Estudiante:** puede consultar propuestas abiertas, emitir votos bajo las reglas actuales, consultar resultados publicados y editar exclusivamente su propio perfil escolar.

La matriz de React se centraliza en `src/lib/permissions.js`; la navegación administrativa utiliza esas mismas capacidades. Es una guía de interfaz, no la frontera de seguridad. La base de datos debe imponer las restricciones con RLS restrictiva, triggers y RPC con `auth.uid()`.

## Perfil del estudiante

La cuenta autenticada se asocia a una fila mediante `participants.user_id = auth.uid()`. La sección **Mi perfil** permite editar primer nombre, segundo nombre, primer apellido, segundo apellido y grupo. El grupo está limitado a A–Y con Ñ. El correo de autenticación, `user_id`, el estado activo y los roles no se exponen como campos editables. La respuesta confirmada actualiza el estado de participante en React sin cerrar la sesión.

El registro histórico también conserva su mecanismo seguro de vinculación por correo: solo una cuenta Student autenticada con correo confirmado puede reclamar una fila activa todavía no vinculada cuyo correo escolar coincide con el de Auth. El trigger permite solo `user_id = auth.uid()` y completar nombres vacíos; no permite apropiarse de una fila ya vinculada ni sobrescribir datos históricos.

## Participantes y auditoría

Owner edita la ficha completa (nombres, apellidos, correo escolar, grupo y estado), conservando la asociación con Auth. El `id` y `user_id` no se pueden editar. Owner puede corregir el correo escolar de una fila todavía no vinculada; si la fila ya está asociada a Auth, primero debe cambiarse y confirmarse el correo de autenticación y el correo escolar nuevo debe coincidir con esa identidad verificada. Co-owner y Admin solo modifican `group_name`; la política de base de datos y el trigger de guardia comparan los campos antiguos y nuevos para impedir cambios adicionales. Estudiante solo modifica los cinco campos de su propia fila vinculada.

Las correcciones quedan registradas en `admin_audit_log` con actor, tabla, registro y nombres de campos modificados. No se copian comentarios privados de votos ni datos completos innecesarios al registro.

## Flujo de propuestas

Estados admitidos:

1. `draft`: borrador privado.
2. `pending_review`: enviado por Admin o Co-owner.
3. `open`: aprobado por Owner y disponible públicamente para votar.
4. `closed`: votación finalizada.
5. `rejected`: rechazado por Owner.

La creación usa `create_proposal_with_option`, que inserta la propuesta y una única opción técnica dentro de la misma transacción. El autor puede editar solo sus propios borradores. `submit_proposal_for_review` permite enviar el borrador al Owner. `review_proposal` está reservado al Owner y admite aprobar/abrir, devolver a borrador o rechazar. `set_proposal_status` reserva al Owner la apertura de sus propios borradores y los cierres/reaperturas. La publicación de resultados permanece bajo control exclusivo del Owner.

La interfaz pública mantiene la consulta de propuestas con estado `open`; la consulta de resultados conserva el acceso a propuestas cerradas con `results_published = true`. El historial de votos no se reescribe al cambiar estados.

## Invitaciones y protección de roles

Owner invita Admin o Co-owner y gestiona los accesos administrativos. Co-owner invita Admin únicamente. Admin no invita ni cambia roles. Ningún flujo de invitación puede asignar Owner. Los triggers preservan el Owner oficial y bloquean la promoción de otra cuenta a ese rol desde una sesión autenticada.

## Modelo de datos

- `user_roles`
- `admin_invites`
- `participants`
- `registration_requests` (histórico; alta escolar actual vía RPC)
- `voting_proposals`
- `voting_options`
- `votes`
- `vote_tallies`
- `admin_audit_log`
- Storage bucket `proposal-images`

## Migraciones y verificación

- Migración base: `supabase/migrations/20261212130000_student_registration_and_vote_review.sql`.
- Migración nueva preparada: `supabase/migrations/20261212190000_admin_proposals_profiles_permissions.sql`.

La migración nueva no se ha aplicado. El proyecto Supabase de P.P.S. no está disponible para lectura en la conexión utilizada durante este trabajo y no se ha accedido a ningún proyecto alternativo. Antes de integrar estos cambios se debe probar la migración contra una copia aislada y verificar las políticas heredadas, el flujo `claim_admin_invite`, el bucket, el formato de `admin_audit_log`, los estados históricos y el índice de opciones únicas.

## Pruebas

- `npm run test:unit`: pruebas de la matriz de capacidades y contratos estáticos de migración.
- `npm run build` y `npm run test:e2e`: compilación y regresión de navegador.
- Siete E2E sintéticos cubren perfil propio, grupo por Admin, edición completa por Owner, guardado/edición de borrador por Admin, envío, aprobación/apertura, devolución y rechazo; no ejecutan operaciones reales de Supabase.
- Run #38 del workflow independiente pasó 19 pruebas unitarias, `npm run build` y 22 pruebas Playwright en Chromium (SHA `83488378e1cf27a2893a88fc9f53ed55e4578c22`).
- RLS, RPC, Storage, auditoría transaccional y escenarios negativos con identidades sintéticas: requieren una base Supabase aislada; no se consideran verificados por los tests de interfaz o por inspección de SQL.
