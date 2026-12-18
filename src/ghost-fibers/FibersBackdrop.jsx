import { lazy, Suspense } from "react";

/* GhostFibers (WebGL2) se carga diferido: la pantalla de acceso pinta primero su fondo azul y el
   formulario, y las fibras entran cuando llega su chunk. */
const FibersScene = lazy(() => import("./FibersScene.jsx"));

export const supportsWebGL2 = () => {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
};

/* status: "loading" | "live" | "static" | "fallback" (sin WebGL2: solo el degradado CSS) */
export default function FibersBackdrop({ status, paused, onStatus }) {
  return (
    <div className={`fibers-backdrop is-${status}`} aria-hidden="true">
      {status !== "fallback" && (
        <Suspense fallback={null}>
          <FibersScene paused={paused} onStatus={onStatus} />
        </Suspense>
      )}
    </div>
  );
}
