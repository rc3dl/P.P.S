import React from "react";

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

export function PublicPageNav({ active, onNavigate }) {
  const links = [{ id: "inicio", label: "Inicio" }, { id: "votaciones", label: "Votaciones" }, { id: "resultados", label: "Resultados" }];
  return (
    <nav className="public-page-nav" aria-label="Navegación principal">
      {links.map((link, index) => (
        <button key={link.id} type="button" className={active === link.id ? "is-active" : ""}
          aria-current={active === link.id ? "page" : undefined} onClick={() => onNavigate(link.id)}>
          <span className="pps-public-nav-index">0{index + 1}</span><span>{link.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function CategoryArtwork({ category }) {
  return (
    <span className={`pps-category-art pps-category-art-${category}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" focusable="false">
        {category === "prenda" ? (
          <>
            <path className="pps-art-shadow" d="M29 19 41 12h18l12 7 15 12-11 17-10-7v39H35V41l-10 7-11-17 15-12Z"/>
            <path className="pps-art-piece" d="M29 19 41 12h18l12 7 15 12-11 17-10-7v39H35V41l-10 7-11-17 15-12Z"/>
            <path className="pps-art-seam" d="M41 13c1.4 7.5 4.4 11.5 9 11.5s7.6-4 9-11.5M35 41v39m30-39v39M25 48l-8-17m58 17 8-17"/>
            <path className="pps-art-detail" d="M58 53h10v12H58z"/>
            <circle className="pps-art-stud" cx="63" cy="59" r="2"/>
          </>
        ) : category === "nombre" ? (
          <>
            <g transform="rotate(-8 47 50)">
              <rect className="pps-art-shadow" x="19" y="19" width="47" height="59" rx="4"/>
              <rect className="pps-art-card" x="16" y="15" width="47" height="59" rx="4"/>
              <path className="pps-art-card-line" d="M23 23h33"/>
              <text className="pps-art-letter" x="26" y="61">P</text>
            </g>
            <g transform="rotate(8 59 52)">
              <rect className="pps-art-card-back" x="48" y="28" width="36" height="48" rx="4"/>
              <text className="pps-art-monogram" x="66" y="61" textAnchor="middle">N</text>
            </g>
            <path className="pps-art-spark" d="m75 14 2.5 6.5L84 23l-6.5 2.5L75 32l-2.5-6.5L66 23l6.5-2.5L75 14Z"/>
          </>
        ) : (
          <>
            <ellipse className="pps-art-orbit" cx="50" cy="50" rx="37" ry="19" transform="rotate(-28 50 50)"/>
            <ellipse className="pps-art-orbit-secondary" cx="50" cy="50" rx="27" ry="36" transform="rotate(33 50 50)"/>
            <circle className="pps-art-core" cx="50" cy="50" r="10"/>
            <circle className="pps-art-node" cx="19" cy="34" r="5"/>
            <circle className="pps-art-node-secondary" cx="77" cy="24" r="4"/>
            <circle className="pps-art-node" cx="69" cy="82" r="3"/>
            <path className="pps-art-spark" d="m50 9 2.8 7.2L60 19l-7.2 2.8L50 29l-2.8-7.2L40 19l7.2-2.8L50 9Z"/>
          </>
        )}
      </svg>
    </span>
  );
}

export function PublicPageHero({
  page,
  activeCategory,
  eyebrow,
  categoryEyebrow,
  title,
  highlight,
  description,
  footerItems = [],
  testId,
}) {
  const category = PROPOSAL_CATEGORIES.some((item) => item.id === activeCategory)
    ? activeCategory
    : PROPOSAL_CATEGORIES[0].id;

  return (
    <header
      className={`pps-public-page-hero pps-public-page-hero--${page} pps-category-context-${category}`}
      data-testid={testId}
    >
      <div className="pps-public-page-hero-copy">
        <span className="pps-public-eyebrow">{eyebrow}</span>
        <span className="pps-public-step">{categoryEyebrow}</span>
        <h1>{title}<br /><em>{highlight}</em></h1>
        <p>{description}</p>
        {footerItems.length > 0 && (
          <div className="pps-public-hero-foot">
            {footerItems.map((item, index) => (
              <span key={item}>
                {index === 0 && <i aria-hidden="true" />}
                {item}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="pps-public-page-hero-art" aria-hidden="true">
        <span className="pps-public-hero-art-label">PROMOCIÓN</span>
        <strong>27</strong>
        <span className="pps-public-hero-art-year">2027 · PANAMÁ</span>
      </div>
    </header>
  );
}

export function ProposalImage({ imageUrl, title }) {
  return (
    <div className="public-proposal-image">
      {imageUrl
        ? <img src={imageUrl} alt={`Imagen de la propuesta ${title}`} loading="lazy" />
        : <div
            className="public-proposal-image-empty"
            role="img"
            aria-label={`La propuesta ${title} no tiene una imagen disponible.`}
          >
            <span>P.P.S.</span>
            <small>PROPUESTA DE VESTUARIO</small>
          </div>}
    </div>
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
        <span className="pps-category-empty-kicker">{isResults ? "PUBLICACIÓN PENDIENTE" : "CATEGORÍA DISPONIBLE"}</span>
        <h3>{isResults ? copy.resultTitle : copy.voteTitle}</h3>
        <p>{isResults ? copy.resultText : copy.voteText}</p>
      </div>
      <span className="pps-category-empty-number" aria-hidden="true">/ 2027</span>
    </div>
  );
}

export function CategoryJumpNav({ items, active, onSelect, purpose = "votaciones", loading = false }) {
  return (
    <nav className="pps-category-jump" aria-label="Saltar a una categoría" aria-busy={loading || undefined}>
      {items.map((item) => (
        <button key={item.id} type="button" className={active === item.id ? "is-active" : ""}
          aria-pressed={active === item.id} onClick={() => onSelect(item.id)}>
          <CategoryArtwork category={item.id}/>
          <span className="pps-category-jump-copy">
            <strong>{item.label}</strong>
            <small>{loading
              ? "Cargando…"
              : purpose === "resultados"
                ? item.count + (item.count === 1 ? " propuesta publicada" : " propuestas publicadas")
                : item.count + (item.count === 1 ? " propuesta" : " propuestas")}</small>
          </span>
          <span className="pps-category-jump-arrow" aria-hidden="true">↗</span>
        </button>
      ))}
    </nav>
  );
}

export function PublicVoteStamp({ status = "pending" }) {
  const stampStatus = ["approved", "pending", "rejected"].includes(status) ? status : "pending";
  return (
    <span className="pps-vote-stamp" data-status={stampStatus} aria-hidden="true">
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
    </span>
  );
}

