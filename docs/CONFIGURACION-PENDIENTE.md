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
- [ ] Conciliar el historial remoto de migraciones con los **siete** archivos SQL presentes en el repositorio. El ledger productivo contiene 18 entradas; seis migraciones locales comparten nombre con entradas remotas, pero sus prefijos de versión no coinciden, doce migraciones históricas no tienen su archivo fuente en el árbol actual y la migración local `20261212230000_require_student_role_for_voting.sql` todavía no aparece en el ledger remoto.
- [ ] Recuperar y comparar las doce migraciones históricas desde un origen verificable, establecer el mapeo de versiones y preparar un procedimiento de reconciliación no destructivo. No ejecutar `supabase db push`, `migration repair`, reset ni cambios al ledger hasta completar esa revisión y obtener aprobación humana.
- [ ] Crear/autorizar un entorno Preview aislado antes de ejecutar el contrato SQL de voto Student-only o cualquier migración nueva. La cuenta Escuelas no muestra ramas de desarrollo existentes.

## Importante

- La tabla histórica `registration_requests` no participa en el alta actual y está bloqueada para acceso por API. No solicitar aprobación administrativa de cuentas estudiantiles.
- La revisión de votos sí corresponde a Owner y permanece separada del registro.
- No guardar Client Secret de Google, credenciales SMTP ni claves Supabase secret/service_role en el repositorio ni en variables `VITE_*`. La clave publishable sí está diseñada para el cliente.
- No ejecutar migraciones ni SQL de escritura contra producción sin autorización humana explícita para esa operación concreta.

- [ ] Validar en Preview la migración `20261212230000_require_student_role_for_voting.sql`, que exige rol `student` además de participante activo para emitir votos.


### Evidencia de deriva de migraciones — inspección de solo lectura

| Archivo local | Versión registrada en producción | Nombre registrado |
|---|---:|---|
| `20261212130000_student_registration_and_vote_review.sql` | `20261212214153` | `student_registration_and_vote_review` |
| `20261212212500_profiles_and_proposal_review_workflow.sql` | `20261212214157` | `profiles_and_proposal_review_workflow` |
| `20261212220000_harden_private_schema_execution.sql` | `20261212214238` | `harden_private_schema_execution` |
| `20261212221000_limit_proposal_columns_and_writes.sql` | `20261212214609` | `limit_proposal_columns_and_writes` |
| `20261212223000_proposal_review_note_privacy.sql` | `20261212214748` | `proposal_review_note_privacy` |
| `20261212224000_staff_owned_proposal_image_cleanup.sql` | `20261212214953` | `staff_owned_proposal_image_cleanup` |
| `20261212230000_require_student_role_for_voting.sql` | **No registrada** | Pendiente de Preview |

Las doce entradas históricas sin archivo local son: `initial_auth_roles_voting_schema`, `tighten_public_auth_and_tallies`, `registration_requests_and_signup_trigger_fix`, `admin_invitation_claim_and_registration_review`, `rls_policy_and_foreign_key_index_tuning`, `final_rls_initplan_cleanup`, `single_owner_and_role_safe_invitations`, `move_privileged_rpc_implementations_to_private`, `preserve_existing_participant_records_on_approval`, `bootstrap_initial_owner_and_seed_coowner`, `restrict_bootstrap_config_to_database_owner` y `categorize_individual_proposals_and_store_images`.

El proyecto consultado es `arkojjyaqufiztrycksl` (cuenta Escuelas), base PostgreSQL 17.12, estado saludable. No hay ramas Preview registradas. Esta evidencia no autoriza ninguna escritura en producción.
