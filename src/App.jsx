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

function GoogleMark() {
  return (
    <svg className="google-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/>
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/>
      <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/>
      <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5Z"/>
    </svg>
  );
}

function AnimatedBackdrop() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !context) return undefined;

    const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const reduceMotion = motionPreference?.matches ?? false;
    let width = 0;
    let height = 0;
    let frame = 0;
    let animationId = 0;
    const particles = Array.from({ length: 34 }, (_, index) => ({
      x: ((index * 67) % 101) / 101,
      y: ((index * 37) % 97) / 97,
      radius: 0.7 + (index % 4) * 0.45,
      phase: index * 1.7,
    }));

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.7);
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(0);
    };

    const draw = (time) => {
      const t = reduceMotion ? 0 : time * 0.00022;
      context.clearRect(0, 0, width, height);
      const base = context.createLinearGradient(0, 0, width, height);
      base.addColorStop(0, "#111F70");
      base.addColorStop(0.48, "#263FC1");
      base.addColorStop(1, "#14267D");
      context.fillStyle = base;
      context.fillRect(0, 0, width, height);

      const glow = (x, y, radius, inner, outer) => {
        const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, inner);
        gradient.addColorStop(1, outer);
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);
      };

      glow(width * (0.23 + Math.sin(t * 1.1) * 0.08), height * (0.35 + Math.cos(t) * 0.06), width * 0.62, "rgba(82,112,255,.42)", "rgba(82,112,255,0)");
      glow(width * (0.82 + Math.cos(t * 0.8) * 0.07), height * (0.74 + Math.sin(t * 1.2) * 0.08), width * 0.58, "rgba(57,157,255,.24)", "rgba(57,157,255,0)");

      context.save();
      context.globalAlpha = 0.13;
      context.strokeStyle = "#C7D3FF";
      context.lineWidth = 1;
      for (let layer = 0; layer < 4; layer += 1) {
        context.beginPath();
        const baseline = height * (0.23 + layer * 0.2);
        for (let x = -20; x <= width + 20; x += 12) {
          const y = baseline + Math.sin(x * 0.004 + t * 2.2 + layer) * (24 + layer * 9) + Math.cos(x * 0.008 - t + layer) * 10;
          if (x === -20) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }
      context.restore();

      particles.forEach((particle) => {
        const drift = reduceMotion ? 0 : Math.sin(t * 2 + particle.phase) * 0.012;
        const x = (particle.x + drift + 1) % 1;
        const y = (particle.y + (reduceMotion ? 0 : Math.cos(t * 1.4 + particle.phase) * 0.009) + 1) % 1;
        context.beginPath();
        context.arc(x * width, y * height, particle.radius, 0, Math.PI * 2);
        context.fillStyle = "rgba(235,241,255,.64)";
        context.fill();
      });

      const edge = context.createLinearGradient(0, 0, 0, height);
      edge.addColorStop(0, "rgba(3,12,55,.18)");
      edge.addColorStop(0.5, "rgba(3,12,55,0)");
      edge.addColorStop(1, "rgba(3,12,55,.28)");
      context.fillStyle = edge;
      context.fillRect(0, 0, width, height);
    };

    const animate = (time) => {
      frame += 1;
      if (frame % 2 === 0) draw(time);
      animationId = window.requestAnimationFrame(animate);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reduceMotion) animationId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />;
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
          <button className="button button-dark button-small" onClick={openLogin}>Acceder con Google <Icon name="arrow" size={15} /></button>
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

            <button className="button button-dark button-full google-login-button" type="button" disabled aria-disabled="true">
              <GoogleMark /> Continuar con Google
            </button>
            <div className="setup-note">
              <Icon name="lock" size={15} />
              <span>Google todavía no está conectado. Tus datos son una vista previa y no se envían ni se guardan.</span>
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
        <AnimatedBackdrop />
        <div className="hero-grid">
          <div className="hero-copy">
            <div className="hero-kicker rv" style={{ "--d": 80 }}><span className="kicker-line" /> ELECCIONES · PROMOCIÓN 2027</div>
            <h1 className="rv" style={{ "--d": 170 }}>Tu voz.<br /><em>Nuestra</em><br />generación.</h1>
            <p className="hero-description rv" style={{ "--d": 250 }}>Un espacio para participar, proponer y decidir juntos. La voz de cada estudiante construye nuestra promoción.</p>
            <div className="hero-actions rv" style={{ "--d": 320 }}>
              <button className="button button-gold" onClick={onLogin}>Participar en la votación <Icon name="arrow" size={16} /></button>
              <button className="text-button" onClick={() => onNavigate("resultados")}>Ver resultados <span>↗</span></button>
            </div>
            <div className="hero-footnote rv" style={{ "--d": 460 }}><span className="live-dot" /> PLATAFORMA DE PARTICIPACIÓN ESTUDIANTIL</div>
          </div>
          <aside className="hero-access-card rv" style={{ "--d": 380 }} aria-label="Acceso de estudiantes">
            <div className="access-card-top">
              <span className="access-card-mark"><span>P</span><i>27</i></span>
              <span className="access-card-label">ESPACIO OFICIAL<br />DE PARTICIPACIÓN</span>
            </div>
            <span className="access-eyebrow">PROMOCIÓN 2027 · P.P.S.</span>
            <h2>Tu lugar en la<br /><em>decisión colectiva.</em></h2>
            <p>Identifícate como estudiante y participa en las votaciones de nuestra generación.</p>
            <div className="access-steps">
              <div><span>01</span><p><strong>Identifica tus datos</strong><small>Nombre completo y grupo de 12°.</small></p></div>
              <div><span>02</span><p><strong>Accede con Google</strong><small>Una cuenta por estudiante.</small></p></div>
              <div><span>03</span><p><strong>Haz escuchar tu voz</strong><small>Participa de forma segura.</small></p></div>
            </div>
            <button className="access-google-button" type="button" onClick={onLogin}>
              <GoogleMark /> Preparar mi participación <Icon name="arrow" size={17} />
            </button>
            <div className="access-card-note"><Icon name="lock" size={14} /> Acceso de Google pendiente de activación</div>
          </aside>
        </div>
        <div className="hero-meta rv" style={{ "--d": 520 }}>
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
