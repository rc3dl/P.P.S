import { useEffect, useRef, useState } from "react";

const navItems = [
  ["inicio", "Inicio"],
  ["votaciones", "Votaciones"],
  ["resultados", "Resultados"],
];

const validPages = new Set(["inicio", "votaciones", "resultados", "admin"]);

function Icon({ name, size = 18 }) {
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
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
    menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
    close: <><path d="m18 6-12 12" /><path d="m6 6 12 12" /></>,
    google: <><path d="M20.2 12.2a8.2 8.2 0 1 1-2.4-5.8" /><path d="M20.2 4.5v5.2H15" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    vote: <><path d="M5 4h14v16H5z" /><path d="m8 12 2.5 2.5L16 9" /></>,
  };
  return <svg {...common}>{paths[name] ?? null}</svg>;
}

function Brand() {
  return (
    <a className="brand" href="#inicio" aria-label="P.P.S. Promoción 2027, inicio">
      <span className="brand-mark"><span>P</span><i>27</i></span>
      <span className="brand-copy"><strong>P.P.S.</strong><small>PROMOCIÓN 2027</small></span>
    </a>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="section-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

function EmptyState({ icon = "chart", title, text }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon name={icon} size={22} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function App() {
  const [page, setPage] = useState("inicio");
  const [loginOpen, setLoginOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [group, setGroup] = useState("");
  const firstFieldRef = useRef(null);
  const lastFocusRef = useRef(null);

  useEffect(() => {
    const syncPage = () => {
      const requested = window.location.hash.slice(1) || "inicio";
      setPage(validPages.has(requested) ? requested : "inicio");
      setMenuOpen(false);
    };
    syncPage();
    window.addEventListener("hashchange", syncPage);
    return () => window.removeEventListener("hashchange", syncPage);
  }, []);

  useEffect(() => {
    if (!loginOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.requestAnimationFrame(() => firstFieldRef.current?.focus());
    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeLogin();
      if (event.key === "Tab") {
        const dialog = document.querySelector(".login-modal");
        const focusable = dialog?.querySelectorAll("button:not(:disabled), input:not(:disabled), a[href]");
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [loginOpen]);

  const navigate = (target) => {
    if (!validPages.has(target)) return;
    setMenuOpen(false);
    if (window.location.hash === `#${target}`) {
      setPage(target);
    } else {
      window.location.hash = target;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openLogin = (event) => {
    lastFocusRef.current = event?.currentTarget ?? document.activeElement;
    setLoginOpen(true);
    setMenuOpen(false);
  };

  const closeLogin = () => {
    setLoginOpen(false);
    window.setTimeout(() => lastFocusRef.current?.focus?.(), 0);
  };

  return (
    <div className="app-shell">
      <div className="topline">
        <span>LA CHORRERA, PANAMÁ</span>
        <span>UNA GENERACIÓN · UNA VOZ</span>
      </div>

      <header className="site-header">
        <Brand />
        <nav id="primary-navigation" className={menuOpen ? "main-nav is-open" : "main-nav"} aria-label="Navegación principal">
          {navItems.map(([id, label]) => (
            <button
              key={id}
              className={page === id ? "nav-link active" : "nav-link"}
              aria-current={page === id ? "page" : undefined}
              onClick={() => navigate(id)}
            >
              {label}
            </button>
          ))}
          <button className="mobile-admin-link" onClick={() => navigate("admin")}>
            <Icon name="lock" size={15} /> Administración
          </button>
          <button className="mobile-login-link" onClick={openLogin}>Acceder con Google <Icon name="arrow" size={15} /></button>
        </nav>
        <div className="header-actions">
          <button className="admin-link" onClick={() => navigate("admin")}><Icon name="lock" size={15} /> Administración</button>
          <button className="button button-dark button-small" onClick={openLogin}>Acceder <Icon name="arrow" size={15} /></button>
        </div>
        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? "close" : "menu"} size={21} />
        </button>
      </header>

      <main id="main-content" key={page} className="page-transition">
        {page === "inicio" && <Home onLogin={openLogin} onNavigate={navigate} />}
        {page === "votaciones" && <VotingPage onLogin={openLogin} />}
        {page === "resultados" && <ResultsPage />}
        {page === "admin" && <AdminPage onLogin={openLogin} />}
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <Brand />
          <p>Una plataforma para la participación de la<br className="desktop-break" /> Promoción 2027 del Pedro Pablo Sánchez.</p>
          <span className="footer-seal">P.P.S. <b>·</b> 2027</span>
        </div>
        <div className="footer-bottom">
          <span>© 2027 · P.P.S. PROMOCIÓN 2027</span>
          <span>LA CHORRERA, PANAMÁ</span>
        </div>
      </footer>

      {loginOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeLogin();
          }}
        >
          <section className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title" aria-describedby="login-description">
            <button className="modal-close" type="button" aria-label="Cerrar ventana" onClick={closeLogin}>
              <Icon name="close" />
            </button>
            <span className="modal-kicker">PROMOCIÓN 2027 · P.P.S.</span>
            <h2 id="login-title">Tu participación<br />comienza aquí.</h2>
            <p id="login-description">Cuando se active el acceso, podrás identificarte con tus datos escolares y tu cuenta de Google.</p>

            <label htmlFor="student-name">Nombre completo</label>
            <input
              ref={firstFieldRef}
              id="student-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Como aparece en la lista escolar"
              autoComplete="name"
              maxLength={120}
            />
            <label htmlFor="student-group">Grupo</label>
            <input
              id="student-group"
              value={group}
              onChange={(event) => setGroup(event.target.value)}
              placeholder="Ej. 12° A"
              maxLength={12}
            />

            <button className="button button-dark button-full" type="button" disabled aria-disabled="true">
              <Icon name="google" /> Continuar con Google
            </button>
            <div className="setup-note">
              <Icon name="lock" size={15} />
              <span>Google todavía no está conectado. Estos campos son una vista previa: no se envían ni se guardan.</span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function Home({ onLogin, onNavigate }) {
  return (
    <>
      <section className="hero">
        <div className="hero-grid">
          <div className="hero-copy">
            <div className="hero-kicker"><span className="kicker-line" /> ELECCIONES · PROMOCIÓN 2027</div>
            <h1>Tu voz.<br /><em>Nuestra</em><br />generación.</h1>
            <p className="hero-description">Un espacio para participar, proponer y decidir juntos. La voz de cada estudiante construye nuestra promoción.</p>
            <div className="hero-actions">
              <button className="button button-gold" onClick={onLogin}>Participar en la votación <Icon name="arrow" size={16} /></button>
              <button className="text-button" onClick={() => onNavigate("resultados")}>Ver resultados <span>↗</span></button>
            </div>
            <div className="hero-footnote"><span className="live-dot" /> PLATAFORMA DE PARTICIPACIÓN ESTUDIANTIL</div>
          </div>
          <div className="hero-art" role="img" aria-label="Composición gráfica de la Promoción 2027 del P.P.S.">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-stamp"><span>GENERACIÓN</span><strong>27</strong><span>P.P.S. · LA CHORRERA</span></div>
            <div className="art-side-label">PEDRO PABLO SÁNCHEZ</div>
            <div className="art-bottom"><span>PARTICIPAR</span><span>·</span><span>PROPONER</span><span>·</span><span>DECIDIR</span></div>
          </div>
        </div>
        <div className="hero-meta">
          <span>01 — PARTICIPACIÓN</span>
          <span>12° · PROM 2027</span>
          <span>HECHO PARA NUESTRA GENERACIÓN</span>
        </div>
      </section>

      <section className="intro-section section-wrap">
        <div className="intro-number">01<span>/03</span></div>
        <div className="intro-content">
          <SectionHeading
            eyebrow="MÁS QUE UNA VOTACIÓN"
            title={<>Una generación que<br /><em>decide en conjunto.</em></>}
            description="La plataforma reúne las votaciones de nuestra promoción en un solo lugar: participación identificada, resultados claros y una experiencia sencilla para todos."
          />
          <div className="feature-grid">
            <article className="feature-card">
              <span className="feature-index">01</span>
              <span className="feature-icon"><Icon name="shield" size={20} /></span>
              <h3>Participación protegida</h3>
              <p>La identificación de cada estudiante permitirá aplicar las reglas de participación y evitar votos duplicados.</p>
            </article>
            <article className="feature-card">
              <span className="feature-index">02</span>
              <span className="feature-icon"><Icon name="chart" size={20} /></span>
              <h3>Resultados en vivo</h3>
              <p>Consulta los porcentajes de todas las opciones cuando los resultados estén habilitados.</p>
            </article>
            <article className="feature-card">
              <span className="feature-index">03</span>
              <span className="feature-icon"><Icon name="users" size={20} /></span>
              <h3>Una sola promoción</h3>
              <p>Una experiencia organizada para los grupos de 12° de nuestra generación.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="results-preview">
        <div className="results-inner">
          <div>
            <span className="eyebrow eyebrow-light">SEGUIMIENTO PÚBLICO</span>
            <h2>La participación<br /><em>se construye juntos.</em></h2>
            <p>Cuando existan votaciones publicadas, aquí podrás consultar sus resultados y porcentajes. Los datos se actualizarán automáticamente al conectar el sistema.</p>
            <button className="button button-outline" onClick={() => onNavigate("resultados")}>
              Explorar resultados <Icon name="arrow" size={15} />
            </button>
          </div>
          <div className="results-placeholder">
            <div className="placeholder-ring"><Icon name="chart" size={28} /></div>
            <strong>Resultados próximamente</strong>
            <span>Esperando la primera votación publicada</span>
            <div className="placeholder-bars" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          </div>
        </div>
      </section>

      <section className="participate-band">
        <div>
          <span className="eyebrow">PROMOCIÓN 2027 · P.P.S.</span>
          <h2>Tu opinión también<br /><em>hace historia.</em></h2>
        </div>
        <button className="button button-dark" onClick={onLogin}>Ingresar con mi cuenta <Icon name="arrow" size={16} /></button>
      </section>
    </>
  );
}

function VotingPage({ onLogin }) {
  return (
    <section className="inner-page section-wrap">
      <SectionHeading
        eyebrow="PROMOCIÓN 2027"
        title={<>Votaciones<br /><em>de la generación.</em></>}
        description="Consulta las propuestas publicadas y participa con tu cuenta escolar."
      />
      <div className="content-panel">
        <EmptyState icon="vote" title="Todavía no hay votaciones abiertas" text="Cuando se publique una votación, aparecerá aquí con sus opciones, fechas e información para participar." />
        <button className="button button-dark" onClick={onLogin}>Acceder para participar <Icon name="arrow" size={15} /></button>
        <p className="panel-footnote"><Icon name="clock" size={14} /> El sistema de votación se habilitará después de configurar la autenticación.</p>
      </div>
    </section>
  );
}

function ResultsPage() {
  return (
    <section className="inner-page section-wrap">
      <SectionHeading
        eyebrow="TRANSPARENCIA"
        title={<>Resultados<br /><em>en tiempo real.</em></>}
        description="Los porcentajes públicos se actualizarán automáticamente mientras la votación esté activa y los resultados estén habilitados."
      />
      <div className="content-panel">
        <EmptyState icon="chart" title="Aún no hay resultados para mostrar" text="Los gráficos aparecerán cuando exista una votación con resultados públicos. No mostramos datos de prueba ni cifras inventadas." />
        <div className="realtime-status"><span className="status-dot" /> ACTUALIZACIÓN EN TIEMPO REAL · PENDIENTE DE CONFIGURACIÓN</div>
      </div>
    </section>
  );
}

function AdminPage({ onLogin }) {
  return (
    <section className="inner-page section-wrap admin-page">
      <SectionHeading
        eyebrow="ZONA RESTRINGIDA"
        title={<>Centro de<br /><em>administración.</em></>}
        description="Herramientas de gestión, seguimiento y análisis para las personas autorizadas."
      />
      <div className="admin-access">
        <div className="admin-lock"><Icon name="lock" size={26} /></div>
        <div>
          <span className="eyebrow">ACCESO PRIVADO</span>
          <h3>Solo personal autorizado.</h3>
          <p>El acceso se validará por correo de Google. Los paneles y los datos administrativos permanecerán ocultos hasta comprobar el rol de cada cuenta.</p>
          <button className="button button-dark" onClick={onLogin}>Continuar con Google <Icon name="arrow" size={15} /></button>
        </div>
      </div>
      <div className="admin-modules">
        <article><Icon name="users" /><strong>Participantes</strong><span>Consultar y corregir nombres y grupos.</span></article>
        <article><Icon name="plus" /><strong>Opciones de votación</strong><span>Añadir propuestas, candidatos y opciones para votar.</span></article>
        <article><Icon name="chart" /><strong>Estadísticas</strong><span>Gráficos de resultados y participación por grupo.</span></article>
        <article><Icon name="shield" /><strong>Permisos protegidos</strong><span>Acceso secundario limitado y control total del propietario.</span></article>
      </div>
      <div className="permission-note">
        <span className="permission-icon"><Icon name="shield" size={18} /></span>
        <p><strong>Los votos no se editan desde cuentas secundarias.</strong> Los administradores secundarios podrán corregir datos de participantes y añadir opciones de votación. La gestión de votos y permisos quedará reservada al superadministrador.</p>
      </div>
    </section>
  );
}

export default App;
