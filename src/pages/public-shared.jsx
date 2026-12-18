import React, { useEffect, useId, useRef, useState } from "react";

export const PROPOSAL_CATEGORIES = [
  { id: "prenda", label: "Prendas", eyebrow: "01 · VESTUARIO", description: "Diseños y piezas que podrían formar parte del uniforme o recuerdo de la promoción." },
  { id: "nombre", label: "Nombres", eyebrow: "02 · IDENTIDAD", description: "Nombres, conceptos y formas de llamar aquello que nos representará." },
  { id: "libre", label: "Ideas libres", eyebrow: "03 · PROPUESTAS ABIERTAS", description: "Ideas que no encajan en las otras categorías, pero pueden mejorar nuestra promoción." },
];

export function Icon({ name, size = 18 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: false,
  };
  const paths = {
    arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    chart: <><path d="M4 19V5" /><path d="M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    crown: <><path d="m2 8 5 4 5-8 5 8 5-4-2 12H4L2 8Z" /><path d="M4 20h16" /></>,
    "user-check": <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="m16 11 2 2 4-4" /></>,
    "user-plus": <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M19 8v6" /><path d="M22 11h-6" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
    menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
    close: <><path d="m18 6-12 12" /><path d="m6 6 12 12" /></>,
    google: <><path d="M20.2 12.2a8.2 8.2 0 1 1-2.4-5.8" /><path d="M20.2 4.5v5.2H15" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    vote: <><path d="M5 4h14v16H5z" /><path d="m8 12 2.5 2.5L16 9" /></>,
  };
  if (!paths[name]) {
    if (import.meta.env.DEV) console.warn(`[P.P.S.] Icon desconocido: "${name}"`);
    return null;
  }
  return <svg {...common}>{paths[name]}</svg>;
}

export function EmptyState({ icon = "chart", title, text }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon name={icon} size={22} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}


export function formatPublicDate(value, includeTime = true) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const options = includeTime
    ? { dateStyle: "medium", timeStyle: "short" }
    : { dateStyle: "medium" };
  return new Intl.DateTimeFormat("es-PA", options).format(date);
}

export function Brand() {
  return (
    <a className="brand" href="#inicio" aria-label="P.P.S. Promoción 2027, ir al inicio">
      <span className="brand-mark" aria-hidden="true">27</span>
      <span className="brand-copy"><strong>P.P.S.</strong><small>Promoción 2027</small></span>
    </a>
  );
}

