# P.P.S. · Promoción 2027

Plataforma independiente de votaciones estudiantiles para el Pedro Pablo Sánchez (P.P.S.), La Chorrera, Panamá.

## Estado actual

La primera base visual y la canalización de GitHub Pages están preparadas. La autenticación, la base de datos y el panel con datos reales permanecen desconectados hasta recibir las credenciales y los correos de administración.

- Sitio público para la Promoción 2027.
- Vistas iniciales de Inicio, Votaciones, Resultados y Administración.
- Preparación de acceso con Google (todavía deshabilitado).
- Diseño adaptable con microinteracciones y soporte para movimiento reducido.
- Workflow para compilar y publicar en GitHub Pages al actualizar `main`.

## Desarrollo local

Requiere Node.js 22.12 o superior.

```bash
npm install
npm run dev
```

Para comprobar la compilación:

```bash
npm run build
npm run preview
```

## GitHub Pages

El repositorio usa el workflow `.github/workflows/deploy.yml`. En GitHub abre:

**Settings → Pages → Build and deployment → Source → GitHub Actions**

Selecciona **GitHub Actions** como fuente de publicación. Después de cada push a `main`, el workflow construye `dist/` y despliega la página.

URL prevista: https://rc3dl.github.io/P.P.S/

La ruta base `/P.P.S/` ya está configurada en Vite para la publicación de GitHub Actions.

## Integraciones pendientes

No se han creado proyectos, tablas ni credenciales externas.

- Supabase: falta URL y clave pública del proyecto; las políticas de seguridad se prepararán antes de conectar.
- Google OAuth: se configurará a través de Supabase cuando se reciban las credenciales.
- Excel: se definirá exportación ordenada por grupo y nombre cuando exista la fuente real de participantes y votos.

**Seguridad:** nunca coloques claves privadas, secretos de OAuth ni credenciales de servicio en variables `VITE_*` o en el repositorio.
