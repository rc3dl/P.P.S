# Configuración pendiente — P.P.S.

**Actualización documental:** 15/12/2026.  
**Repositorio:** `rc3dl/P.P.S` · **Rama:** `main` · **HEAD:** `b3f78c21e18847e82d08fd8e2deb00aa6c354694`.

## Hechos verificados en el repositorio

- Proyecto de aplicación configurado para Supabase P.P.S: ref `arkojjyaqufiztrycksl`.
- La rama `main` contiene 14 fuentes SQL bajo `supabase/migrations/`.
- El cliente web usa URL de proyecto y clave publishable; no deben colocarse secretos `service_role`, Client Secret ni credenciales SMTP en `VITE_*`.
- El build de Pages utiliza el prefijo de sitio `/P.P.S/`.
- El workflow `.github/workflows/deploy.yml` es manual (`workflow_dispatch`), ejecuta un preflight de solo lectura y separa el job de publicación, que vuelve a validar el candidato detrás del Environment `github-pages`.
- Auditoría #906: `complete_audit=true`, `candidate_eligible=true`; candidato #906 disponible y no publicado.

**Límite:** la presencia de 14 archivos locales no prueba que los 14 estén aplicados en el ledger de Supabase. Esta actualización no consultó el proyecto remoto ni ejecutó migraciones.

## Verificaciones de Supabase/Auth que siguen requiriendo dashboard

Los siguientes puntos se deben volver a comprobar directamente en los servicios; los documentos previos contienen fotografías históricas y no deben usarse como prueba de estado actual:

- [ ] Google Cloud: cliente OAuth Web y URI de callback de Supabase correctos.
- [ ] Supabase Auth: proveedor Google habilitado y Client ID/Secret correctos.
- [ ] Supabase Auth: Site URL y Redirect URLs para `https://rc3dl.github.io/P.P.S/`.
- [ ] Supabase Auth: plantilla Magic Link compatible con el código OTP que muestra la aplicación.
- [ ] SMTP propio para correo de producción y límites de envío adecuados.
- [ ] Leaked Password Protection habilitado y verificado.
- [ ] Cuenta Owner asignada a la identidad institucional correcta.
- [ ] Identidad/correo de la cuenta Admin institucional confirmados antes de invitarla.

## Migraciones, RLS, Auth y Storage

- [ ] Comparar el ledger remoto actual con las 14 fuentes SQL de `main`.
- [ ] Identificar migraciones remotas históricas sin fuente local y equivalencias de versión sin adivinar ni reconstruir SQL.
- [ ] Revisar que la migración `20261214183900_owner_staff_permission_center.sql` y sus contratos estén efectivamente aplicados en el entorno que se pretende usar.
- [ ] Probar permisos delegados, RLS, RPC, imágenes y Storage con cuentas sintéticas en un entorno aislado.
- [ ] Obtener autorización explícita antes de `supabase db push`, `migration repair`, reset, SQL DDL/DML o cambios Auth/Storage en producción.

Los contratos `database-contracts` de GitHub Actions usan PostgreSQL efímero; no consultan ni actualizan el ledger de producción.

## GitHub y publicación

- [ ] Configurar/verificar protección o ruleset de `main`: en la consulta actual, `main.protected=false` y el endpoint de rulesets devolvió `[]`.
- [ ] Revisar Settings → Pages y confirmar que la fuente sea GitHub Actions (no publicación desde una rama).
- [ ] Revisar Settings → Environments → `github-pages`; confirmar required reviewers, bypass y ramas de despliegue.
- [ ] Confirmar permisos globales de Actions y mantenerlos mínimos.

La integración usada para esta revisión no permite confirmar la configuración administrativa completa de Pages ni del Environment. `has_pages=true`, si aparece en los metadatos del repositorio, no prueba cuál es la fuente ni que haya una publicación activa.

## Salvaguardas permanentes

- El registro estudiantil activo no requiere aprobación de cuenta; no reactivar el flujo legado `registration_requests`.
- La revisión de votos es independiente del registro y los comentarios son privados.
- No inventar nombres, correos, grupos, participantes ni votos para completar datos faltantes.
- No compartir secretos ni almacenarlos en archivos versionados.
- Ningún candidato se publica solo por ser elegible. La revisión humana y el gate del Environment son controles distintos.
