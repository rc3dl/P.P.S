import { useEffect, useRef, useState } from "react";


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
    const scene = canvas?.closest(".canyon-hero");
    if (!canvas || !context || !scene) return undefined;

    const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const reduceMotion = motionPreference?.matches ?? false;
    const pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5, energy: 0, targetEnergy: 0 };
    const ripples = [];
    const particles = Array.from({ length: window.innerWidth < 700 ? 34 : 62 }, (_, index) => ({
      x: ((index * 67) % 101) / 101,
      y: ((index * 37) % 97) / 97,
      radius: 0.8 + (index % 5) * 0.48,
      phase: index * 1.7,
      speed: 0.5 + (index % 4) * 0.12,
    }));
    const tiltTargets = [scene.querySelector(".canyon-auth-card"), scene.querySelector(".admin-access-entry")].filter(Boolean);
    let width = 0;
    let height = 0;
    let animationId = 0;
    let lastDraw = 0;

    const resize = () => {
      const bounds = scene.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.6);
      width = Math.max(1, bounds.width);
      height = Math.max(1, bounds.height);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(0);
    };

    const glow = (x, y, radius, inner, outer) => {
      const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, inner);
      gradient.addColorStop(1, outer);
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
    };

    const draw = (time) => {
      const t = reduceMotion ? 0 : time * 0.00024;
      pointer.x += (pointer.targetX - pointer.x) * (reduceMotion ? 1 : 0.075);
      pointer.y += (pointer.targetY - pointer.y) * (reduceMotion ? 1 : 0.075);
      pointer.energy += (pointer.targetEnergy - pointer.energy) * 0.08;
      context.clearRect(0, 0, width, height);

      const base = context.createLinearGradient(width * (0.05 + pointer.x * 0.12), 0, width, height);
      base.addColorStop(0, "#101B66");
      base.addColorStop(0.42, "#2445C8");
      base.addColorStop(0.76, "#18349D");
      base.addColorStop(1, "#101B66");
      context.fillStyle = base;
      context.fillRect(0, 0, width, height);

      glow(width * (0.18 + Math.sin(t * 0.8) * 0.05), height * 0.24, width * 0.7, "rgba(67,111,255,.5)", "rgba(67,111,255,0)");
      glow(width * (0.8 + Math.cos(t * 0.7) * 0.06), height * 0.8, width * 0.56, "rgba(33,150,255,.28)", "rgba(33,150,255,0)");
      glow(pointer.x * width, pointer.y * height, Math.max(width, height) * (0.34 + pointer.energy * 0.18), `rgba(255,222,53,${0.15 + pointer.energy * 0.22})`, "rgba(255,222,53,0)");

      context.save();
      context.globalCompositeOperation = "screen";
      context.globalAlpha = 0.2;
      context.strokeStyle = "#FBEA75";
      context.lineWidth = 1;
      for (let layer = 0; layer < 5; layer += 1) {
        context.beginPath();
        const baseline = height * (0.14 + layer * 0.19);
        for (let x = -24; x <= width + 24; x += 10) {
          const influence = Math.exp(-Math.pow((x / width - pointer.x) * 2.2, 2)) * pointer.energy;
          const y = baseline
            + Math.sin(x * 0.0035 + t * (1.5 + layer * 0.12) + layer) * (22 + layer * 11)
            + Math.cos(x * 0.007 - t * 1.2 + layer) * 12
            + influence * Math.sin(x * 0.012 + t * 3 + layer) * 26;
          if (x === -24) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }
      context.restore();

      context.save();
      context.globalAlpha = 0.12;
      context.strokeStyle = "#D9E4FF";
      context.lineWidth = 1;
      const spacing = 58;
      const shiftX = (pointer.x - 0.5) * 16;
      const shiftY = (pointer.y - 0.5) * 16;
      for (let x = -spacing; x < width + spacing; x += spacing) {
        context.beginPath();
        context.moveTo(x + shiftX, 0);
        context.lineTo(x - shiftX * 0.35, height);
        context.stroke();
      }
      for (let y = -spacing; y < height + spacing; y += spacing) {
        context.beginPath();
        context.moveTo(0, y + shiftY);
        context.lineTo(width, y - shiftY * 0.35);
        context.stroke();
      }
      context.restore();

      particles.forEach((particle, index) => {
        const drift = reduceMotion ? 0 : Math.sin(t * particle.speed + particle.phase) * 0.012;
        const x = (particle.x + drift + 1) % 1;
        const y = (particle.y + (reduceMotion ? 0 : Math.cos(t * 1.15 + particle.phase) * 0.009) + 1) % 1;
        const px = x * width;
        const py = y * height;
        const distance = Math.hypot(px - pointer.x * width, py - pointer.y * height);
        const proximity = Math.max(0, 1 - distance / (Math.max(width, height) * 0.42));
        const size = particle.radius + proximity * pointer.energy * 2.5;
        context.beginPath();
        context.arc(px, py, size, 0, Math.PI * 2);
        context.fillStyle = index % 5 === 0
          ? `rgba(255,232,105,${0.38 + proximity * 0.5})`
          : `rgba(230,239,255,${0.38 + proximity * 0.3})`;
        context.fill();
        if (proximity > 0.72 && pointer.energy > 0.2) {
          context.beginPath();
          context.moveTo(px, py);
          context.lineTo(pointer.x * width, pointer.y * height);
          context.strokeStyle = `rgba(255,229,93,${proximity * pointer.energy * 0.16})`;
          context.stroke();
        }
      });

      for (let index = ripples.length - 1; index >= 0; index -= 1) {
        const ripple = ripples[index];
        ripple.radius += reduceMotion ? 0 : 3.1;
        ripple.alpha *= 0.965;
        context.beginPath();
        context.arc(ripple.x * width, ripple.y * height, ripple.radius, 0, Math.PI * 2);
        context.strokeStyle = `rgba(255,229,93,${ripple.alpha})`;
        context.lineWidth = 1.5;
        context.stroke();
        if (ripple.alpha < 0.035) ripples.splice(index, 1);
      }

      if (pointer.energy > 0.03) {
        const radius = 24 + pointer.energy * 26;
        context.beginPath();
        context.arc(pointer.x * width, pointer.y * height, radius, 0, Math.PI * 2);
        context.strokeStyle = `rgba(255,239,139,${pointer.energy * 0.42})`;
        context.lineWidth = 1;
        context.stroke();
        context.beginPath();
        context.arc(pointer.x * width, pointer.y * height, 4 + pointer.energy * 3, 0, Math.PI * 2);
        context.fillStyle = "rgba(255,242,171,.9)";
        context.fill();
      }

      const edge = context.createLinearGradient(0, 0, 0, height);
      edge.addColorStop(0, "rgba(3,12,55,.26)");
      edge.addColorStop(0.5, "rgba(3,12,55,0)");
      edge.addColorStop(1, "rgba(3,12,55,.34)");
      context.fillStyle = edge;
      context.fillRect(0, 0, width, height);
    };

    const movePointer = (event) => {
      const bounds = scene.getBoundingClientRect();
      pointer.targetX = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
      pointer.targetY = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
      pointer.targetEnergy = 1;
      tiltTargets.forEach((element) => {
        const rect = element.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        const strength = event.pointerType === "touch" ? 1.1 : 1.8;
        element.style.setProperty("--tilt-x", `${Math.max(-2, Math.min(2, -y * strength))}deg`);
        element.style.setProperty("--tilt-y", `${Math.max(-2.8, Math.min(2.8, x * strength))}deg`);
      });
    };

    const downPointer = (event) => {
      const bounds = scene.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
      const y = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
      ripples.push({ x, y, radius: 8, alpha: 0.72 });
      pointer.targetEnergy = 1;
      if (ripples.length > 5) ripples.shift();
    };

    const resetPointer = () => {
      pointer.targetEnergy = 0;
      tiltTargets.forEach((element) => {
        element.style.setProperty("--tilt-x", "0deg");
        element.style.setProperty("--tilt-y", "0deg");
      });
    };

    const animate = (time) => {
      if (time - lastDraw > 28) {
        draw(time);
        lastDraw = time;
      }
      animationId = window.requestAnimationFrame(animate);
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });
    if (!reduceMotion) {
      scene.addEventListener("pointermove", movePointer, { passive: true });
      scene.addEventListener("pointerdown", downPointer, { passive: true });
      scene.addEventListener("pointerup", resetPointer, { passive: true });
      scene.addEventListener("pointerleave", resetPointer, { passive: true });
      animationId = window.requestAnimationFrame(animate);
    }

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
      scene.removeEventListener("pointermove", movePointer);
      scene.removeEventListener("pointerdown", downPointer);
      scene.removeEventListener("pointerup", resetPointer);
      scene.removeEventListener("pointerleave", resetPointer);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />;
}

