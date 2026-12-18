// Componentes públicos con Motion. Viven aparte de public-shared.jsx para que Motion
// solo se cargue con las páginas diferidas (Votaciones/Resultados) y no en la portada.
import { useLayoutEffect, useRef, useState } from "react";
import { animate, m, useMotionValue } from "motion/react";
import { prefersReducedMotion, spring } from "../motion/tokens.js";
import { CategoryArtwork } from "./public-shared.jsx";

export function CategoryJumpNav({ items, active, onSelect, purpose = "votaciones", loading = false }) {
  const navRef = useRef(null);
  const placed = useRef(false);
  // Solo la categoría elegida a mano hace el gesto del icono; al cargar la página, quieto.
  const [picked, setPicked] = useState(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const width = useMotionValue(0);
  const height = useMotionValue(0);
  const opacity = useMotionValue(0);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const place = (instant) => {
      const button = nav.querySelector('button[aria-pressed="true"]');
      if (!button) { opacity.jump(0); return; }
      const to = [button.offsetLeft, button.offsetTop, button.offsetWidth, button.offsetHeight];
      const values = [x, y, width, height];
      if (instant || prefersReducedMotion()) values.forEach((value, i) => { value.stop(); value.jump(to[i]); });
      else values.forEach((value, i) => animate(value, to[i], spring.indicator));
      opacity.jump(1);
    };
    place(!placed.current);
    placed.current = true;
    let skipFirst = true;
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      if (skipFirst) { skipFirst = false; return; }
      place(true);
    });
    ro?.observe(nav);
    return () => ro?.disconnect();
  }, [active, x, y, width, height, opacity]);

  return (
    <nav ref={navRef} className="pps-category-jump" aria-label="Saltar a una categoría" aria-busy={loading || undefined}>
      <m.span className="pps-category-jump-indicator" aria-hidden="true" style={{ x, y, width, height, opacity }} />
      {items.map((item) => (
        <button key={item.id} type="button" className={active === item.id ? (picked === item.id ? "is-active is-picked" : "is-active") : ""}
          aria-pressed={active === item.id} onClick={() => { if (active !== item.id) setPicked(item.id); onSelect(item.id); }}>
          <CategoryArtwork category={item.id}/>
          <span className="pps-category-jump-copy">
            <strong>{item.label}</strong>
            <small>{loading
              ? "Cargando…"
              : purpose === "resultados"
                ? item.count + (item.count === 1 ? " propuesta publicada" : " propuestas publicadas")
                : item.count + (item.count === 1 ? " propuesta" : " propuestas")}</small>
          </span>
        </button>
      ))}
    </nav>
  );
}

export function PublicVoteStamp({ status = "pending", fresh = false }) {
  const stampStatus = ["approved", "pending", "rejected"].includes(status) ? status : "pending";
  return (
    <m.span className="pps-vote-stamp" data-status={stampStatus} aria-hidden="true"
      initial={fresh ? { scale: 0.4, rotate: -16, opacity: 0 } : false}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ ...spring.stamp, delay: 0.2 }}>
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">
        {stampStatus === "approved" ? (
          <path d="M8 18.5 14.6 25 28 11.5" />
        ) : stampStatus === "rejected" ? (
          <path d="M11 11 25 25M25 11 11 25" />
        ) : (
          <>
            <circle cx="18" cy="18" r="10" />
            <path d="M18 12v6l4 2" />
          </>
        )}
      </svg>
      <small>VOTO</small>
    </m.span>
  );
}
