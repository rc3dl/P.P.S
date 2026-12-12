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

El frontend y las RPC de perfiles, propuestas y votos están presentes en `main`; el esquema de producción P.P.S. contiene las columnas, funciones y políticas correspondientes. Esto no sustituye una prueba de integración real con usuarios de cada rol.

La producción se inspeccionó en modo de solo lectura. No se ejecutaron escrituras, cambios de configuración ni migraciones. No existe actualmente una rama Preview de P.P.S. para pruebas aisladas; la cotización registrada para crearla es US$0.01344/hora más consumo adicional y requiere consentimiento antes de crearla.

La configuración de Google OAuth, SMTP y la cuenta Owner/Admin institucional aún requiere completar los pasos manuales documentados en `CONFIGURACION-PENDIENTE.md`.
