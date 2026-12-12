# Configuración pendiente

## Ya aplicado
- [x] Proyecto Supabase `PPS` activo en la cuenta Escuelas.
- [x] Esquema inicial, roles, tablas, índices, funciones, triggers y RLS.
- [x] Cliente `@supabase/supabase-js` integrado en React.
- [x] Inicio Google OAuth preparado en la web.
- [x] Inicio por correo OTP y verificación de código preparados en la web.
- [x] Restauración de sesión, comprobación de roles y solicitudes de registro escolar.
- [x] Build de GitHub Pages preparado para recibir variables públicas.

## Configuración manual requerida
- [ ] En Google Cloud, crear cliente OAuth de tipo Web.
- [ ] En Google, añadir como URI de redirección autorizada:
  `https://arkojjyaqufiztrycksl.supabase.co/auth/v1/callback`
- [ ] En Supabase → Authentication → Sign In / Providers → Google, activar proveedor y guardar Client ID + Client Secret.
- [ ] En Supabase → Authentication → URL Configuration, establecer Site URL `https://rc3dl.github.io/P.P.S/` y Redirect URL `https://rc3dl.github.io/P.P.S/**`.
- [ ] En Supabase → Authentication → Email Templates → Magic Link, usar `{{ .Token }}` para mostrar el código OTP.
- [ ] Configurar SMTP propio para entrega de correo de producción.
- [ ] Iniciar sesión con la cuenta elegida y ejecutar el procedimiento de `INICIALIZAR-PROPIETARIO.md`.
- [ ] Cargar los participantes autorizados o aprobar solicitudes de registro.

## Trabajo de aplicación pendiente
- [ ] Construir las pantallas de gestión de solicitudes, participantes, invitaciones y propuestas.
- [ ] Construir el flujo de votación y el tablero de resultados agregados.
- [ ] Probar los permisos con cuentas de cada rol y verificar la publicación móvil/escritorio.

## No publicar secretos
No guardar Client Secret de Google, credenciales SMTP ni claves Supabase secret/service_role en el repositorio ni en variables `VITE_*`. La clave publishable sí está diseñada para el cliente.
