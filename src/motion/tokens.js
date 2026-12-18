// Sistema de movimiento P.P.S. · valores únicos para JS (Motion) y espejo de los tokens CSS (--dur-*, --ease-*).
// Springs expresadas con visualDuration (s) + bounce: se leen como "cuánto tarda en verse" y "cuánto rebota".

export const spring = {
  press: { type: "spring", visualDuration: 0.15, bounce: 0 },
  lift: { type: "spring", visualDuration: 0.3, bounce: 0.2 },
  indicator: { type: "spring", visualDuration: 0.38, bounce: 0.14 },
  stamp: { type: "spring", visualDuration: 0.45, bounce: 0.38 },
  drop: { type: "spring", visualDuration: 0.6, bounce: 0.32 },
  release: { type: "spring", visualDuration: 0.5, bounce: 0.42 },
  // Seguimiento del puntero (parallax): masa ligera y amortiguado, sin oscilar.
  pointer: { stiffness: 140, damping: 22, mass: 0.5 },
};

export const ease = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.65, 0, 0.35, 1],
};

export const dur = {
  exit: 0.15,
  enter: 0.32,
  swap: 0.34,
  count: 0.9,
};

export const stagger = {
  list: 0.06,
};

export function prefersReducedMotion() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

export function hasFinePointer() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches);
}
