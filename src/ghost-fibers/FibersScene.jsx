import { useEffect } from "react";
import GhostFibers from "./GhostFibers.jsx";

/* Paleta P.P.S.: oro satinado (--silk-gold) sobre marino profundo. Los hilos son oro pálido, el cuerpo
   de la cinta oro medio y el segundo tono un azul marino claro que enlaza con la tarjeta de acceso.
   Movimiento más lento que el original (0,5 → 0,28): la pantalla es institucional, no un salvapantallas. */
const LOOK = {
  glowColor: "#e3b341",
  lineColor: "#ffe9a3",
  secondaryColor: "#5d79d1",
  gradient: "depth",
  speed: 0.28,
  rollSpeed: 0.1,
  flow: 0.25,
  layers: 3,
  twist: 1.2,
  threads: 84,
  fiberStyle: "dots",
  depthOfField: 0.5,
  hoverEffect: "focus",
  mouseInteraction: true,
  intro: true,
  particles: 0.45,
  sparkle: 0.3,
  glow: 1.3,
  brightness: 2.4,
  thickness: 1.5,
  scale: 1.15,
  vignette: 0.3,
  grain: 0.04,
  dpr: 1.5,
};

export default function FibersScene({ paused = false, onStatus }) {
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    onStatus?.(reduce ? "static" : "live");
  }, [onStatus]);

  const compact = typeof window !== "undefined" && window.innerWidth < 700;
  return <GhostFibers {...LOOK} threads={compact ? 44 : LOOK.threads} dpr={compact ? 1 : LOOK.dpr} paused={paused} />;
}
