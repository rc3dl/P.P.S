# Configuración pendiente — P.P.S.

## Verificado como aplicado

- [x] Proyecto Supabase `PPS` identificado en la cuenta **Escuelas**, ref `arkojjyaqufiztrycksl`, estado `ACTIVE_HEALTHY`.
- [x] URL de proyecto y clave publishable del cliente coinciden con el proyecto P.P.S.
- [x] Esquema de roles, participantes, propuestas, opciones, votos, recuentos, invitaciones y auditoría.
- [x] RPC de registro directo de estudiantes, edición de perfil, edición administrativa de participantes y ciclo de propuestas.
- [x] RLS y funciones internas con comprobaciones de rol.
- [x] Registro estudiantil sin aprobación manual; la revisión se aplica a los votos.
- [x] Build de GitHub Pages configurado para la base `/P.P.S/`.

## Configuración manual de autenticación

- [ ] En Google Cloud, crear/confirmar cliente OAuth de tipo Web.
- [ ] Añadir como URI de redirección autorizada:
  `https://arkojjyaqufiztrycksl.supabase.co/auth/v1/callback`
- [ ] En Supabase → Authentication → Sign In / Providers → Google, activar Google y guardar Client ID + Client Secret.
- [ ] En Supabase → Authentication → URL Configuration, establecer Site URL `https://rc3dl.github.io/P.P.S/` y Redirect URL `https://rc3dl.github.io/P.P.S/**`.
- [ ] En Supabase → Authentication → Email Templates → Magic Link, utilizar `{{ .Token }}` para mostrar el código OTP.
- [ ] Configurar SMTP propio para correo de producción.
- [ ] Activar Leaked Password Protection en Supabase Auth. La revisión de seguridad del proyecto detectó esta protección deshabilitada.

## Cuentas y roles

- [ ] Iniciar sesión con la cuenta que será Owner y asignarle el rol mediante el procedimiento seguro de `INICIALIZAR-PROPIETARIO.md`.
- [ ] Verificar la identidad/correo de la cuenta institucional `2027 PPS Prom` antes de invitarla como Admin.
- [ ] No promover cuentas adicionales ni inventar correos. No se ha asignado aún la cuenta Admin institucional.

## Entorno de pruebas y migraciones

- [ ] Crear/autorizar una rama Preview aislada de P.P.S para probar RLS, RPC, Storage y migraciones.
- [ ] La cotización disponible para esa rama es **US$0.01344 por hora más consumo adicional**. No crearla ni incurrir en el cargo hasta contar con consentimiento.
- [ ] Conciliar el historial remoto de migraciones con los seis archivos SQL presentes en el repositorio. Los nombres/versiones locales no coinciden con los identificadores registrados en el ledger remoto; no ejecutar `supabase db push` hasta resolverlo.

## Importante

- La tabla histórica `registration_requests` no participa en el alta actual y está bloqueada para acceso por API. No solicitar aprobación administrativa de cuentas estudiantiles.
- La revisión de votos sí corresponde a Owner y permanece separada del registro.
- No guardar Client Secret de Google, credenciales SMTP ni claves Supabase secret/service_role en el repositorio ni en variables `VITE_*`. La clave publishable sí está diseñada para el cliente.
- No ejecutar migraciones ni SQL de escritura contra producción sin autorización humana explícita para esa operación concreta.

- [ ] Validar en Preview la migración `20261212230000_require_student_role_for_voting.sql`, que exige rol `student` además de participante activo para emitir votos.
