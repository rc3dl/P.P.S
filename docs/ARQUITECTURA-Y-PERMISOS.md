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
