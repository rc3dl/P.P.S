import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "./tokens.js";
import { useInViewOnce } from "./hooks.js";

const easeOutQuint = (p) => 1 - Math.pow(1 - p, 5); // aproxima --ease-out (0.23, 1, 0.32, 1)

/**
 * Número que cuenta hasta su valor.
 * - Sin re-render por fotograma: escribe textContent vía ref.
 * - Sin parpadeo: el primer pintado ya muestra `from` cuando va a animar.
 * - `play` permite compartir el disparador con otra pieza (p. ej. su barra); si se omite, se observa a sí mismo.
 * - Lectores de pantalla: leen el valor final; la cifra que cuenta está oculta para ellos.
 */
export function AnimatedNumber({ value, from = 0, play, duration = 900, className = "" }) {
  const target = Math.round(Number(value) || 0);
  const ref = useRef(null);
  const wrapRef = useRef(null);
  const initial = useRef(null);
  if (initial.current === null) initial.current = !prefersReducedMotion() && target !== from ? from : target;
  const shown = useRef(initial.current);
  const selfInView = useInViewOnce(wrapRef, { disabled: play !== undefined });
  const active = play === undefined ? selfInView : play;

  useEffect(() => {
    const node = ref.current;
    if (!node || !active) return undefined;
    const start = shown.current;
    if (start === target) return undefined;
    if (prefersReducedMotion()) {
      node.textContent = String(target);
      shown.current = target;
      return undefined;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const next = Math.round(start + (target - start) * easeOutQuint(p));
      if (next !== shown.current) { node.textContent = String(next); shown.current = next; }
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, target, duration]);

  return (
    <span ref={wrapRef} className={`pps-num ${className}`}>
      <span ref={ref} aria-hidden="true">{initial.current}</span>
      <span className="sr-only">{target}</span>
    </span>
  );
}
