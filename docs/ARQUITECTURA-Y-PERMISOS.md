# Arquitectura y permisos — P.P.S.

## Alcance

Proyecto independiente para las votaciones de la Promoción 2027 del Pedro Pablo Sánchez (P.P.S.), La Chorrera. No hereda configuración ni servicios de otros proyectos.

## Roles previstos

### Superadministrador
- Control total del sistema.
- Crear, editar, publicar, cerrar y administrar votaciones.
- Gestionar la lista de correos autorizados y los roles.
- Consultar todos los registros y estadísticas.
- Editar participantes y grupos.
- Corregir o anular votos únicamente mediante una acción administrativa explícita, auditada y justificada.

### Administrador secundario
- Consultar participantes.
- Corregir nombres completos y grupos.
- Añadir propuestas, candidatos u opciones que podrán ser sometidos a votación.
- Editar el contenido de las opciones que haya creado, sujeto al estado de publicación.
- Consultar resultados y estadísticas.
- No puede emitir, editar, eliminar ni anular votos.
- No puede administrar roles, correos autorizados ni parámetros críticos de las elecciones.

### Votante
- Iniciar sesión mediante Google.
- Completar nombre completo y grupo.
- Consultar la página de inicio del estudiante y los resultados públicos agregados.
- Emitir un único voto por elección.
- No puede consultar la identidad asociada a votos de otras personas.

## Reglas de integridad

- La identidad autenticada de Supabase será la identidad canónica del votante.
- La base de datos debe imponer una restricción única por (elección, usuario), no depender de validaciones visuales.
- El registro del voto será transaccional y comprobará que la elección esté abierta y la opción pertenezca a ella.
- Los votos individuales no se expondrán en la página pública. Los resultados públicos se entregarán como agregados.
- Los cambios administrativos se registrarán en una bitácora.
- Los privilegios de administrador secundario y superadministrador se comprobarán en el servidor/base de datos; ocultar botones no es un control de seguridad.
- Las opciones creadas por secundarios deben ser revisables/publicables según el flujo que se defina, sin alterar votos ya registrados.

## Orden de datos

Orden alfabético por letra del grupo (por ejemplo, 12° A, 12° B...) y, dentro de cada grupo, por nombre completo, ignorando diferencias de mayúsculas y acentos. La lista real de grupos se configurará con los datos oficiales cuando se proporcionen.

## Resultados en tiempo real

La vista pública mostrará un resumen agregado de todas las opciones de la votación visible, con conteos y porcentajes. La actualización se implementará con Supabase Realtime o una consulta agregada segura. No se publicarán nombres, correos ni identificadores de votantes.

## Excel

La exportación administrativa se ordenará por grupo y después por nombre completo. Los campos y hojas finales se definirán cuando estén disponibles los datos reales. El navegador no tendrá secretos de Microsoft ni credenciales privilegiadas.

## Servicios externos

Todavía no se ha conectado Supabase, Google OAuth, Microsoft Excel ni otro proveedor. No se deben añadir credenciales ficticias. Los archivos de configuración permanecerán en blanco hasta recibir valores reales.
