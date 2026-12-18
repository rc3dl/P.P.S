import { flushSync } from "react-dom";
import { prefersReducedMotion } from "./tokens.js";

export function canViewTransition() {
  return typeof document !== "undefined" && typeof document.startViewTransition === "function" && !prefersReducedMotion();
}

/**
 * Ejecuta `update` (cambios de estado de React) dentro de una View Transition del mismo documento.
 * Sin soporte o con reduced-motion, aplica el cambio directamente. Nunca bloquea la navegación:
 * si la transición falla (nombres duplicados, timeout), el DOM ya quedó actualizado.
 */
export function withViewTransition(update) {
  if (!canViewTransition()) {
    update();
    return null;
  }
  try {
    const transition = document.startViewTransition(() => flushSync(update));
    transition.finished.catch(() => {});
    transition.ready.catch(() => {});
    return transition;
  } catch {
    update();
    return null;
  }
}
