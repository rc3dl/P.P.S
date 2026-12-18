import { useEffect, useState } from "react";

/** true la primera vez que el elemento entra en pantalla (y se queda en true). */
export function useInViewOnce(ref, { margin = "0px 0px -10% 0px", amount = 0.15, disabled = false } = {}) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (disabled || inView) return undefined;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") { setInView(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setInView(true); io.disconnect(); }
    }, { rootMargin: margin, threshold: amount });
    io.observe(node);
    return () => io.disconnect();
  }, [ref, margin, amount, disabled, inView]);
  return inView;
}

/** Marca data-offscreen en el elemento para pausar animaciones continuas fuera de pantalla (sin re-render). */
export function usePauseOffscreen(ref) {
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([entry]) => {
      node.toggleAttribute("data-offscreen", !entry.isIntersecting);
    });
    io.observe(node);
    return () => io.disconnect();
  }, [ref]);
}

/* Estado de la intro en <html data-intro>: el CSS del hero espera a que deje de ser "on".
   "on" mientras la insignia cubre la pantalla; "out" durante la salida; sin atributo después. */
export function setIntroPhase(phase) {
  if (typeof document === "undefined") return;
  if (phase === "done") delete document.documentElement.dataset.intro;
  else document.documentElement.dataset.intro = phase;
}
