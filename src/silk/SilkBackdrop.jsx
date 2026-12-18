import { lazy, Suspense } from "react";
import SilkFallback from "./SilkFallback.jsx";

/* El shader se carga diferido: la pantalla de acceso pinta primero su fondo azul y el
   formulario, y la cascada entra cuando llega su chunk (≈ 4 kB). */
const SilkScene = lazy(() => import("./SilkScene.jsx"));

/* status: "loading" | "live" | "static" | "fallback" */
export default function SilkBackdrop({ status, paused, onStatus }) {
  return (
    <div className={`silk-backdrop is-${status}`} aria-hidden="true">
      {status === "fallback" ? <SilkFallback /> : (
        <Suspense fallback={null}>
          <SilkScene paused={paused} onStatus={onStatus} />
        </Suspense>
      )}
    </div>
  );
}
