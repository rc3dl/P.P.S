# Registro estudiantil y revisión de votos

Este documento describe el flujo activo de registro y votación de P.P.S. desde el cambio aplicado el 12 de diciembre de 2026.

## 1. Alta de estudiantes

1. El estudiante inicia sesión mediante Google o correo OTP.
2. Supabase verifica la identidad y el correo.
3. El estudiante completa cuatro campos obligatorios, separados:
   - Primer nombre
   - Segundo nombre
   - Primer apellido
   - Segundo apellido
4. Selecciona el grupo en el desplegable.
5. El frontend llama a `public.register_student_participant`.
6. La función verifica que el usuario autenticado tenga rol `student`, que su correo esté confirmado, que los cuatro campos tengan contenido y que el grupo pertenezca a la lista permitida.
7. Si no existe un registro, crea un participante activo vinculado a la cuenta.

Ya no se crea una fila nueva en `registration_requests` ni se requiere aprobación administrativa del alta.

### Compatibilidad con participantes anteriores

La migración añade `second_name` y `second_last_name` como columnas nullable para conservar el directorio existente. Los dos registros históricos que no contienen estos datos se mantienen sin cambios; no se inventan nombres. Cuando se necesite mostrar el nombre, el frontend une en orden los campos disponibles.

Los nuevos inserts de participantes exigen los cuatro campos mediante validación de frontend y un trigger de base de datos. El RPC de registro aplica la misma validación. Si se vincula por correo una fila histórica cuyos campos de nombre estén vacíos, el procedimiento completa únicamente esos campos vacíos con los valores declarados por el estudiante; no sobrescribe nombres existentes ni cambia el grupo histórico.

## 2. Grupos permitidos

El selector y la validación de Supabase aceptan exactamente:

`A, B, C, D, E, F, G, H, I, J, K, L, M, N, Ñ, O, P, Q, R, S, T, U, V, W, X, Y`

La Ñ se almacena como carácter propio. No se convierte en N.

**Nota de conteo:** la lista literal anterior contiene 26 opciones, aunque el requerimiento la denomina “27 grupos”. Se implementó la lista exacta especificada, sin añadir Z por inferencia.

Los grupos históricos anteriores a esta regla permanecen intactos. En el formulario de edición del Owner se muestran como valor histórico; al cambiarlo, solo se aceptan grupos de la lista nueva.

## 3. Envío de votos

1. El estudiante activo abre una propuesta vigente.
2. Puede escribir un comentario opcional.
3. El comentario admite hasta 500 caracteres y no permite texto compuesto únicamente por espacios.
4. Al insertar el voto, el trigger de base de datos fija siempre `status = 'pending'`, y limpia los campos de revisión.
5. La restricción única existente evita más de un voto por estudiante y propuesta.

El navegador no puede decidir que un voto esté aprobado, aunque intentara incluir `status = 'approved'` en la inserción.

La migración `20261213161552_require_student_role_for_voting.sql` añade una comprobación explícita del rol `student` dentro de `private.can_cast_vote`, además de la condición de participante activo. Está versionada y aparece aplicada en el ledger remoto del proyecto P.P.S autorizado. La consulta de solo lectura confirma que anon no tiene EXECUTE, authenticated sí y la definición de la función conserva la condición Student. Los contratos estáticos y de seguridad también pasan en GitHub Actions.

## 4. Revisión administrativa

El módulo de revisión requiere la capacidad efectiva `voting:review`. Por defecto solo Owner la posee; el Owner puede delegarla individualmente a una cuenta Admin o Co-owner desde el Centro de permisos. Leer, revisar, anular y exportar votos son capacidades distintas.

El Owner puede filtrar votos pendientes, aprobados, rechazados o todos, leer el comentario privado y aprobar/rechazar un voto pendiente mediante `public.review_vote`.

La función vuelve a comprobar `private.has_permission('voting:review')` en Supabase, verifica que la decisión sea `approved` o `rejected` y solo permite resolver votos todavía pendientes. Se guardan `reviewed_at` y `reviewed_by`.

Los comentarios no se publican en el sitio ni se incluyen en los resultados públicos. Solo se muestran en la vista administrativa a cuentas autorizadas y en la exportación completa a quienes tengan `voting:export`.

## 5. Recuento y publicación

El trigger `private.sync_vote_tally` actualiza `vote_tallies` solamente cuando un voto pasa a aprobado, o cuando se elimina/revierte un voto aprobado.

- `pending`: no suma.
- `rejected`: no suma.
- `approved`: suma al recuento oficial.

Los resultados públicos siguen leyendo `vote_tallies`, que se recalculó durante la migración para reflejar únicamente votos aprobados.

## 6. Seguridad y legado

- RLS permanece habilitado.
- El insert RLS de votos permite al estudiante enviar únicamente su propio voto pendiente y sigue usando `private.can_cast_vote`.
- Las funciones públicas son `SECURITY INVOKER`; las funciones internas `SECURITY DEFINER` repiten las comprobaciones de identidad y rol.
- Las funciones antiguas de aprobación de solicitudes se mantienen en la base de datos, pero se revocó su ejecución a los roles de API.
- La tabla `registration_requests` conserva las filas históricas, pero se revocaron sus privilegios de API y se retiraron sus políticas RLS para impedir nuevas solicitudes o revisiones.

## 7. Importación y exportación CSV

El nuevo CSV usa columnas separadas para los cuatro campos de identidad, correo y grupo. Se valida la lista de grupos y la Ñ se conserva. Los archivos con el formato histórico de solo nombre y apellido deben completarse manualmente antes de importarse: no se inventan segundos nombres ni segundos apellidos.

## 8. Pruebas y límites de verificación

La estructura, privilegios, políticas RLS, triggers, funciones, conteos existentes y avisos de Supabase se revisaron después de la migración. En la revisión inicial de este flujo se registraron 2 participantes históricos sin segundo nombre y segundo apellido, y 0 votos; esos conteos son una fotografía histórica, no una consulta actual. No se modificaron datos históricos durante la reactivación del 13 de diciembre.

La compilación y el despliegue del frontend se validan mediante GitHub Actions. Una prueba real de emisión/aprobación de votos requiere cuentas autenticadas y propuestas activas de prueba; no se deben crear votos reales en producción solo para simular el flujo.


## 9. Delegación actual de la revisión

La migración `20261214183900_owner_staff_permission_center.sql` reemplaza el guard de rol fijo de la revisión de votos por una comprobación de capacidad. El permiso `voting:review` está desactivado por defecto para Admin y Co-owner; el Owner puede concederlo explícitamente. La API vuelve a validar el permiso en la base de datos, por lo que modificar la navegación del frontend no concede acceso. La concesión de `voting:review` no implica automáticamente `voting:read`, `voting:delete` ni `voting:export`; cada capacidad se administra de forma independiente.
