import { createClient } from "@supabase/supabase-js";

// Solo en desarrollo: ?preview=votante|nuevo|inactivo|visitante|admin usa datos sintéticos.
// `import.meta.env.DEV` es falso en producción, por lo que este módulo no entra en `dist/`.
const previewMode = import.meta.env.DEV && typeof window !== "undefined"
  ? new URLSearchParams(window.location.search).get("preview")
  : null;

// En producción (GitHub Pages) la URL y la clave publishable van como valores por defecto.
// En desarrollo hay que definirlas explícitamente en `.env.local`: así un `npm run dev`
// sin configurar nunca consulta el proyecto remoto por accidente.
const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL ||
  (import.meta.env.DEV ? "" : "https://arkojjyaqufiztrycksl.supabase.co")
).trim();
const publishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  (import.meta.env.DEV ? "" : "sb_publishable_WfvvuZPKyiEIVxiKS4PneQ_mEu1Ue3P")
).trim();

export const isSupabaseConfigured = Boolean(previewMode) || Boolean(supabaseUrl && publishableKey);

export const supabase = previewMode
  ? (await import("../dev/preview-client.js")).createPreviewClient(previewMode)
  : isSupabaseConfigured
    ? createClient(supabaseUrl, publishableKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: "pkce",
        },
      })
    : null;
