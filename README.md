# P.P.S. · Promoción 2027

Plataforma independiente de participación y votaciones estudiantiles para el Pedro Pablo Sánchez (P.P.S.), La Chorrera, Panamá.

## Sitio y despliegue

**Sitio publicado:** https://rc3dl.github.io/P.P.S/

GitHub Pages está configurado para publicar mediante GitHub Actions. Cada actualización en `main` ejecuta la instalación, compilación de Vite y despliegue del directorio `dist/`.

Workflow: [Deploy P.P.S. to GitHub Pages](https://github.com/rc3dl/P.P.S/actions/workflows/deploy.yml)

## Estado de la aplicación

- Interfaz pública inicial: Inicio, Votaciones y Resultados.
- Vista de acceso administrativo con descripción de permisos.
- Diálogo de identificación escolar preparado visualmente; todavía no procesa ni guarda datos.
- Diseño adaptable, navegación móvil accesible, microinteracciones y respeto por la preferencia de movimiento reducido.
- Identidad provisional P.P.S. · Promoción 2027, con favicon propio.
- No se muestran resultados, participantes ni cifras ficticias.

La aplicación todavía no permite votar ni iniciar sesión. La autenticación, el panel real y los resultados en tiempo real se activarán después de configurar los servicios externos y revisar sus permisos.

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

## Integraciones pendientes

No se han creado proyectos, tablas ni credenciales externas.

- **Supabase:** falta recibir la URL y la clave pública del proyecto. Se prepararán el esquema, restricciones, funciones y políticas RLS antes de conectarlo.
- **Google OAuth:** se configurará a través de Supabase cuando el propietario entregue y autorice las credenciales.
- **Excel:** se definirá la integración y el formato de exportación ordenado por grupo y nombre cuando exista la fuente real de participantes y votos.

## Seguridad prevista

- Un voto por estudiante y elección, reforzado con una restricción única en la base de datos.
- Los resultados públicos solo expondrán datos agregados.
- Los administradores secundarios podrán corregir nombres/grupos y añadir propuestas u opciones, pero no modificar votos ni gestionar permisos.
- El superadministrador conservará el control total.
- Los permisos se validarán en la base de datos; ocultar botones en la interfaz no será suficiente.
- No se deben colocar claves privadas, secretos OAuth ni credenciales de servicio en variables `VITE_*` ni en el repositorio.
