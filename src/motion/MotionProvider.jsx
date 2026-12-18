import { domAnimation, LazyMotion, MotionConfig } from "motion/react";

// domAnimation se carga de forma síncrona (≈15-18 kB gzip): animaciones, salidas y gestos hover/tap.
// No se usan layout ni drag de domMax: el indicador de pestañas y el arrastre de stickers se resuelven
// con motion values, así ningún contenido depende de un chunk diferido para hacerse visible.
export function MotionProvider({ children }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
