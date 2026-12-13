# Arquitectura y permisos — P.P.S.

## Roles y límites

- **Owner:** control global; administra roles e invitaciones, revisa votos, decide sobre propuestas y puede abrir/cerrar votaciones y publicar resultados.
- **Co-owner:** administración delegada de participantes y propuestas; puede crear/editar sus propios borradores y enviarlos a revisión. No aprueba ni publica propuestas ni revisa votos.
- **Admin:** administración operativa de participantes y propuestas propias; puede crear/editar borradores y enviarlos a revisión. No administra roles ni aprueba/publica propuestas ni revisa votos.
- **Student:** puede completar su registro, consultar propuestas abiertas, votar una vez por propuesta y editar únicamente los datos personales habilitados.

La autorización efectiva se comprueba en la base de datos mediante RLS y RPC. Ocultar un botón en React no constituye un control de seguridad.

## Registro estudiantil y elegibilidad

1. Supabase Auth verifica la identidad mediante Google OAuth o correo OTP.
2. Una cuenta nueva recibe el rol inicial `student`.
3. El estudiante completa primer nombre, segundo nombre, primer apellido y segundo apellido en campos separados.
4. Selecciona un grupo institucional de la lista A–Y, incluyendo Ñ.
5. El cliente llama a `public.register_student_participant`.
6. La función comprueba identidad autenticada, correo confirmado, rol `student`, campos y grupo válidos.
7. El registro crea o vincula el participante sin aprobación manual de la cuenta.

La revisión de votos es independiente del registro. La tabla `registration_requests` y la función histórica `review_registration_request` permanecen como legado, pero no forman parte del flujo activo: la tabla no tiene políticas RLS y no concede SELECT/INSERT a anon ni authenticated; la RPC histórica tampoco está concedida a esos roles. No debe reactivarse el flujo de aprobación de cuentas.

## Perfiles y participantes

- Student puede corregir sus nombres, apellidos y grupo mediante `public.update_own_student_profile`; no puede cambiar correo, rol, grado, IDs internos ni votos.
- Owner, Co-owner y Admin pueden corregir los campos operativos de participantes mediante `public.update_participant_profile`: nombres, apellidos, grado/año y grupo.
- Solo Owner puede cambiar el estado activo del participante y gestionar privilegios.
- El grupo se normaliza y valida contra la secuencia institucional A, B…N, Ñ, O…Y.
- El listado utiliza orden español Grupo → Nombre.

## Propuestas

- Owner, Co-owner y Admin pueden crear propuestas con una opción inicial mediante `public.create_proposal_with_option`, operación atómica.
- Admin y Co-owner pueden editar sus propios borradores y enviarlos a revisión.
- Owner es el único que puede aprobar, rechazar o devolver propuestas, y abrir/cerrar votaciones.
- Guardar borrador, enviar a revisión y publicar son operaciones distintas.
- Los borradores y propuestas pendientes no se muestran como propuestas públicas abiertas.
- Las notas privadas de revisión no deben exponerse a usuarios no autorizados.

## Votaciones y privacidad

- La base de datos impone unicidad por propuesta y usuario.
- La autorización de voto exige explícitamente rol `student`, participante activo y propuesta/opción vigente. La interfaz también oculta el envío de papeleta a Admin/Co-owner.
- La opción debe pertenecer a la propuesta y la votación debe estar abierta.
- El comentario del voto es opcional y privado.
- El insert del voto fija estado inicial pendiente; el navegador no puede autoaprobarlo.
- Solo Owner revisa votos.
- Solo votos aprobados se reflejan en el recuento oficial.
- Los resultados públicos son agregados y solo se muestran según la publicación autorizada.
- Los cambios sensibles quedan registrados en `admin_audit_log`.

## Modelo de datos principal

- `user_roles`
- `admin_invites`
- `participants`
- `registration_requests` (legado, bloqueado para acceso por API)
- `voting_proposals`
- `voting_options`
- `votes`
- `vote_tallies`
- `admin_audit_log`

## Estado de implementación y verificación

El código funcional está cubierto por la auditoría #469 (SHA 85925c9d03966da360f3797dc4bfad9e36e59394): ocho trabajos success, 44 pruebas E2E pasadas y candidato verificado. La validación cubre los flujos de registro Student, directorio, roles, propuestas y revisión de votos; las pruebas E2E usan fixtures controlados y no equivalen a crear datos reales de producción.

El proyecto Supabase P.P.S autorizado es arkojjyaqufiztrycksl, estado ACTIVE_HEALTHY, PostgreSQL 17.12. El ledger remoto contiene 22 migraciones; el repositorio conserva 10 archivos SQL y los diez aparecen aplicados en el ledger. Doce migraciones remotas antiguas no tienen fuente SQL local; no deben reconstruirse por inferencia.

Las migraciones relevantes de hardening y directorio que aparecen aplicadas son revoke_excess_public_table_privileges, require_student_role_for_voting, admin_participant_directory_rpc y participant_directory_invoker_security. La consulta read-only confirma que private.can_cast_vote exige Student, que anon no puede ejecutar la función y authenticated sí. registration_requests conserva RLS sin políticas y no concede acceso a anon/authenticated; es un bloqueo intencional del flujo legado.

No hay ramas Preview. El Security Advisor informa leaked password protection desactivada (requiere plan superior), la nota INFO de registration_requests sin políticas (esperada) y once índices sin uso. No se eliminaron índices ni se hicieron cambios de datos. OAuth Site URL y redirect allowlist requieren comprobación manual en Dashboard.

El flujo de publicación está protegido por GitHub Environment como único gate humano; se eliminó el gate paralelo por comentario de Issue #1. El preflight vuelve a verificar SHA, run/attempt, artefacto, digest, manifiesto, Pages, Environment y duplicidad antes de permitir la publicación.

El commit documental actual provoca una nueva auditoría (#470) sobre el SHA resultante. No se ha desplegado. Ninguna aprobación anterior autoriza la publicación de otro SHA.