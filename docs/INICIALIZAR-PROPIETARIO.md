# Inicializar la cuenta propietaria

El proyecto no asigna automáticamente el rol de propietario a ningún usuario. Primero debe iniciarse sesión en P.P.S. con la cuenta que será propietaria, utilizando Google o correo OTP.

Después, abre **Supabase → proyecto PPS → SQL Editor**, pega el siguiente SQL y reemplaza el correo del ejemplo por el correo exacto de esa cuenta:

```sql
update public.user_roles as roles
set role = 'owner',
    assigned_by = null
from auth.users as users
where users.id = roles.user_id
  and lower(users.email) = lower('CORREO_DEL_PROPIETARIO')
  and not exists (
    select 1 from public.user_roles existing_owner
    where existing_owner.role = 'owner'
  );
```

Ejecuta la consulta y confirma que actualizó exactamente una fila. Si actualiza cero filas, esa cuenta todavía no ha iniciado sesión en P.P.S. o el correo no coincide.

**No ejecutes el SQL con un correo que no controles.** El rol propietario concede control total sobre la plataforma.

Una vez asignado, inicia sesión de nuevo para que la aplicación lea el nuevo rol. El propietario podrá insertar invitaciones en `public.admin_invites` para designar copropietarios y la cuenta Admin institucional autorizada. El alta de estudiantes es directa y no requiere aprobar solicitudes; la revisión de votos pertenece por defecto a Owner, quien puede delegar el permiso `voting:review` a una cuenta Admin o Co-owner desde el Centro de permisos. La delegación no cambia el rol ni elimina las comprobaciones del backend.
