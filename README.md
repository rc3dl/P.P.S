# P.P.S. · Promoción 2027

P.P.S. es la plataforma de participación estudiantil de la Promoción 2027 del Pedro Pablo Sánchez, en La Chorrera, Panamá. Reúne el registro de estudiantes, las propuestas, las votaciones, la publicación de resultados y las herramientas administrativas de la promoción.

## Funciones de la aplicación

- Registro e inicio de sesión con Supabase Auth (Google OAuth y correo OTP).
- Perfil estudiantil y vinculación con participantes y grupos.
- Propuestas, opciones, imágenes y estados de votación.
- Votos con comentario privado y flujo administrativo de revisión.
- Resultados públicos y paneles administrativos.
- Directorio de participantes, importación/exportación CSV y administración de equipo.
- Centro de permisos para delegar capacidades a cuentas Admin y Co-owner.

## Requisitos

- Node.js 22.12 o superior.
- npm.
- Un proyecto Supabase configurado con las migraciones de esta aplicación.

## Desarrollo local

1. Instala las dependencias:

   ```sh
   npm ci
   ```

2. Copia `.env.example` a `.env.local` y configura las variables públicas del proyecto Supabase:

   ```sh
   cp .env.example .env.local
   ```

   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`

   La clave publishable/anon está diseñada para el cliente. Nunca añadas una clave `service_role`, Client Secret, contraseña SMTP u otro secreto a una variable `VITE_*`.

3. Inicia el servidor:

   ```sh
   npm run dev
   ```

## Compilación y pruebas

```sh
npm run test:unit
npm run build
npm run test:e2e
```

Para ejecutar las comprobaciones de aplicación en secuencia:

```sh
npm run verify:app
```

Las pruebas E2E usan Playwright y fixtures de Supabase controlados. Instala Chromium antes de ejecutarlas por primera vez:

```sh
npx playwright install chromium
```

Las pruebas SQL de `supabase/tests` verifican contratos de base de datos. Deben ejecutarse en una instancia de prueba aislada, nunca contra la base de datos de producción.

## Supabase

Las migraciones versionadas están en `supabase/migrations`. Incluyen los contratos de registro, perfiles, propuestas, votos, políticas de seguridad, directorio administrativo, recuentos y permisos del equipo.

Antes de aplicar migraciones en un proyecto remoto, compara el historial de migraciones y el estado real del proyecto. No ejecutes resets, reparaciones ni cambios DDL/DML en producción sin autorización explícita.

La configuración de Auth, las URL de redirección, RLS y Storage debe corresponder al dominio donde se publique la web.

## Publicación

El sitio está preparado para publicarse bajo la ruta `/P.P.S/` de GitHub Pages. Vite aplica esa base cuando el entorno de compilación define `GITHUB_ACTIONS=true`; en local usa la raíz.

La publicación debe realizarse con el proceso y las protecciones configuradas por el propietario del repositorio. Este código de aplicación no presupone ni modifica automáticamente esos controles.

## Identidad

Paleta azul y dorada de la Promoción 2027. El recurso de insignia se utiliza como parte de la experiencia de entrada; los componentes y estilos de la web viven en `src/` y los recursos estáticos en `public/`.