function App() {
  const [page, setPage] = useState("inicio");
  const [loginOpen, setLoginOpen] = useState(false);
  const firstFieldRef = useRef(null);
  const lastFocusRef = useRef(null);

  useEffect(() => {
    const syncPage = () => {
      const requested = window.location.hash.slice(1) || "inicio";
      setPage(validPages.has(requested) ? requested : "inicio");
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
  };

  const closeLogin = () => {
    setLoginOpen(false);
    window.setTimeout(() => lastFocusRef.current?.focus?.(), 0);
  };

  return (
    <div className="app-shell">
      <main id="main-content" key={page} className="page-transition">
        {page === "inicio" && <Home onLogin={openLogin} onNavigate={navigate} />}
        {page === "votaciones" && <VotingPage onLogin={openLogin} />}
        {page === "resultados" && <ResultsPage />}
        {page === "admin" && <AdminPage onLogin={openLogin} onNavigate={navigate} />}
      </main>

      {loginOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeLogin();
          }}
        >
          <section className="login-modal admin-login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title" aria-describedby="login-description">
            <button ref={firstFieldRef} className="modal-close" type="button" aria-label="Cerrar ventana" onClick={closeLogin}>
              <Icon name="close" />
            </button>
            <span className="modal-kicker">P.P.S. · PROMOCIÓN 2027 · ÁREA PRIVADA</span>
            <h2 id="login-title">Acceso<br /><em>administrativo.</em></h2>
            <p id="login-description">Esta zona está reservada para las cuentas autorizadas por la administración de la promoción.</p>
            <div className="admin-login-mark"><Icon name="shield" size={23} /><span>IDENTIDAD Y PERMISOS VERIFICADOS AL CONECTAR EL SISTEMA</span></div>
            <button className="button button-dark button-full google-login-button" type="button" disabled aria-disabled="true">
              <GoogleMark /> Continuar con Google
            </button>
            <div className="setup-note">
              <Icon name="lock" size={15} />
              <span>El acceso administrativo se habilitará al conectar Google y validar los correos autorizados.</span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function Home({ onLogin, onNavigate }) {
  const [studentStep, setStudentStep] = useState(1);
  const [studentEmail, setStudentEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [studentGroup, setStudentGroup] = useState("");
  const [previewReady, setPreviewReady] = useState(false);
  const firstProfileField = useRef(null);

  const handleStudentSubmit = (event) => {
    event.preventDefault();
    setPreviewReady(false);
    if (studentStep === 1) {
      setStudentStep(2);
      window.requestAnimationFrame(() => firstProfileField.current?.focus());
      return;
    }
    setPreviewReady(true);
  };

  return (
    <section className="hero canyon-hero">
      <AnimatedBackdrop />

      <aside className="admin-access-entry rv" style={{ "--d": 120 }} aria-label="Acceso de administración">
        <button type="button" onClick={() => onNavigate("admin")}>
          Acceder como administrador
        </button>
      </aside>

      <div className="canyon-layout">
        <div className="canyon-left">
          <Brand />
          <div className="canyon-pitch">
            <span className="canyon-eyebrow rv" style={{ "--d": 80 }}>PEDRO PABLO SÁNCHEZ · PROMOCIÓN 2027</span>
            <h1 className="rv" style={{ "--d": 160 }}>Tu voz define<br />nuestra <span>generación.</span></h1>
            <p className="rv" style={{ "--d": 280 }}>Participa en las decisiones de nuestra promoción. Accede, conoce las propuestas y haz que tu voto cuente.</p>
            <div className="canyon-quote rv" style={{ "--d": 400 }}>
              <span className="canyon-quote-mark">27</span>
              <p>Una promoción. Muchas voces. <strong>Una decisión compartida.</strong><small>Comunidad estudiantil · 12° · La Chorrera</small></p>
            </div>
          </div>
          <div className="canyon-footerline rv" style={{ "--d": 520 }}>
            <span><i /> PARTICIPACIÓN ESTUDIANTIL</span>
            <span>P.P.S. · 2027</span>
          </div>
        </div>

        <form className={studentStep === 2 ? "canyon-auth-card student-profile-card rv is-profile-step" : "canyon-auth-card student-profile-card rv"} style={{ "--d": 340 }} onSubmit={handleStudentSubmit}>
          <div className="student-step-indicator" aria-label={`Paso ${studentStep} de 2`}>
            <span className={studentStep >= 1 ? "is-active" : ""}>01</span><i className={studentStep >= 2 ? "is-active" : ""} /><span className={studentStep >= 2 ? "is-active" : ""}>02</span>
            <small>{studentStep === 1 ? "ACCESO" : "IDENTIFICACIÓN"}</small>
          </div>

          {studentStep === 1 ? (
            <>
              <span className="canyon-card-kicker">ACCESO DE ESTUDIANTES</span>
              <h2>Bienvenido a tu<br /><span>espacio de participación.</span></h2>
              <p className="canyon-card-description">Comienza con tu correo electrónico. Luego completaremos tus datos escolares para identificar correctamente tu participación.</p>
              <button className="canyon-google" type="button" onClick={onLogin} disabled aria-disabled="true">
                <GoogleMark /> Continuar con Google
              </button>
              <div className="canyon-divider">O CONTINÚA CON TU CORREO</div>
              <label htmlFor="student-email">Correo electrónico</label>
              <input id="student-email" type="email" value={studentEmail} onChange={(event) => setStudentEmail(event.target.value)} placeholder="tu.correo@ejemplo.com" autoComplete="email" required />
              <button className="canyon-email-submit" type="submit">Continuar <Icon name="arrow" size={17} /></button>
              <p className="canyon-terms"><Icon name="lock" size={13} /> El registro se activará cuando se conecte la autenticación.</p>
            </>
          ) : (
            <>
              <span className="canyon-card-kicker">IDENTIFICACIÓN ESCOLAR · PASO 2</span>
              <h2>Completa tus<br /><span>datos de estudiante.</span></h2>
              <p className="canyon-card-description">Estos datos permitirán organizar la participación por grupo y evitar confusiones entre estudiantes.</p>
              <div className="student-email-chip"><Icon name="mail" size={15} /><span>{studentEmail}</span><button type="button" onClick={() => { setStudentStep(1); setPreviewReady(false); }}>Cambiar</button></div>
              <div className="student-fields-grid">
                <div className="student-field">
                  <label htmlFor="student-first-name">Nombre</label>
                  <input ref={firstProfileField} id="student-first-name" type="text" value={firstName} onChange={(event) => { setFirstName(event.target.value); setPreviewReady(false); }} placeholder="Tu nombre" autoComplete="given-name" maxLength={70} required />
                </div>
                <div className="student-field">
                  <label htmlFor="student-last-name">Apellido</label>
                  <input id="student-last-name" type="text" value={lastName} onChange={(event) => { setLastName(event.target.value); setPreviewReady(false); }} placeholder="Tu apellido" autoComplete="family-name" maxLength={70} required />
                </div>
                <div className="student-field student-group-field">
                  <label htmlFor="student-group">Grupo</label>
                  <input id="student-group" type="text" value={studentGroup} onChange={(event) => { setStudentGroup(event.target.value.toUpperCase()); setPreviewReady(false); }} placeholder="Ej. 12° A" autoComplete="off" maxLength={12} required />
                </div>
              </div>
              <button className="canyon-email-submit" type="submit">Revisar identificación <Icon name="arrow" size={17} /></button>
              {previewReady && <p className="student-preview-confirmation"><Icon name="check" size={15} /> Identificación lista en esta vista previa. El registro se activará al conectar el sistema.</p>}
              <p className="canyon-terms"><Icon name="lock" size={13} /> Los datos no se envían ni se guardan hasta habilitar el registro.</p>
            </>
          )}
        </form>
      </div>
    </section>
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

function AdminPage({ onLogin, onNavigate }) {
  return (
    <section className="inner-page section-wrap admin-page">
      <div className="admin-page-topline">
        <button className="admin-return" type="button" onClick={() => onNavigate("inicio")}>
          <Icon name="arrow" size={15} /> Volver al inicio
        </button>
        <span className="admin-reference">P.P.S. <i /> PROMOCIÓN 2027</span>
      </div>

      <div className="admin-hero-layout">
        <div className="admin-intro">
          <span className="admin-overline"><i /> PLATAFORMA DE PARTICIPACIÓN</span>
          <h1>Administración<br /><em>de la promoción.</em></h1>
          <p>Un espacio reservado para organizar las votaciones, mantener los datos de la generación y supervisar la participación.</p>
          <div className="admin-intro-foot">
            <span>01</span>
            <i />
            <small>GESTIÓN · TRANSPARENCIA · CONTROL</small>
          </div>
        </div>

        <div className="admin-access admin-login-card">
          <div className="admin-lock"><Icon name="lock" size={25} /></div>
          <div className="admin-login-copy">
            <span className="admin-access-kicker">ACCESO PRIVADO</span>
            <h2>Solo personal<br /><em>autorizado.</em></h2>
            <p>Entra con tu cuenta de Google. El sistema verificará que tu correo tenga permisos de administración.</p>
            <button className="button button-dark" onClick={onLogin}>
              Continuar con Google <Icon name="arrow" size={15} />
            </button>
          </div>
          <div className="admin-login-foot">
            <Icon name="shield" size={14} />
            <span>Los módulos se habilitarán al conectar la autenticación y validar los permisos.</span>
          </div>
        </div>
      </div>

      <div className="admin-section-heading">
        <span>01 / JERARQUÍA DE ACCESO</span>
        <h2>Tres niveles. Cada uno con su responsabilidad.</h2>
        <p>El control de la plataforma pertenece al dueño. El resto de las cuentas tiene permisos específicos y limitados.</p>
      </div>

      <div className="admin-role-hierarchy">
        <article className="admin-role-card is-owner">
          <div className="admin-role-card-top">
            <span className="admin-role-index">NIVEL 01 · MÁXIMA AUTORIDAD</span>
            <span className="admin-role-badge"><Icon name="crown" size={13} /> DUEÑO</span>
          </div>
          <div className="admin-role-card-main">
            <span className="admin-role-emblem"><Icon name="shield" size={25} /></span>
            <div>
              <h3>Dueño <em>/ Superadministrador</em></h3>
              <p>Es la única cuenta con control total sobre toda la información y la configuración de la plataforma.</p>
            </div>
          </div>
          <div className="admin-role-capabilities">
            <span>Control de participantes</span>
            <span>Votaciones y opciones</span>
            <span>Resultados e información</span>
            <span>Permisos y cuentas</span>
          </div>
        </article>

        <div className="admin-role-branches">
          <article className="admin-role-card is-coowner">
            <div className="admin-role-card-top">
              <span className="admin-role-index">NIVEL 02</span>
              <span className="admin-role-badge">CO-DUEÑO</span>
            </div>
            <span className="admin-role-emblem"><Icon name="user-check" size={22} /></span>
            <h3>Co-dueño</h3>
            <p>Tiene los permisos de un administrador y, además, puede añadir nuevas cuentas de administrador.</p>
            <div className="admin-role-capabilities">
              <span>Añadir participantes</span>
              <span>Añadir administradores</span>
            </div>
            <small>No tiene control total ni puede modificar la información existente.</small>
          </article>

          <article className="admin-role-card is-admin">
            <div className="admin-role-card-top">
              <span className="admin-role-index">NIVEL 03</span>
              <span className="admin-role-badge">ADMINISTRADOR</span>
            </div>
            <span className="admin-role-emblem"><Icon name="user-plus" size={22} /></span>
            <h3>Administrador</h3>
            <p>Su función es añadir nuevos participantes a la lista de la promoción.</p>
            <div className="admin-role-capabilities">
              <span>Añadir participantes</span>
            </div>
            <small>No puede editar ni eliminar registros, cambiar votaciones, consultar controles generales ni añadir otros administradores.</small>
          </article>
        </div>
      </div>

      <div className="admin-permissions-panel">
        <div className="admin-permissions-heading">
          <span>02 / MATRIZ DE PERMISOS</span>
          <h2>El alcance de cada cuenta.</h2>
          <p>Solo el dueño puede intervenir en toda la información. Los permisos de apoyo no permiten modificar datos existentes.</p>
        </div>
        <div className="admin-permission-table-wrap">
          <table className="admin-permission-table">
            <thead>
              <tr>
                <th>Acción</th>
                <th>Dueño</th>
                <th>Co-dueño</th>
                <th>Admin</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Añadir participantes</th>
                <td><Icon name="check" size={16} /></td>
                <td><Icon name="check" size={16} /></td>
                <td><Icon name="check" size={16} /></td>
              </tr>
              <tr>
                <th>Añadir administradores</th>
                <td><Icon name="check" size={16} /></td>
                <td><Icon name="check" size={16} /></td>
                <td><span className="admin-permission-no">—</span></td>
              </tr>
              <tr>
                <th>Editar o eliminar información</th>
                <td><Icon name="check" size={16} /></td>
                <td><span className="admin-permission-no">—</span></td>
                <td><span className="admin-permission-no">—</span></td>
              </tr>
              <tr>
                <th>Controlar votaciones y resultados</th>
                <td><Icon name="check" size={16} /></td>
                <td><span className="admin-permission-no">—</span></td>
                <td><span className="admin-permission-no">—</span></td>
              </tr>
              <tr>
                <th>Control total de la plataforma</th>
                <td><Icon name="check" size={16} /></td>
                <td><span className="admin-permission-no">—</span></td>
                <td><span className="admin-permission-no">—</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export default App;
