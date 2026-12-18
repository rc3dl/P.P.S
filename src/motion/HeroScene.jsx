import { useCallback, useRef } from "react";
import { prefersReducedMotion } from "./tokens.js";

/*
 * Escena del hero de portada sin biblioteca de animación (0 kB en la carga inicial):
 * - Parallax: el puntero escribe --px/--py (-1…1) en el hero, una vez por fotograma; cada capa se
 *   desplaza según su profundidad con una transición CSS que se reorienta sola (suavizado tipo muelle).
 * - Stickers: entrada con spring CSS (linear()) al retirarse la intro; arrastre elástico con ratón/lápiz
 *   y vuelta con rebote mediante WAAPI. En táctil no se arrastran (el dedo sigue haciendo scroll).
 */

const SPRING_RELEASE = "linear(0, 0.08 2%, 0.32 6%, 0.66 11%, 0.95 16%, 1.13 21%, 1.19 25%, 1.17 29%, 1.09 35%, 1 42%, 0.96 48%, 0.955 52%, 0.97 58%, 1 67%, 1.01 75%, 1 88%, 1)";

export function useHeroPointer() {
  const frame = useRef(0);
  const onPointerMove = useCallback((event) => {
    if (event.pointerType !== "mouse") return;
    const node = event.currentTarget;
    const { clientX, clientY } = event;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const rect = node.getBoundingClientRect();
      node.style.setProperty("--px", (((clientX - rect.left) / rect.width) * 2 - 1).toFixed(3));
      node.style.setProperty("--py", (((clientY - rect.top) / rect.height) * 2 - 1).toFixed(3));
    });
  }, []);
  const onPointerLeave = useCallback((event) => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    event.currentTarget.style.setProperty("--px", "0");
    event.currentTarget.style.setProperty("--py", "0");
  }, []);
  return { onPointerMove, onPointerLeave };
}

export function HeroAmbient() {
  return (
    <div className="hero-ambient" aria-hidden="true">
      <span className="hero-light hero-light-b" />
      <span className="hero-light hero-light-a" />
      <span className="hero-ghost">2027</span>
    </div>
  );
}

const STICKERS = [
  { id: "a", label: "Prendas", rotate: -8, depth: 22, delay: 320 },
  { id: "b", label: "Nombres", rotate: 6, depth: -16, delay: 420 },
  { id: "c", label: "Ideas libres", rotate: -4, depth: 12, delay: 520 },
];

function Sticker({ item }) {
  const slotRef = useRef(null);

  const onPointerDown = (event) => {
    if (event.pointerType === "touch" || event.button !== 0) return;
    const slot = slotRef.current;
    const sticker = event.currentTarget;
    if (!slot) return;
    event.preventDefault();
    sticker.setPointerCapture?.(event.pointerId);
    // Si todavía vuelve a su sitio, se recoge donde está (interrumpible).
    const current = new DOMMatrixReadOnly(getComputedStyle(slot).transform === "none" ? undefined : getComputedStyle(slot).transform);
    slot.getAnimations().forEach((animation) => animation.cancel());
    const originX = event.clientX - current.m41 / 0.6;
    const originY = event.clientY - current.m42 / 0.6;
    let dx = current.m41;
    let dy = current.m42;
    const apply = () => { slot.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-14, Math.min(14, dx / 16))}deg)`; };
    apply();
    sticker.dataset.dragging = "";
    const move = (moveEvent) => {
      dx = (moveEvent.clientX - originX) * 0.6;
      dy = (moveEvent.clientY - originY) * 0.6;
      apply();
    };
    const release = () => {
      delete sticker.dataset.dragging;
      sticker.removeEventListener("pointermove", move);
      sticker.removeEventListener("pointerup", release);
      sticker.removeEventListener("pointercancel", release);
      const from = slot.style.transform;
      slot.style.transform = "";
      if (prefersReducedMotion() || !from) return;
      slot.animate([{ transform: from }, { transform: "translate(0px, 0px) rotate(0deg)" }], { duration: 760, easing: SPRING_RELEASE });
    };
    sticker.addEventListener("pointermove", move);
    sticker.addEventListener("pointerup", release);
    sticker.addEventListener("pointercancel", release);
  };

  return (
    <span ref={slotRef} className={`sticker-slot sticker-slot-${item.id}`} style={{ "--depth": item.depth }}>
      <span className={`sticker sticker-${item.id}`} style={{ "--r": `${item.rotate}deg`, "--delay": `${item.delay}ms` }} onPointerDown={onPointerDown}>
        {item.label}
      </span>
    </span>
  );
}

export function HeroCollage() {
  return (
    <div className="hero-collage" aria-hidden="true">
      <span className="hero-27-wrap">
        <span className="hero-27-mask"><span className="hero-27">27</span></span>
      </span>
      {STICKERS.map((item) => <Sticker key={item.id} item={item} />)}
    </div>
  );
}

/* Cinta "1946 · Por una patria grande · 2027": avanza con el scroll (CSS view timeline), nunca sola. */
export function HeroRibbon() {
  const groups = Array.from({ length: 10 }, (_, i) => i);
  return (
    <div className="hero-ribbon">
      <p className="sr-only">1946 · Por una patria grande · 2027</p>
      <div className="hero-ribbon-track" aria-hidden="true">
        {groups.map((i) => (
          <span className="hero-ribbon-group" key={i}>
            <span>1946</span><b>Por una patria grande</b><span>2027</span><i>✦</i>
          </span>
        ))}
      </div>
    </div>
  );
}
