# Arquitectura y permisos — P.P.S.

## Principio de autorización

La aplicación usa cuatro roles base: `owner`, `coowner`, `admin` y `student`. Para Admin y Co-owner, el rol por sí solo ya no describe todo el acceso: existe un catálogo de capacidades y una configuración efectiva por cuenta. La interfaz usa esas capacidades para presentar navegación y acciones; Supabase vuelve a comprobarlas en las funciones RPC y políticas de base de datos. Ocultar un botón nunca es el control de seguridad definitivo.

Fuentes de implementación:
- `src/lib/permissions.js`: catálogo, permisos predeterminados y helpers de autorización del frontend.
- `src/admin/OwnerPermissionsPanel.jsx`: Centro de permisos del Owner.
- `src/admin/AdminDashboard.jsx`: navegación y acciones administrativas condicionadas por permisos.
- `supabase/migrations/20261214183900_owner_staff_permission_center.sql`: persistencia y comprobación de permisos en Supabase.

## Roles y autoridad

### Owner

El Owner conserva autoridad global y un conjunto de permisos inmutable. Puede administrar cuentas y roles permitidos, invitaciones, propuestas, participantes, votos, resultados y auditoría. Es el único que puede gestionar los permisos delegados de Admin y Co-owner desde el Centro de permisos. La cuenta Owner no puede ser creada, editada, degradada ni retirada por una cuenta de staff ni por una delegación.

### Co-owner y Admin institucional

Ambos tienen acceso basado en permisos individuales. El Owner puede cambiar las capacidades de cada cuenta sin cambiar su rol base, restaurar los valores predeterminados o activar/desactivar todos los permisos delegables. Los permisos de alto impacto requieren confirmación visual al concederse. La seguridad real también se valida en Supabase; una alteración de la interfaz no concede capacidades.

### Student

Student puede completar y corregir únicamente su perfil permitido y emitir su propio voto cuando está vinculado a un participante activo y la propuesta está abierta. La base de datos exige explícitamente el rol `student`; ser Admin/Co-owner o estar vinculado a un participante no habilita a votar.

## Catálogo de capacidades delegables

Los valores siguientes describen los predeterminados definidos en `src/lib/permissions.js`. El Owner puede modificar los permisos efectivos de cada cuenta de staff.

| Área | Predeterminado Co-owner | Predeterminado Admin | Capacidades sensibles o restringidas |
|---|---|---|---|
| Panel | Ver resumen | Ver resumen | `dashboard:read` |
| Participantes | Leer, crear, importar, editar datos operativos y exportar | Igual | Editar cualquier ficha, activar/desactivar y eliminar requieren delegación explícita |
| Propuestas | Leer propias/publicadas, crear, editar propias, activar y exportar | Igual | Leer/editar de otros, editar en vivo, abrir/cerrar votación, eliminar y publicar resultados requieren delegación |
| Imágenes | Subir y borrar imágenes propias | Igual | Borrar imágenes de cualquier cuenta requiere delegación |
| Votos | Sin acceso por defecto | Sin acceso por defecto | Leer, revisar, anular y exportar votos requieren delegación explícita |
| Resultados | Sin acceso interno por defecto | Sin acceso interno por defecto | Leer estadísticas internas, gestionar el panel y exportar requieren delegación |
| Equipo e invitaciones | Leer invitaciones e invitar al Admin institucional | Sin permisos predeterminados | Invitar Co-owner, cancelar/administrar invitaciones y cambiar roles requieren delegación |
| Auditoría | Sin acceso por defecto | Sin acceso por defecto | Consultar y exportar el historial requieren delegación |

Permisos especiales:
- `permissions:manage`: reservado a Owner; administra la matriz de capacidades de staff.
- `roles:manage:owner`: reservado al Owner; no delega la administración de la cuenta Owner.
- Student tiene `profile:read:own`, `profile:update:own` y `votes:create`; no recibe permisos de administración.

## Centro de permisos

El panel **Permisos del equipo** solo aparece a quien posee `permissions:manage` (Owner). Permite seleccionar una cuenta Admin o Co-owner, revisar permisos agrupados, guardar una matriz individual, restaurar los predeterminados y activar o desactivar todos los permisos delegables. El frontend pide confirmación adicional para permisos de alto impacto y para activar todo.

