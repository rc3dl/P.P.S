# P.P.S. · Promoción 2027

Plataforma de participación y votaciones estudiantiles para el Pedro Pablo Sánchez (P.P.S.), La Chorrera, Panamá.

## Sitio y despliegue

**URL histórica de referencia:** https://rc3dl.github.io/P.P.S/

**Estado del pipeline en el repositorio:** publicación bloqueada. `.github/workflows/deploy.yml` es un interlock fail-closed que termina en `BLOCKED`; no construye, no sube un Pages artifact y no ejecuta una acción de despliegue. La configuración externa de GitHub Pages no está verificada desde la conexión disponible, por lo que esta documentación no afirma que Pages esté deshabilitado ni que exista una publicación automática vigente.

La auditoría de ingeniería conserva el build candidate como evidencia, pero un candidato, un build exitoso o la existencia de la URL no constituyen autorización de publicación. Mantén Pages y Deploy sin cambios hasta una autorización independiente.

El build acepta las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`; el cliente también utiliza la URL y la clave publishable del proyecto P.P.S. como valores de respaldo.

## Autenticación y registro estudiantil

- Inicio de sesión con Google mediante Supabase OAuth.
- Inicio de sesión por código OTP de seis dígitos enviado al correo.
- Persistencia y restauración de sesión.
- Al verificar su correo, el estudiante completa el registro escolar directamente; ya no se crea una solicitud de aprobación de cuenta.
- El registro exige primer nombre, segundo nombre, primer apellido, segundo apellido y un grupo del selector.
- La identidad completa se almacena en cuatro columnas independientes.
- Los grupos permitidos por la nueva inscripción son A–N, Ñ y O–Y.
- El registro se realiza con el RPC protegido `register_student_participant`; una fila nueva se crea activa y queda vinculada a la cuenta autenticada.
- Los participantes históricos se conservan. No se inventan segundos nombres ni segundos apellidos que no existan en los registros anteriores.

La autenticación de correo y la vinculación de invitaciones administrativas continúan verificándose desde Supabase. Consulta `docs/CONFIGURACION-PENDIENTE.md` para la configuración de proveedores.

## Perfil del estudiante

Las cuentas de estudiante vinculadas pueden abrir **Mi perfil** desde la tarjeta de sesión. La sección permite corregir primer nombre, segundo nombre, primer apellido, segundo apellido y grupo (A–Y, incluyendo Ñ). El correo se muestra como solo lectura. Al guardar se actualiza la sesión actual sin pedir un nuevo inicio de sesión.

## Votaciones y revisión administrativa

- Cada estudiante puede emitir un único voto por propuesta.
- Al enviar, el voto queda en estado `pending`.
- El estudiante puede añadir un comentario opcional de hasta 500 caracteres.
- El comentario permanece privado y asociado al voto.
- Solo el Owner puede aprobar o rechazar votos mediante el RPC protegido `review_vote`.
- Solo los votos con estado `approved` se suman a `vote_tallies` y aparecen en los recuentos oficiales.
- Los votos pendientes y rechazados no se contabilizan.
- La anulación de votos sigue reservada al Owner y conserva la auditoría.

## Administración y permisos

La jerarquía de permisos mantiene tres niveles administrativos:
- **Owner:** control completo; revisión, aprobación, apertura, cierre y publicación de resultados; gestión de cuentas y edición completa de participantes.
- **Co-owner:** conserva sus capacidades operativas, puede añadir participantes, corregir grupos, crear y enviar sus propios borradores e invitar Admin. No puede revisar propuestas, abrir votaciones ni asignar Owner/Co-owner.
- **Admin:** puede corregir únicamente el grupo de estudiantes, crear y editar sus propios borradores y enviarlos al Owner. No puede crear participantes, invitar cuentas, cambiar roles, revisar votos ni controlar votaciones.
- **Estudiante:** vota según las reglas actuales y puede actualizar desde **Mi perfil** sus cuatro campos de nombre/apellido y el grupo. El correo de autenticación y el rol no se editan desde el perfil.

La matriz visible en React no es una barrera de seguridad. La autorización correspondiente está preparada en la migración de RLS y triggers descrita en `docs/ADMIN-PROPUESTAS-PERFILES-PERMISOS.md`; esa migración sigue pendiente de prueba en una copia aislada de Supabase y no se ha aplicado a producción.

Los módulos de aprobación de solicitudes de registro se retiraron porque el alta escolar ahora es directa. Se conserva la tabla histórica `registration_requests` con sus registros previos; las cuentas autenticadas ya no pueden crear ni revisar solicitudes de ese tipo.

## Base de datos y seguridad

El proyecto Supabase mantiene RLS habilitado. Las operaciones de alta y revisión se realizan con funciones protegidas y privilegios mínimos:
- `register_student_participant`: solo cuenta autenticada con rol `student`, correo verificado, cuatro campos completos y grupo válido.
- `review_vote`: solo Owner; admite `approved` o `rejected` para un voto pendiente.
- Los triggers validan nombres y grupos para nuevos participantes, fuerzan `pending` en cada nuevo voto y mantienen los acumulados exclusivamente con votos aprobados.
- Las restricciones de voto único y las políticas RLS existentes se conservan.

La migración base de registro y revisión de votos está documentada en `supabase/migrations/20261212130000_student_registration_and_vote_review.sql`. La migración adicional de perfiles, grupos, propuestas y límites de roles está preparada en `supabase/migrations/20261212190000_admin_proposals_profiles_permissions.sql` dentro de la rama de trabajo; todavía requiere revisión y pruebas con el esquema real en Supabase aislado. Los cambios de identidad no rellenan campos históricos desconocidos.

El propietario inicial se asigna mediante las instrucciones de `docs/INICIALIZAR-PROPIETARIO.md`; no se concede automáticamente a ninguna cuenta.

## CSV de participantes

La importación y exportación del directorio usan cuatro campos separados:
1. Primer nombre
2. Segundo nombre
3. Primer apellido
4. Segundo apellido

También requieren correo y grupo. El archivo debe estar guardado como CSV UTF-8. Los grupos se validan contra la lista permitida y la Ñ se conserva. Los CSV antiguos que no incluyan los cuatro campos de nombres deben completarse antes de importarlos; el sistema no inventa nombres faltantes.

## Desarrollo local

Requiere Node.js 22.12 o superior.

```powershell
npm.cmd install
npm.cmd run dev
```

## Pruebas visuales y funcionales con Chromium

Las pruebas E2E usan Playwright Test y se ejecutan contra la aplicación compilada (dist) servida por vite preview; no utilizan una maqueta ni insertan/modifican datos de Supabase.

```powershell
npm.cmd install
npm.cmd run test:e2e:install
npm.cmd run test:unit
npm.cmd run build
npm.cmd run test:e2e
```

Para el modo interactivo:

```powershell
npm.cmd run test:e2e:ui
```

La suite comprueba Resultados en 1440×900, 390×844 y 320×700; navega entre Prendas, Nombres e Ideas libres; valida el conteo que corresponde a los datos publicados que devuelve Supabase; detecta errores de consola, excepciones y solicitudes fallidas; y comprueba las preferencias de movimiento reducido y la animación reversible de scroll. También recorre la navegación pública Inicio → Votaciones → Resultados → Inicio en escritorio y móvil, y comprueba la validación nativa de los formularios de acceso estudiantil y administrativo sin enviar OTP ni iniciar sesión.

Las capturas reales de Chromium se guardan en artifacts/screenshots/. El informe HTML y las trazas de fallos se generan en playwright-report/ y test-results/.

La rama de trabajo administrativa añade `tests/e2e/admin-proposals-profiles.spec.js`: siete escenarios con identidades y datos sintéticos para editar el perfil propio, corregir un grupo como Admin, editar el padrón completo como Owner, guardar/editar borradores propios, enviar propuestas, aprobar/abrir como Owner y devolver/rechazar. Estos tests interceptan los endpoints de Supabase; no prueban RLS ni escriben en la base real.

En GitHub Actions, Chromium se instala una sola vez en el trabajo de compilación con npx playwright install --with-deps chromium. Esta rama no habilita ni ejecuta Deploy; el bloqueo de publicación se conserva y cualquier integración futura debe pasar por el mecanismo de aprobación vigente.
