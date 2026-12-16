# Configuración de la aplicación P.P.S.

Esta guía cubre los servicios necesarios para que la web funcione. No representa una comprobación del estado actual de los proveedores externos.

## Variables del cliente

Copia `.env.example` a `.env.local` y configura:

- `VITE_SUPABASE_URL`: URL del proyecto Supabase de P.P.S.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: clave publishable/anon del cliente.

Las variables con prefijo `VITE_` se incorporan al bundle público. Nunca introduzcas claves `service_role`, Client Secret, contraseñas SMTP ni credenciales privadas en ellas.

## Supabase Auth

Configura el proveedor de Google OAuth o correo OTP que use el proyecto. La URL del sitio y las URLs de redirección deben incluir el dominio y la ruta donde se publique P.P.S. Para GitHub Pages, la ruta del proyecto es:

`https://rc3dl.github.io/P.P.S/`

Verifica que la plantilla de correo corresponda al flujo OTP utilizado por la aplicación y que el SMTP de producción tenga capacidad suficiente.

## Base de datos, seguridad y Storage

- Aplica y verifica las migraciones de `supabase/migrations/` en orden.
- Comprueba las políticas RLS y los permisos de las funciones RPC.
- Configura el almacenamiento de imágenes de propuestas y sus políticas.
- Usa cuentas y datos sintéticos para probar registro, permisos, votación y revisión.
- No uses votos reales ni datos personales de estudiantes para pruebas.

La presencia de un archivo SQL en el repositorio no demuestra que esté aplicado en el proyecto remoto. Compara siempre el historial remoto antes de aplicar migraciones.

## Cuenta Owner

La aplicación no asigna automáticamente el rol Owner. Sigue la guía [Inicializar la cuenta propietaria](INICIALIZAR-PROPIETARIO.md) y utiliza únicamente una identidad controlada por el propietario legítimo del proyecto.

## GitHub Pages

Vite compila con la ruta base `/P.P.S/` cuando `GITHUB_ACTIONS=true`. La configuración de Pages debe servir el artefacto de producción compilado con esa base. La publicación no debe realizarse desde una compilación local sin verificar su configuración de entorno.
