# Configuración pendiente

Esta lista registra lo que falta para activar el sistema. No crear ni conectar nada de los proveedores hasta recibir las credenciales y autorización del propietario.

## GitHub Pages
- [ ] Confirmar que Pages tenga como fuente **GitHub Actions** en Settings → Pages.
- [ ] Revisar la primera ejecución de Actions después del push a main.
- [ ] Confirmar URL pública y renderizado en móvil/escritorio.

## Supabase
- [ ] Recibir la URL del proyecto.
- [ ] Recibir la clave pública/publishable (nunca service_role).
- [ ] Preparar y revisar el esquema SQL, índices, funciones RPC, RLS y políticas.
- [ ] Aplicar el esquema solo tras autorización.
- [ ] Definir el correo del superadministrador y los correos de administradores secundarios.

## Google OAuth
- [ ] Crear/configurar OAuth cuando el propietario lo autorice.
- [ ] Registrar la URL de callback que indique Supabase.
- [ ] Configurar proveedor Google en Supabase.
- [ ] Probar login, cierre de sesión y persistencia de sesión.

## Datos escolares
- [ ] Recibir lista oficial de grupos 12°.
- [ ] Definir si se usará lista autorizada de estudiantes o registro libre validado.
- [ ] Definir las votaciones iniciales, sus opciones y fechas.

## Excel
- [ ] Acordar si Excel será una exportación .xlsx descargable o un libro de Microsoft 365 sincronizado.
- [ ] Definir columnas y hojas con el propietario.
- [ ] Configurar acceso solo para administradores autorizados.

## Reglas de publicación
- [ ] Definir si las opciones creadas por administradores secundarios se publican inmediatamente o requieren aprobación del superadministrador.
- [ ] Definir si los resultados públicos se muestran durante la votación o solo después de cerrarla.