export function SiteHeader({ active, onNavigate, variant }) {
  const links = [{ id: "votaciones", label: "Votaciones" }, { id: "resultados", label: "Resultados" }];
  return (
    <header className={`site-header${variant ? ` site-header-${variant}` : ""}`}>
      <div className="wrap site-header-inner">
        <Brand />
        <nav className="site-nav" aria-label="Navegación principal">
          {links.map((link) => (
            <button key={link.id} type="button" className={active === link.id ? "is-active" : ""}
              aria-current={active === link.id ? "page" : undefined} onClick={() => onNavigate(link.id)}>
              {link.label}
              {active === link.id && <span className="site-nav-underline" aria-hidden="true" />}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function PublicPageNav({ active, onNavigate }) {
  return <SiteHeader active={active} onNavigate={onNavigate} />;
}

/* Familia de iconos de categoría (P.P.S.): rejilla de 48, trazo 2,5 con extremos redondeados,
   cuerpo con relleno tenue + contorno + un único detalle de acento. Cada icono tiene una pieza
   que se mueve (ver motion.css · "Iconos de categoría"): la camiseta y la etiqueta se balancean
   desde su punto de cuelgue; la bombilla enciende sus rayos. Se ven completos sin animación. */
const CATEGORY_ICON_PATHS = {
  prenda: {
    body: "M18 10.5 10 13.8 5.5 21.6l5.8 3.4 2.2-2.4V38a2 2 0 0 0 2 2h17a2 2 0 0 0 2-2V22.6l2.2 2.4 5.8-3.4L38 13.8l-8-3.3c-1.3 2.5-3.5 3.8-6 3.8s-4.7-1.3-6-3.8Z",
  },
  nombre: {
    body: "M18.2 12H39a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H18.2a3 3 0 0 1-2.2-1L7.2 26a3 3 0 0 1 0-4l8.8-9a3 3 0 0 1 2.2-1Z",
  },
  libre: {
    body: "M18.5 32.2c-3.6-2.3-6-6.3-6-10.9a11.5 11.5 0 0 1 23 0c0 4.6-2.4 8.6-6 10.9V35h-11Z",
  },
};

export function CategoryIconGlyph({ category }) {
  const id = CATEGORY_ICON_PATHS[category] ? category : "libre";
  const { body } = CATEGORY_ICON_PATHS[id];
  return (
    <svg viewBox="0 0 48 48" focusable="false" aria-hidden="true">
      {id === "libre" ? (
        <>
          <path className="cat-ic-accent cat-ic-rays" d="M24 3.5v3M10.3 9.3l2.1 2.1M37.7 9.3l-2.1 2.1M4.5 22.5h3M40.5 22.5h3"/>
          <path className="cat-ic-fill" d={body}/>
          <path className="cat-ic-line" d={body}/>
          <path className="cat-ic-line" d="M19 39.5h10M21 43.5h6"/>
          <path className="cat-ic-accent cat-ic-filament" d="M20.5 25.5c1.2 1.6 2.3 1.6 3.5 0s2.3-1.6 3.5 0"/>
        </>
      ) : (
        <g className="cat-ic-swing">
          <path className="cat-ic-fill" d={body}/>
          <path className="cat-ic-line" d={body}/>
          {id === "prenda"
            ? <path className="cat-ic-accent" d="M27.5 22.5h4"/>
            : <>
                <circle className="cat-ic-line" cx="15.5" cy="24" r="2"/>
                <path className="cat-ic-accent" d="M23 20.5h13M23 27.5h8.5"/>
              </>}
        </g>
      )}
    </svg>
  );
}

/* Sello de categoría de la cabecera (solo escritorio): círculo con filo dorado, como la insignia.
   Al cambiar de categoría se monta de nuevo (key) y el icono hace su gesto una vez. */
export function CategoryMedallion({ category }) {
  return (
    <div className="pps-public-page-hero-art" aria-hidden="true">
      <span className="pps-hero-medal cat-ic-play" key={category}>
        <CategoryArtwork category={category}/>
      </span>
    </div>
  );
}

export function CategoryArtwork({ category }) {
  return (
    <span className={`pps-category-art pps-category-art-${category}`} aria-hidden="true">
      <CategoryIconGlyph category={category}/>
    </span>
  );
}

export function ProposalImage({ imageUrl, title, seed }) {
  return (
    <div className="public-proposal-image">
      {imageUrl
        ? <img src={imageUrl} alt={`Imagen de la propuesta ${title}`} loading="lazy" decoding="async" />
        : <ProposalCover seed={seed || title} title={title} />}
    </div>
  );
}

function hashSeed(value) {
  let h = 2166136261;
  for (const ch of String(value)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* Portada determinista para una prenda sin foto (misma propuesta, misma portada), sin red ni coste de imagen.
   La prenda es el mismo dibujo de la familia de iconos, centrada y entera dentro del encuadre;
   el fondo varía (rayas, puntos o anillos) con muy poco contraste para que no compita con la tarjeta. */
export function ProposalCover({ seed, title }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const h = hashSeed(seed);
  const variant = h % 3;
  return (
    <svg className="pps-cover" viewBox="0 0 320 180" role="img" preserveAspectRatio="xMidYMid slice"
      aria-label={`La propuesta ${title} no tiene foto; se muestra una ilustración de prenda.`}>
      <defs>
        <pattern id={`cv-${uid}`} width={variant === 1 ? 14 : 16} height={variant === 1 ? 14 : 16} patternUnits="userSpaceOnUse"
          patternTransform={variant === 0 ? "rotate(40)" : undefined}>
          {variant === 1
            ? <circle className="pps-cover-dot" cx="7" cy="7" r="1.4" />
            : <rect className="pps-cover-stripe" width="5" height="16" />}
        </pattern>
        <radialGradient id={`cg-${uid}`} cx="50%" cy="48%" r="55%">
          <stop offset="0" className="pps-cover-glow-in" />
          <stop offset="1" className="pps-cover-glow-out" />
        </radialGradient>
      </defs>
      <g className="pps-cover-pattern">
        {variant === 2
          ? Array.from({ length: 8 }, (_, i) => (
              <circle key={i} cx="160" cy="88" r={40 + i * 22} className="pps-cover-ring" />
            ))
          : <rect x="-40" y="-40" width="400" height="260" fill={`url(#cv-${uid})`} />}
      </g>
      <rect width="320" height="180" fill={`url(#cg-${uid})`} />
      <g transform="translate(160 90) scale(2.6) translate(-24 -25)">
        <g className="pps-cover-piece cat-ic-swing">
          <path className="cat-ic-fill" d={CATEGORY_ICON_PATHS.prenda.body}/>
          <path className="cat-ic-line" d={CATEGORY_ICON_PATHS.prenda.body}/>
          <path className="cat-ic-accent" d="M27.5 22.5h4"/>
        </g>
      </g>
      <text className="pps-cover-tag" x="20" y="164">Sin foto</text>
    </svg>
  );
}

export function CategoryEmpty({ category, isResults = false }) {
  const copy = {
    prenda: {
      voteTitle: "Todavía no hay prendas abiertas",
      voteText: "Cuando se abra una propuesta de vestuario, aparecerá aquí con sus imágenes y detalles.",
      resultTitle: "Aún no hay resultados de prendas",
      resultText: "Los resultados de vestuario aparecerán aquí cuando exista una propuesta cerrada y publicada.",
    },
    nombre: {
      voteTitle: "Todavía no hay nombres abiertos",
      voteText: "Cuando se abra una propuesta de nombre para la generación, podrás revisarla y apoyarla aquí.",
      resultTitle: "Aún no hay resultados de nombres",
      resultText: "Los nombres propuestos aparecerán aquí cuando sus resultados sean publicados oficialmente.",
    },
    libre: {
      voteTitle: "Todavía no hay ideas abiertas",
      voteText: "Las ideas libres aparecerán aquí cuando se habiliten nuevas propuestas para la promoción.",
      resultTitle: "Aún no hay resultados de ideas",
      resultText: "Los resultados de las ideas libres se mostrarán aquí cuando sean publicados.",
    },
  }[category.id];
  return (
    <div className={`pps-category-empty pps-category-empty-${category.id}`} role="status">
      <CategoryArtwork category={category.id}/>
      <div>
        <span className="pps-category-empty-kicker">{isResults ? "Publicación pendiente" : "Sin propuestas abiertas"}</span>
        <h3>{isResults ? copy.resultTitle : copy.voteTitle}</h3>
        <p>{isResults ? copy.resultText : copy.voteText}</p>
      </div>
    </div>
  );
}


/* Movimiento: aparición al hacer scroll (una sola vez) */
export function Reveal({ as: Tag = "div", delay = 0, className = "", children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") { setShown(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); io.disconnect(); }
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.08 });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${shown ? "is-in" : ""} ${className}`} style={{ "--reveal-delay": `${delay}ms` }} {...rest}>{children}</Tag>;
}
