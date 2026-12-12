# P.P.S. · Promoción 2027

Plataforma independiente de participación y votaciones estudiantiles para el Pedro Pablo Sánchez (P.P.S.), La Chorrera, Panamá.

## Sitio y despliegue

**Sitio publicado:** https://rc3dl.github.io/P.P.S/

GitHub Pages publica desde `main` mediante GitHub Actions. El build acepta las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`; el cliente también utiliza la URL y la clave publishable del proyecto PPS como valores de respaldo.

## Autenticación ya conectada en la aplicación

- Supabase JS `2.120.0` integrado.
- Inicio de sesión Google mediante Supabase OAuth.
- Inicio de sesión por código OTP de seis dígitos enviado por correo.
- Persistencia y restauración de sesión.
- Verificación del rol de la cuenta e invitaciones de administración.
- Solicitud de registro escolar al completar nombre, apellido y grupo.
- La cuenta no puede votar hasta quedar vinculada a un participante activo.

La plantilla de correo OTP y Google OAuth todavía requieren configuración en el panel de Supabase/Google. Consulta `docs/CONFIGURACION-PENDIENTE.md`.

## Base de datos y seguridad

El esquema inicial ya está aplicado en el proyecto Supabase `PPS`:
- Perfiles de rol: owner, coowner, admin, student.
- Invitaciones de administrador vinculadas al correo.
- Participantes autorizados y solicitudes de registro.
- Propuestas, opciones, votos y conteos agregados.
- Restricción única de un voto por estudiante y votación.
- Políticas RLS para limitar el acceso por rol.
- Bitácora de cambios administrativos.

El propietario inicial debe asignarse después de iniciar sesión, mediante el procedimiento de `docs/INICIALIZAR-PROPIETARIO.md`. No se ha asignado automáticamente a ninguna cuenta.

## Pendiente para terminar la puesta en marcha

- Configurar la plantilla OTP y SMTP de producción.
- Registrar Google OAuth Client ID/Secret en Supabase.
- Establecer Site URL y Redirect URLs.
- Designar la cuenta propietaria inicial.
- Añadir los participantes autorizados.
- Terminar las pantallas administrativas de gestión de participantes, propuestas e invitaciones.
- Implementar la interfaz de consulta de propuestas, emisión de votos y resultados agregados.
- Ejecutar pruebas de extremo a extremo en producción.

## Desarrollo local

Requiere Node.js 22.12 o superior.

```bash
npm.cmd install
npm.cmd run dev
```
