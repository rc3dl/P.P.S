# P.P.S. · Promoción 2027

P.P.S. es la plataforma web de participación estudiantil de la Promoción 2027 del Pedro Pablo Sánchez, en La Chorrera, Panamá.

La aplicación reúne el registro de estudiantes, perfiles, propuestas, votaciones, resultados públicos y herramientas administrativas de la promoción.

## Funciones de la web

- Registro e inicio de sesión con Supabase Auth (Google OAuth y correo OTP).
- Perfil estudiantil y vinculación con participantes y grupos.
- Propuestas, opciones, imágenes y estados de votación.
- Votos con comentario privado y revisión administrativa.
- Resultados públicos y paneles administrativos.
- Directorio de participantes, importación/exportación CSV y administración del equipo.
- Centro de permisos para delegar capacidades a cuentas Admin y Co-owner.

## Requisitos

- Node.js 22.12 o superior.
- npm.
- Proyecto Supabase configurado con las migraciones de esta aplicación.

## Ejecutar localmente

1. Instala dependencias:

   ```sh
   npm ci
   ```

2. Copia `.env.example` a `.env.local` y configura:

   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   ```sh
   cp .env.example .env.local
   ```

   La clave publishable/anon está diseñada para el cliente. Nunca añadas una clave `service_role`, Client Secret, contraseña SMTP u otro secreto a una variable `VITE_*`.

3. Inicia la web:

   ```sh
   npm run dev
   ```

## Compilar

```sh
npm run build
npm run preview
```

## Supabase

Las migraciones de la aplicación están en `supabase/migrations/`. Incluyen registro estudiantil, perfiles, propuestas, votos, políticas de seguridad, directorio, recuentos y permisos del equipo.

Antes de aplicar migraciones en un proyecto remoto, compara el historial de migraciones y el estado real del proyecto. No ejecutes resets, reparaciones ni cambios DDL/DML en producción sin autorización explícita.

La configuración de Auth, las URL de redirección, RLS y Storage debe corresponder al dominio donde se publique la web.

## Publicación

La web está preparada para la ruta `/P.P.S/` de GitHub Pages. Vite aplica esa base cuando el entorno de compilación define `GITHUB_ACTIONS=true`; en local usa la raíz.

## Identidad visual

Dirección "institucional contemporánea": azul marino, amarillo de la cinta y crema de la insignia, con Archivo (títulos condensados) y Atkinson Hyperlegible Next (texto), ambas autoalojadas. Tokens, componentes, voz y reglas completas en [DESIGN.md](DESIGN.md); contexto de producto en [PRODUCT.md](PRODUCT.md). Los estilos viven en `src/styles/` (portada, páginas públicas) y `src/admin/` (panel); los recursos en `public/`.

## Vista previa sin Supabase (solo desarrollo)

En `npm run dev` sin `.env.local` la web **no** consulta el Supabase remoto. Para revisar la interfaz con datos sintéticos añade `?preview=` a la URL: `votante`, `nuevo`, `inactivo`, `visitante` o `admin` (p. ej. `http://localhost:5173/?preview=admin#admin`). Este modo no se incluye en la compilación de producción.