Las RPC relevantes son `owner_list_staff_permissions`, `owner_set_staff_permissions` y `owner_reset_staff_permissions`. La migración mantiene el control del Owner fuera de los overrides de staff. El catálogo del frontend no sustituye los controles del backend.

## Registro y perfil estudiantil

1. Supabase Auth autentica por Google OAuth o correo OTP.
2. La cuenta estudiante completa primer nombre, segundo nombre, primer apellido y segundo apellido en campos separados.
3. Selecciona un grupo de la secuencia institucional A–Y, incluida Ñ.
4. El frontend usa `public.register_student_participant`.
5. Supabase valida identidad, correo confirmado, rol Student, nombres y grupo; crea o vincula el participante sin aprobación manual de cuenta.
6. Student puede corregir únicamente los campos personales autorizados mediante `public.update_own_student_profile`. No puede cambiar correo, rol, IDs internos, grado ni votos.

`registration_requests` y las funciones antiguas de aprobación de solicitudes son legado; no forman parte del alta activa y el acceso por API permanece bloqueado según el contrato versionado.

## Participantes y CSV

- La administración del directorio usa RPC paginada y orden español Grupo → Nombre.
- Las capacidades de lectura, creación, importación, edición operativa, edición transversal, activación, eliminación y exportación se autorizan por separado.
- La edición de campos operativos no implica permiso para activar/desactivar ni eliminar.
- La exportación CSV neutraliza contenido que podría interpretarse como fórmula.

## Propuestas

- La creación se realiza mediante `public.create_proposal_with_option`, operación atómica.
- Staff puede guardar/editar sus propuestas y prepararlas según `proposals:update:own` y `proposals:activate`; la autorización de editar propuestas de otros o editar una votación en curso es independiente.
- Abrir y cerrar votaciones son capacidades separadas (`proposals:open`, `proposals:close`).
- La publicación/ocultación de resultados se controla con `proposals:publish`.
- Owner conserva la autoridad para activar propuestas sin requerir un registro histórico de aprobación; la activación no equivale a abrir una votación.
- Una propuesta con votos no puede eliminarse mediante el flujo de borrado de propuestas sin votos.

## Votos y resultados

- Solo una cuenta con rol Student, participante activo y propuesta/opción elegible puede emitir su propio voto. La unicidad evita una segunda papeleta para la misma propuesta.
- El estado inicial del voto es `pending`; el navegador no puede autoaprobarlo.
- El comentario del voto es opcional y privado; no se muestra en resultados públicos.
- La revisión, lectura, anulación y exportación de votos son capacidades separadas. Por defecto solo Owner las posee, aunque puede delegar permisos concretos a Admin o Co-owner.
- Los recuentos oficiales incluyen votos aprobados. El trigger de sincronización actualiza `vote_tallies` cuando un voto aprobado se incorpora, cambia o se elimina.
- La consulta agregada interna `public.admin_vote_dashboard_summary()` es de solo lectura y se controla mediante permisos de resultados.

## Auditoría y modelo de datos

Tablas públicas centrales:
- `user_roles`
- `admin_invites`
- `participants`
- `voting_proposals`
- `voting_options`
- `votes`
- `vote_tallies`
- `admin_audit_log`

El catálogo de overrides de staff se implementa bajo el esquema privado `private`; no debe exponerse por acceso directo de cliente.

## Estado de verificación

La auditoría integral #906 sobre `b3f78c21e18847e82d08fd8e2deb00aa6c354694` terminó en éxito: los siete dominios obligatorios, el productor `app-build`, `candidate-validation` y `finalize-review` finalizaron correctamente. App Quality informó 68/68 escenarios visuales limpios. Las pruebas de CI usan fixtures controlados y PostgreSQL efímero para contratos; no equivalen a una prueba de autenticación real con cada cuenta ni certifican el estado del Supabase remoto.

El estado externo de Supabase y los valores de Auth deben comprobarse en su dashboard antes de declarar una integración productiva completa. No se ejecutó una migración remota durante la actualización documental del 15/12/2026.
