# Arquitectura y permisos — P.P.S.

## Roles

- **Propietario:** control total de la plataforma, participantes, roles, invitaciones, propuestas, votaciones, votos y resultados. Solo puede existir una cuenta propietaria a la vez.
- **Copropietario:** puede añadir participantes, propuestas y cuentas administrativas de nivel administrador. No modifica ni elimina registros existentes ni controla votos o resultados.
- **Administrador:** puede añadir participantes y propuestas. No modifica ni elimina registros existentes ni administra cuentas.
- **Estudiante:** puede consultar propuestas públicas y emitir un voto por votación, una vez validado como participante activo.

Los permisos se verifican mediante RLS y funciones de base de datos; no dependen de ocultar controles en la interfaz.

## Identidad y elegibilidad

1. Supabase Auth verifica el correo por OTP o Google OAuth.
2. Todo usuario sin invitación obtiene el rol inicial `student`.
3. Un usuario se vincula automáticamente por correo si ya existe como participante autorizado.
4. Si no existe, puede enviar una solicitud con nombre, apellido y grupo.
5. El propietario, copropietario o administrador puede aprobar o rechazar esa solicitud, porque su permiso incluye añadir participantes. La aprobación crea/vincula el participante.
6. Solo un participante activo puede emitir votos.

Los metadatos editables del usuario no se utilizan para asignar roles ni autorizar votos.

## Votaciones y privacidad

- La base de datos impone unicidad por (votación, usuario).
- La opción debe pertenecer a la votación y la votación debe estar abierta dentro de sus fechas.
- Los estudiantes solo pueden consultar su propio registro de voto.
- Los conteos agregados se exponen únicamente cuando el propietario publica los resultados.
- Los cambios importantes quedan registrados en `admin_audit_log`.

## Modelo de datos

- `user_roles`
- `admin_invites`
- `participants`
- `registration_requests`
- `voting_proposals`
- `voting_options`
- `votes`
- `vote_tallies`
- `admin_audit_log`

## Estado funcional

La autenticación web y la base de datos de autorización están conectadas. Las pantallas de administración para revisar solicitudes, invitar cuentas, gestionar participantes y crear/publicar propuestas siguen pendientes; también faltan las interfaces de voto y resultados.


## Estado de implementación funcional — 12/12/2026

- Registro de estudiante sin aprobación manual; la revisión de votos sigue separada.
- Perfil del estudiante: edición de nombres, apellidos y grupo A–Y incluyendo Ñ mediante una RPC propia; la migración está versionada y requiere prueba en Supabase Preview.
- Directorio: orden español Grupo → Nombre, filtro por grupo y exportación con mitigación CSV formula injection.
- Participantes: edición de nombres, apellidos, grado/año, grupo y activación únicamente por Owner; Admin y Co-owner no modifican correo/identidad ni activación.
- Propuestas: creación atómica con opción inicial, borrador explícito, vista previa, envío a revisión, decisiones de Owner y apertura/cierre mediante RPC. La migración aún no se ha aplicado.
- Co-owner: tutorial persistente por cuenta en el navegador, reabrible desde Ayuda.
- Admin institucional: la migración limita a una cuenta Admin y una invitación pendiente; no se ha asignado ningún rol porque el correo de 2027 PPS Prom aún debe verificarse.
- Integración real de RPC/RLS/Storage pendiente de rama Supabase de pruebas; la producción se mantiene sin escrituras.
