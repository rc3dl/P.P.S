import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "./lib/supabase.js";
const AdminDashboard = lazy(() => import("./admin/AdminDashboard.jsx"));
import { STUDENT_GROUPS, normaliseGroup } from "./lib/participant-utils.js";
import { ROLE_PERMISSIONS, can } from "./lib/permissions.js";
import { buildPublishedResults } from "./lib/voting-utils.js";

export { ROLE_PERMISSIONS };

function preferredScrollBehavior(){
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}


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
  if (!paths[name]) {
    if (import.meta.env.DEV) console.warn(`[P.P.S.] Icon desconocido: "${name}"`);
    return null;
  }
  return <svg {...common}>{paths[name]}</svg>;
}

function Brand({ compact = false }) {
  return (
    <a className="brand" href="#main-content" aria-label="P.P.S. Promoción 2027, volver al contenido principal">
      <span className="brand-mark">
        <svg className="brand-crest" viewBox="0 0 44 44" aria-hidden="true" focusable="false">
          <path d="M22 3.5 36 9v11.2c0 9.1-5.8 15.8-14 20.3C13.8 36 8 29.3 8 20.2V9l14-5.5Z" fill="none" stroke="currentColor" strokeWidth="1.6"/>
          <path d="M15 14h8.1c5 0 7.8 2.5 7.8 6.6s-2.9 6.8-7.9 6.8h-2.6v5.2H15V14Zm5.4 4.5v6.4h2.7c1.8 0 2.8-1.1 2.8-3.2s-1-3.2-2.8-3.2h-2.7Z" fill="currentColor"/>
          <path d="m11.5 12-3-2m24 2 3-2" stroke="#F4E11B" strokeWidth="1.7" strokeLinecap="round"/>
          <path d="m22 6 1.2 2.3 2.5.4-1.8 1.8.4 2.5-2.3-1.2-2.3 1.2.4-2.5-1.8-1.8 2.5-.4L22 6Z" fill="#F4E11B"/>
        </svg>
        <i aria-hidden="true"></i>
      </span>
      <span className="brand-copy">
        <strong>P.P.S.</strong>
        {!compact && <small>PROMOCIÓN 2027</small>}
      </span>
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


function formatPublicDate(value, includeTime = true) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const options = includeTime
    ? { dateStyle: "medium", timeStyle: "short" }
    : { dateStyle: "medium" };
  return new Intl.DateTimeFormat("es-PA", options).format(date);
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
    let reduceMotion = motionPreference?.matches ?? false;
    let sceneVisible = true;
    let pageVisible = document.visibilityState !== "hidden";
    const pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5, energy: 0, targetEnergy: 0 };
    const ripples = [];
    const particles = Array.from({ length: window.innerWidth < 700 ? 14 : 24 }, (_, index) => ({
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
      const ratio = Math.min(window.devicePixelRatio || 1, 1.4);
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
      for (let layer = 0; layer < 4; layer += 1) {
        context.beginPath();
        const baseline = height * (0.14 + layer * 0.19);
        for (let x = -24; x <= width + 24; x += 14) {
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
      const spacing = 68;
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
      if (reduceMotion) return;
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
      if (reduceMotion) return;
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
      if (time - lastDraw > 50) {
        draw(time);
        lastDraw = time;
      }
      animationId = window.requestAnimationFrame(animate);
    };

    const stopAnimation = () => {
      if (animationId) window.cancelAnimationFrame(animationId);
      animationId = 0;
      lastDraw = 0;
    };
    const syncAnimation = () => {
      const shouldAnimate = !reduceMotion && sceneVisible && pageVisible;
      if (shouldAnimate && !animationId) {
        lastDraw = 0;
        animationId = window.requestAnimationFrame(animate);
      } else if (!shouldAnimate) {
        stopAnimation();
        pointer.targetEnergy = 0;
        draw(0);
      }
    };
    const handleMotionChange = (event) => {
      reduceMotion = event.matches;
      if (reduceMotion) resetPointer();
      syncAnimation();
    };
    const handleVisibilityChange = () => {
      pageVisible = document.visibilityState !== "hidden";
      syncAnimation();
    };
    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
          sceneVisible = Boolean(entries[0]?.isIntersecting);
          syncAnimation();
        }, { threshold: 0.01 })
      : null;

    resize();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange);
    observer?.observe(scene);
    scene.addEventListener("pointermove", movePointer, { passive: true });
    scene.addEventListener("pointerdown", downPointer, { passive: true });
    scene.addEventListener("pointerup", resetPointer, { passive: true });
    scene.addEventListener("pointerleave", resetPointer, { passive: true });
    if (motionPreference?.addEventListener) motionPreference.addEventListener("change", handleMotionChange);
    else motionPreference?.addListener?.(handleMotionChange);
    syncAnimation();

    return () => {
      stopAnimation();
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      motionPreference?.removeEventListener?.("change", handleMotionChange);
      motionPreference?.removeListener?.(handleMotionChange);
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
  const [selectedCategory, setSelectedCategory] = useState("");
  const [authUser, setAuthUser] = useState(null);
  const [authRole, setAuthRole] = useState(null);
  const [participant, setParticipant] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const accountRefreshGeneration = useRef(0);
  const inviteClaimPromises = useRef(new Map());
  const [showWelcome, setShowWelcome] = useState(() => {
    try { return window.sessionStorage.getItem("pps-welcome-seen-v1") !== "1"; }
    catch { return true; }
  });

  useEffect(() => {
    if (!showWelcome) return undefined;
    try { window.sessionStorage.setItem("pps-welcome-seen-v1", "1"); } catch {}
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const timeout = window.setTimeout(() => setShowWelcome(false), reduced ? 260 : 1040);
    return () => window.clearTimeout(timeout);
  }, [showWelcome]);

  const refreshAccount = async (user, { claimInvite = false } = {}) => {
    if (!supabase || !user) return;
    const requestGeneration = ++accountRefreshGeneration.current;

    // Claim invitations only when a session is established, not on every tab focus.
    // Concurrent initial-session/sign-in notifications share the same in-flight RPC.
    let claimPromise = inviteClaimPromises.current.get(user.id);
    if (claimInvite && !claimPromise) {
      claimPromise = supabase.rpc("claim_admin_invite");
      inviteClaimPromises.current.set(user.id, claimPromise);
    }
    // A focus/visibility refresh must wait for an invitation claim already in flight,
    // otherwise it can read the old role and cancel the only post-claim refresh.
    if (claimPromise) {
      try {
        const claimResult = await claimPromise;
        if (claimResult?.error && inviteClaimPromises.current.get(user.id) === claimPromise) {
          inviteClaimPromises.current.delete(user.id);
        }
      } catch {
        if (inviteClaimPromises.current.get(user.id) === claimPromise) {
          inviteClaimPromises.current.delete(user.id);
        }
      }
    }
    if (requestGeneration !== accountRefreshGeneration.current) return;

    try {
      const [roleResult, participantResult] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
        supabase.from("participants")
          .select("id, first_name, second_name, last_name, second_last_name, group_name, is_active")
          .eq("user_id", user.id).maybeSingle(),
      ]);
      if (requestGeneration !== accountRefreshGeneration.current) return;
      if (roleResult.error || participantResult.error) {
        setAuthRole(null);
        setParticipant(null);
        setAuthError("No se pudo verificar el estado y los permisos de esta cuenta.");
        return;
      }
      setAuthRole(roleResult.data?.role ?? null);
      setParticipant(participantResult.data ?? null);
      setAuthError("");
    } catch {
      if (requestGeneration !== accountRefreshGeneration.current) return;
      setAuthRole(null);
      setParticipant(null);
      setAuthError("No se pudo consultar el estado de tu cuenta. Inténtalo nuevamente.");
    }
  };

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    const hydrate = async (session) => {
      if (!active) return;
      const user = session?.user ?? null;
      setAuthUser(user);
      if (!user) {
        setAuthRole(null);
        setParticipant(null);
        setAuthReady(true);
        return;
      }
      setAuthReady(false);
      await refreshAccount(user, { claimInvite: true });
      if (active) setAuthReady(true);
    };

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(error.message);
      hydrate(data?.session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setAuthUser(session?.user ?? null);
      if (!session?.user) {
        accountRefreshGeneration.current += 1;
        inviteClaimPromises.current.clear();
        setAuthRole(null);
        setParticipant(null);
        setAuthReady(true);
        return;
      }
      setAuthReady(false);
      const claimInvite = event === "SIGNED_IN" || event === "INITIAL_SESSION";
      window.setTimeout(() => {
        if (active) refreshAccount(session.user, { claimInvite }).finally(() => {
          if (active) setAuthReady(true);
        });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !authUser?.id) return undefined;
    let refreshTimer = 0;
    const refreshAuthorization = () => {
      if (document.visibilityState === "hidden") return;
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        refreshAccount(authUser);
      }, 120);
    };
    window.addEventListener("focus", refreshAuthorization);
    document.addEventListener("visibilitychange", refreshAuthorization);
    return () => {
      window.clearTimeout(refreshTimer);
      window.removeEventListener("focus", refreshAuthorization);
      document.removeEventListener("visibilitychange", refreshAuthorization);
    };
  }, [authUser]);

  useEffect(() => {
    const syncPage = () => {
      const [requested, category] = window.location.hash.slice(1).split("/");
      const nextPage = validPages.has(requested) ? requested : "inicio";
      setPage(nextPage);
      setSelectedCategory(["votaciones", "resultados"].includes(nextPage) && ["prenda", "nombre", "libre"].includes(category) ? category : "");
    };
    syncPage();
    window.addEventListener("hashchange", syncPage);
    return () => window.removeEventListener("hashchange", syncPage);
  }, []);

  const navigate = (target, category = "") => {
    if (!validPages.has(target)) return;
    const nextCategory = ["votaciones", "resultados"].includes(target) && ["prenda", "nombre", "libre"].includes(category) ? category : "";
    const nextHash = nextCategory ? `${target}/${nextCategory}` : target;
    if (window.location.hash.slice(1) === nextHash) {
      setPage(target);
      setSelectedCategory(nextCategory);
    } else {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: preferredScrollBehavior() });
  };

  const openStudentLogin = () => {
    navigate("inicio");
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const accessCard = document.querySelector(".student-profile-card");
        accessCard?.scrollIntoView({ behavior: preferredScrollBehavior(), block: "center" });
        const field = document.querySelector("#student-email, #student-otp, #student-first-name");
        field?.focus({ preventScroll: true });
      });
    });
  };

  const signInWithGoogle = async () => {
    setAuthError("");
    if (!supabase) {
      setAuthError("La conexión todavía no está configurada. Revisa las variables de Supabase.");
      return;
    }
    const redirectTo = new URL(import.meta.env.BASE_URL || "/", window.location.origin).toString();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
    if (error) setAuthError(error.message);
  };

  const sendEmailOtp = async (email) => {
    if (!supabase) return new Error("La conexión con Supabase todavía no está configurada.");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });
    return error;
  };

  const verifyEmailOtp = async (email, token) => {
    if (!supabase) return new Error("La conexión con Supabase todavía no está configurada.");
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: "email",
    });
    return error;
  };

  const submitRegistration = async (details) => {
    if (!supabase || !authUser) return { error: new Error("Inicia sesión primero.") };
    const payload = {
      p_first_name: details.firstName.trim(),
      p_second_name: details.secondName.trim(),
      p_last_name: details.lastName.trim(),
      p_second_last_name: details.secondLastName.trim(),
      p_group_name: details.groupName,
    };
    const { data, error } = await supabase.rpc("register_student_participant", payload);
    if (!error) {
      const registeredParticipant = Array.isArray(data) ? data[0] : data;
      setParticipant(registeredParticipant ?? null);
    }
    return { data, error };
  };

  const updateOwnStudentProfile = async (details) => {
    if (!supabase || !authUser || !can(authRole, "profile:update:own") || !participant?.is_active) {
      return { error: new Error("No tienes permiso para editar este perfil.") };
    }
    const payload = {
      p_first_name: String(details.first_name ?? "").trim(),
      p_second_name: String(details.second_name ?? "").trim(),
      p_last_name: String(details.last_name ?? "").trim(),
      p_second_last_name: String(details.second_last_name ?? "").trim(),
      p_group_name: details.group_name,
    };
    const { data, error } = await supabase.rpc("update_own_student_profile", payload);
    if (!error) {
      const updated = Array.isArray(data) ? data[0] : data;
      if (updated) setParticipant(updated);
    }
    return { data, error };
  };

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    setAuthError("");
    navigate("inicio");
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Saltar al contenido</a>
      <main id="main-content" key={page} className="page-transition" tabIndex={-1}>
        {page === "inicio" && (
          <Home
            onNavigate={navigate}
            onGoogleLogin={() => signInWithGoogle("student")}
            onSendOtp={sendEmailOtp}
            onVerifyOtp={verifyEmailOtp}
            onSubmitRegistration={submitRegistration}
            onUpdateProfile={updateOwnStudentProfile}
            onSignOut={signOut}
            authUser={authUser}
            authRole={authRole}
            participant={participant}
            authReady={authReady}
            configured={isSupabaseConfigured}
          />
        )}
        {page === "votaciones" && <VotingPage onStudentLogin={openStudentLogin} authUser={authUser} authRole={authRole} authReady={authReady} participant={participant} selectedCategory={selectedCategory} onNavigate={navigate} />}
        {page === "resultados" && <ResultsPage onNavigate={navigate} selectedCategory={selectedCategory} />}
        {page === "admin" && (
          <AdminPage
            onNavigate={navigate}
            onGoogleLogin={signInWithGoogle}
            onSendOtp={sendEmailOtp}
            onVerifyOtp={verifyEmailOtp}
            onSignOut={signOut}
            onClearAuthError={() => setAuthError("")}
            authError={authError}
            configured={isSupabaseConfigured}
            authUser={authUser}
            authRole={authRole}
            authReady={authReady}
          />
        )}
      </main>
      {page === "inicio" && <HomeFooter onNavigate={navigate} />}
      <div className={`pps-welcome-loader ${showWelcome ? "is-visible" : "is-hidden"}`} aria-hidden={!showWelcome} role="group" aria-label="Bienvenida a la Promoción 2027">
        <div className="pps-welcome-orbit pps-welcome-orbit-one" />
        <div className="pps-welcome-orbit pps-welcome-orbit-two" />
        <div className="pps-welcome-emblem-wrap">
          <img src={`${import.meta.env.BASE_URL}insignia-promocion-2027.jpg`} alt="Insignia de la Promoción 2027 de la Escuela Secundaria Pedro Pablo Sánchez" />
        </div>
        <span className="pps-welcome-kicker">ESCUELA SECUNDARIA</span>
        <strong>PEDRO PABLO SÁNCHEZ</strong>
        <small>PROMOCIÓN 2027 · LA CHORRERA</small>
      </div>
    </div>
  );
}

function Home({
  onNavigate, onGoogleLogin, onSendOtp, onVerifyOtp,
  onSubmitRegistration, onUpdateProfile, onSignOut, authUser, authRole, participant,
  authReady, configured
}) {
  const [studentStep, setStudentStep] = useState(1);
  const [studentEmail, setStudentEmail] = useState("");
  const [studentToken, setStudentToken] = useState("");
  const [firstName, setFirstName] = useState("");
  const [secondName, setSecondName] = useState("");
  const [lastName, setLastName] = useState("");
  const [secondLastName, setSecondLastName] = useState("");
  const [studentGroup, setStudentGroup] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState("");
  const [profileDraft, setProfileDraft] = useState({
    first_name: "", second_name: "", last_name: "", second_last_name: "", group_name: "",
  });
  const firstProfileField = useRef(null);

  const handleAccessSubmit = async (event) => {
    event.preventDefault();
    setFeedback("");
    setBusy(true);
    try {
      if (studentStep === 1) {
        const error = await onSendOtp(studentEmail);
        if (error) throw error;
        setStudentStep(2);
        setFeedback("Te enviamos un código de seis dígitos. Revisa tu bandeja de entrada y spam.");
      } else {
        const error = await onVerifyOtp(studentEmail, studentToken);
        if (error) throw error;
        setFeedback("Correo verificado. Comprobando tu registro escolar…");
      }
    } catch (error) {
      setFeedback("No se pudo completar el acceso. " + (error?.message || "Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  };

  const handleRegistrationSubmit = async (event) => {
    event.preventDefault();
    setFeedback("");
    setBusy(true);
    try {
      const details = { firstName, secondName, lastName, secondLastName, groupName: studentGroup };
      if ([firstName, secondName, lastName, secondLastName].some((value) => !value.trim())) {
        throw new Error("Completa los cuatro campos de nombres y apellidos.");
      }
      if (!STUDENT_GROUPS.includes(studentGroup)) throw new Error("Selecciona uno de los grupos disponibles.");
      const { error } = await onSubmitRegistration(details);
      if (error) throw error;
      setFeedback("Registro completado. Tu cuenta ya está habilitada para participar; no necesitas esperar una aprobación.");
    } catch (error) {
      setFeedback("No se pudo completar el registro. " + (error?.message || "Inténtalo nuevamente."));
    } finally {
      setBusy(false);
    }
  };

  const beginProfileEdit = () => {
    setProfileDraft({
      first_name: participant?.first_name || "",
      second_name: participant?.second_name || "",
      last_name: participant?.last_name || "",
      second_last_name: participant?.second_last_name || "",
      group_name: normaliseGroup(participant?.group_name) || "",
    });
    setProfileFeedback("");
    setProfileEditing(true);
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileFeedback("");
    const required = [profileDraft.first_name, profileDraft.last_name];
    if (required.some((value) => !String(value || "").trim()) ||
        !STUDENT_GROUPS.includes(profileDraft.group_name)) {
      setProfileFeedback("Revisa tus nombres, apellidos y selecciona un grupo válido.");
      return;
    }
    setProfileSaving(true);
    try {
      const { error } = await onUpdateProfile(profileDraft);
      if (error) throw error;
      setProfileEditing(false);
      setProfileFeedback("Perfil actualizado. Tus nombres, apellidos y grupo ya están guardados.");
    } catch (error) {
      setProfileFeedback(error?.message || "No se pudo actualizar tu perfil. Inténtalo nuevamente.");
    } finally {
      setProfileSaving(false);
    }
  };

  const isStaff = ["owner", "coowner", "admin"].includes(authRole);
  const participantFullName = participant
    ? [participant.first_name, participant.second_name, participant.last_name, participant.second_last_name].filter(Boolean).join(" ")
    : "";

  return (
    <>
    <section id="inicio" className="hero canyon-hero">
      <AnimatedBackdrop />
      <header className="canyon-topbar">
        <Brand compact />
        <nav className="canyon-top-nav" aria-label="Navegación principal">
          <button type="button" onClick={() => onNavigate("resultados")}>Resultados</button>
          <button className="canyon-primary-link" type="button" onClick={() => onNavigate("votaciones")}>
            Explorar votaciones <Icon name="arrow" size={15} />
          </button>
          <button className="canyon-admin-link" type="button" aria-label="Administración" onClick={() => onNavigate("admin")}><span className="canyon-admin-label-full">Administración</span><span className="canyon-admin-label-short">Admin</span></button>
        </nav>
      </header>

      <div className="canyon-layout">
        <div className="canyon-left">
          <div className="canyon-pitch">
            <span className="canyon-eyebrow rv" style={{ "--d": 80 }}>PEDRO PABLO SÁNCHEZ · PROMOCIÓN 2027</span>
            <h1 className="rv" style={{ "--d": 120 }}>Votaciones<br /><span>estudiantiles 2027.</span></h1>
            <p className="rv" style={{ "--d": 220 }}>Participa en las decisiones de nuestra promoción. Accede, conoce las propuestas y haz que tu voto cuente.</p>
            <div className="canyon-quote">
              <span className="canyon-quote-mark">27</span>
              <p>Una promoción. Muchas voces. <strong>Una decisión compartida.</strong><small>Comunidad estudiantil · 12° · La Chorrera</small></p>
            </div>
          </div>
          <div className="canyon-footerline">
            <span><i /> PARTICIPACIÓN ESTUDIANTIL</span></div>
        </div>

        <div className="canyon-auth-card student-profile-card rv" style={{ "--d": 340 }}>
          <div className="student-step-indicator" aria-label="Estado de acceso">
            <span className="is-active">01</span><i className={authUser ? "is-active" : ""} /><span className={authUser ? "is-active" : ""}>02</span>
            <small>{authUser ? "CUENTA" : studentStep === 1 ? "ACCESO" : "VERIFICACIÓN"}</small>
          </div>

          {!authUser ? (
            <>
              {studentStep === 1 ? (
                <>
                  <span className="canyon-card-kicker">ACCESO DE ESTUDIANTES</span>
                  <h2>Accede para<br /><span>participar.</span></h2>
                  <p className="canyon-card-description">Entra con Google o recibe un código en tu correo.</p>
                  <button className="canyon-google" type="button" onClick={onGoogleLogin} disabled={!configured}>
                    <GoogleMark /> Acceder con Google
                  </button>
                  <div className="canyon-divider">O CONTINÚA CON TU CORREO</div>
                  <form onSubmit={handleAccessSubmit}>
                    <label htmlFor="student-email">Correo electrónico</label>
                    <input id="student-email" name="email" type="email" value={studentEmail} onChange={(event) => setStudentEmail(event.target.value)} placeholder="tu.correo@ejemplo.com" autoComplete="email" spellCheck={false} aria-describedby={feedback ? "student-auth-feedback" : undefined} required />
                    <button className="canyon-email-submit" type="submit" disabled={busy || !configured}>{busy ? "Enviando…" : "Enviar código de acceso"} <Icon name="arrow" size={17} /></button>
                    <p className="canyon-form-status" role="status" aria-live="polite">Usa tu correo escolar; te enviaremos un código de seis dígitos.</p>
                    {feedback && <p id="student-auth-feedback" className={feedback.startsWith("No se") ? "auth-feedback auth-feedback-error" : "auth-feedback"} role={feedback.startsWith("No se") ? "alert" : "status"} aria-live={feedback.startsWith("No se") ? "assertive" : "polite"} aria-atomic="true">{feedback}</p>}
                  </form>
                  <p className="canyon-terms"><Icon name="lock" size={13} /> Verifica tu correo para completar tu registro escolar.</p>
                </>
              ) : (
                <>
                  <span className="canyon-card-kicker">VERIFICACIÓN DE CORREO · PASO 2</span>
                  <h2>Revisa tu<br /><span>bandeja de entrada.</span></h2>
                  <p className="canyon-card-description">Enviamos un código de seis dígitos a <strong>{studentEmail}</strong>.</p>
                  <form onSubmit={handleAccessSubmit}>
                    <label htmlFor="student-otp">Código de verificación</label>
                    <input id="student-otp" name="one-time-code" type="text" inputMode="numeric" autoComplete="one-time-code" spellCheck={false} maxLength={6} pattern="[0-9]{6}" value={studentToken} onChange={(event) => setStudentToken(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" aria-describedby={feedback ? "student-otp-feedback" : undefined} required />
                    <button className="canyon-email-submit" type="submit" disabled={busy || studentToken.length !== 6}>{busy ? "Verificando…" : "Verificar código"} <Icon name="arrow" size={17} /></button>
                    {feedback && <p id="student-otp-feedback" className={feedback.startsWith("No se") ? "auth-feedback auth-feedback-error" : "auth-feedback"} role={feedback.startsWith("No se") ? "alert" : "status"} aria-live={feedback.startsWith("No se") ? "assertive" : "polite"} aria-atomic="true">{feedback}</p>}
                  </form>
                  <button className="text-button" type="button" onClick={() => { setStudentStep(1); setStudentToken(""); setFeedback(""); }}>Cambiar correo</button>
                </>
              )}
            </>
          ) : !authReady ? (
            <>
              <span className="canyon-card-kicker">CUENTA VERIFICADA</span>
              <h2>Comprobando<br /><span>tu identificación.</span></h2>
              <p className="canyon-card-description">Estamos consultando tus permisos y tu registro escolar.</p>
            </>
          ) : isStaff ? (
            <>
              <span className="canyon-card-kicker">ACCESO ADMINISTRATIVO</span>
              <h2>Sesión<br /><span>verificada.</span></h2>
              <p className="canyon-card-description">{authUser.email} · {authRole}</p>
              <button className="canyon-email-submit" type="button" onClick={() => onNavigate("admin")}>Ir a administración <Icon name="arrow" size={17} /></button>
              <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
            </>
          ) : participant?.is_active ? (
            <>
              <span className="canyon-card-kicker">IDENTIDAD ESCOLAR REGISTRADA</span>
              <h2>Hola, {participant.first_name}.<br /><span>Ya puedes participar.</span></h2>
              <p className="canyon-card-description">{participantFullName} · Grupo {participant.group_name}</p>
              <button className="canyon-email-submit" type="button" onClick={() => onNavigate("votaciones", "prenda")}>Ver votaciones <Icon name="arrow" size={17} /></button>
              {!profileEditing ? (
                <div className="student-profile-actions" role="group" aria-label="Acciones del perfil">
                  <button className="text-button" type="button" onClick={beginProfileEdit}>Editar mi perfil</button>
                  <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
                </div>
              ) : (
                <>
                <form className="student-profile-editor" onSubmit={handleProfileSubmit}>
                  <div className="student-profile-editor-heading">
                    <strong>Mi perfil</strong>
                    <small>Puedes corregir tus nombres, apellidos y grupo. Tu cuenta y tus votos no se modifican.</small>
                  </div>
                  <div className="student-fields-grid student-fields-four">
                    <div className="student-field">
                      <label htmlFor="profile-first-name">Primer nombre</label>
                      <input id="profile-first-name" name="first_name" type="text" autoComplete="given-name" maxLength={70} required value={profileDraft.first_name} onChange={(event) => setProfileDraft({ ...profileDraft, first_name: event.target.value })}/>
                    </div>
                    <div className="student-field">
                      <label htmlFor="profile-second-name">Segundo nombre</label>
                      <input id="profile-second-name" name="second_name" type="text" autoComplete="additional-name" maxLength={70} value={profileDraft.second_name} onChange={(event) => setProfileDraft({ ...profileDraft, second_name: event.target.value })}/>
                    </div>
                    <div className="student-field">
                      <label htmlFor="profile-last-name">Primer apellido</label>
                      <input id="profile-last-name" name="last_name" type="text" autoComplete="family-name" maxLength={70} required value={profileDraft.last_name} onChange={(event) => setProfileDraft({ ...profileDraft, last_name: event.target.value })}/>
                    </div>
                    <div className="student-field">
                      <label htmlFor="profile-second-last-name">Segundo apellido</label>
                      <input id="profile-second-last-name" name="second_last_name" type="text" autoComplete="off" maxLength={70} value={profileDraft.second_last_name} onChange={(event) => setProfileDraft({ ...profileDraft, second_last_name: event.target.value })}/>
                    </div>
                    <div className="student-field student-group-field">
                      <label htmlFor="profile-group">Grupo</label>
                      <select id="profile-group" name="group_name" autoComplete="off" required value={profileDraft.group_name} onChange={(event) => setProfileDraft({ ...profileDraft, group_name: event.target.value })}>
                        <option value="">Selecciona tu grupo</option>
                        {STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="student-profile-editor-actions">
                    <button className="text-button" type="button" disabled={profileSaving} onClick={() => setProfileEditing(false)}>Cancelar</button>
                    <button className="canyon-email-submit" type="submit" disabled={profileSaving}>{profileSaving ? "Guardando…" : "Guardar perfil"} <Icon name="arrow" size={17}/></button>
                  </div>
                  {profileFeedback && <p className="auth-feedback" role="status" aria-live="polite">{profileFeedback}</p>}
                </form>
                <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
                </>
              )}
              {!profileEditing && profileFeedback && <p className="auth-feedback" role="status" aria-live="polite">{profileFeedback}</p>}
            </>
          ) : participant && !participant.is_active ? (
            <>
              <span className="canyon-card-kicker">CUENTA INACTIVA</span>
              <h2>Contacta con<br /><span>la administración.</span></h2>
              <p className="canyon-card-description">Tu registro escolar está inactivo. El equipo de la promoción debe ayudarte a resolverlo.</p>
              <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
            </>
          ) : (
            <>
              <span className="canyon-card-kicker">REGISTRO ESCOLAR · PASO 2</span>
              <h2>Completa tus<br /><span>datos de estudiante.</span></h2>
              <p className="canyon-card-description">Tu correo ya está verificado. Completa los cuatro campos y elige tu grupo para habilitar tu cuenta inmediatamente.</p>
              <form onSubmit={handleRegistrationSubmit}>
                <div className="student-fields-grid student-fields-four">
                  <div className="student-field">
                    <label htmlFor="student-first-name">Primer nombre</label>
                    <input ref={firstProfileField} id="student-first-name" name="first_name" type="text" value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="Primer nombre" autoComplete="given-name" maxLength={70} required />
                  </div>
                  <div className="student-field">
                    <label htmlFor="student-second-name">Segundo nombre</label>
                    <input id="student-second-name" name="second_name" type="text" autoComplete="additional-name" value={secondName} onChange={(event) => setSecondName(event.target.value)} placeholder="Segundo nombre" maxLength={70} required />
                  </div>
                  <div className="student-field">
                    <label htmlFor="student-first-surname">Primer apellido</label>
                    <input id="student-first-surname" name="last_name" type="text" value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Primer apellido" autoComplete="family-name" maxLength={70} required />
                  </div>
                  <div className="student-field">
                    <label htmlFor="student-second-surname">Segundo apellido</label>
                    <input id="student-second-surname" name="second_last_name" type="text" autoComplete="off" value={secondLastName} onChange={(event) => setSecondLastName(event.target.value)} placeholder="Segundo apellido" maxLength={70} required />
                  </div>
                  <div className="student-field student-group-field">
                    <label htmlFor="student-group">Grupo</label>
                    <select id="student-group" name="group_name" autoComplete="off" value={studentGroup} onChange={(event) => setStudentGroup(event.target.value)} required>
                      <option value="">Selecciona tu grupo</option>
                      {STUDENT_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                    </select>
                  </div>
                </div>
                <button className="canyon-email-submit" type="submit" disabled={busy}>{busy ? "Registrando…" : "Completar registro y continuar"} <Icon name="arrow" size={17} /></button>
                {feedback && <p id="student-registration-feedback" className={feedback.startsWith("No se") ? "auth-feedback auth-feedback-error" : "auth-feedback"} role={feedback.startsWith("No se") ? "alert" : "status"} aria-live={feedback.startsWith("No se") ? "assertive" : "polite"} aria-atomic="true">{feedback}</p>}
              </form>
              <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
            </>
          )}

          {/* Feedback is announced inside the active form that produced it. */}
          {!configured && !authUser && <p className="canyon-terms"><Icon name="lock" size={13} /> La autenticación espera la configuración de las variables de Supabase.</p>}
        </div>
      </div>
    </section>

    <section className="public-hub-section" aria-labelledby="public-hub-title">
      <div className="public-hub-shell">
        <div className="public-hub-heading">
          <div>
            <span className="public-hub-kicker">P.P.S. · PROMOCIÓN 2027</span>
            <h2 id="public-hub-title">Explora las votaciones.</h2>
          </div>
          <p>Accede a las votaciones abiertas y revisa los resultados que ya fueron publicados.</p>
        </div>
        <div className="public-hub-grid">
          <button className="public-hub-card public-hub-card-prenda" type="button" onClick={() => onNavigate("votaciones", "prenda")}>
            <span className="public-hub-art public-hub-art-prenda" aria-hidden="true"><i/><b/><em/></span>
            <span className="public-hub-copy">
              <small>01 · VESTUARIO</small>
              <strong>Prendas</strong>
              <span>Diseños, piezas y propuestas para vestir la promoción.</span>
            </span>
            <span className="public-hub-arrow"><Icon name="arrow" size={18} /></span>
          </button>
          <button className="public-hub-card public-hub-card-nombre" type="button" onClick={() => onNavigate("votaciones", "nombre")}>
            <span className="public-hub-art public-hub-art-nombre" aria-hidden="true"><i>P</i><b>P</b><em>27</em></span>
            <span className="public-hub-copy">
              <small>02 · IDENTIDAD</small>
              <strong>Nombres</strong>
              <span>Ideas para nombrar lo que nos representará.</span>
            </span>
            <span className="public-hub-arrow"><Icon name="arrow" size={18} /></span>
          </button>
          <button className="public-hub-card public-hub-card-libre" type="button" onClick={() => onNavigate("votaciones", "libre")}>
            <span className="public-hub-art public-hub-art-libre" aria-hidden="true"><i/><b/><em/><strong>✳</strong></span>
            <span className="public-hub-copy">
              <small>03 · IMAGINACIÓN</small>
              <strong>Ideas libres</strong>
              <span>Propuestas diferentes que también merecen ser escuchadas.</span>
            </span>
            <span className="public-hub-arrow"><Icon name="arrow" size={18} /></span>
          </button>
        </div>
        <div className="public-hub-results">
          <span>¿Buscas una decisión que ya se cerró?</span>
          <div className="public-hub-result-actions">
            <button type="button" onClick={() => onNavigate("resultados")}>Ver resultados publicados <Icon name="arrow" size={15}/></button>
            <button className="public-hub-primary canyon-primary-link" type="button" onClick={() => onNavigate("votaciones")}>Explorar votaciones <Icon name="arrow" size={15}/></button>
          </div>
        </div>
      </div>
    </section>

    
    </>
  );
}

function HomeFooter({ onNavigate }) {
  return (
    <footer className="site-footer pps-home-signoff">
      <div className="footer-main">
        <Brand/>
        <p>Pedro Pablo Sánchez · Promoción 2027<br/>La Chorrera, Panamá</p>
        <div className="footer-seal">P.P.S. <b>/</b> 2027</div>
      </div>
      <div className="footer-bottom">
        <span>PLATAFORMA DE PARTICIPACIÓN · PROMOCIÓN 2027</span>
        <nav aria-label="Enlaces de la plataforma">
          <button type="button" onClick={() => onNavigate("inicio")}>Inicio</button>
          <button type="button" onClick={() => onNavigate("votaciones")}>Votaciones</button>
          <button type="button" onClick={() => onNavigate("resultados")}>Resultados</button>
          <button type="button" onClick={() => onNavigate("admin")}>Administración</button>
        </nav>
      </div>
    </footer>
  );
}

const PROPOSAL_CATEGORIES = [
  { id: "prenda", label: "Prendas", eyebrow: "01 · VESTUARIO", description: "Diseños y piezas que podrían formar parte del uniforme o recuerdo de la promoción." },
  { id: "nombre", label: "Nombres", eyebrow: "02 · IDENTIDAD", description: "Nombres, conceptos y formas de llamar aquello que nos representará." },
  { id: "libre", label: "Ideas libres", eyebrow: "03 · PROPUESTAS ABIERTAS", description: "Ideas que no encajan en las otras categorías, pero pueden mejorar nuestra promoción." },
];

function PublicPageNav({ active, onNavigate }) {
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

function CategoryArtwork({ category }) {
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
              <text className="pps-art-number" x="55" y="61">27</text>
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
      <span className="pps-category-art-index">27</span>
    </span>
  );
}

function CategoryEmpty({ category, isResults = false }) {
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

function CategoryJumpNav({ items, active, onSelect, purpose = "votaciones" }) {
  return (
    <nav className="pps-category-jump" aria-label="Saltar a una categoría">
      {items.map((item) => (
        <button key={item.id} type="button" className={active === item.id ? "is-active" : ""}
          aria-pressed={active === item.id} onClick={() => onSelect(item.id)}>
          <CategoryArtwork category={item.id}/>
          <span className="pps-category-jump-copy">
            <strong>{item.label}</strong>
            <small>{purpose === "resultados"
              ? item.count + (item.count === 1 ? " propuesta publicada" : " propuestas publicadas")
              : item.count + (item.count === 1 ? " propuesta" : " propuestas")}</small>
          </span>
          <span className="pps-category-jump-arrow" aria-hidden="true">↗</span>
        </button>
      ))}
    </nav>
  );
}

function PublicVoteStamp() {
  return (
    <span className="pps-vote-stamp" aria-hidden="true">
      <svg viewBox="0 0 36 36"><path d="M8 18.5 14.6 25 28 11.5"/></svg>
      <small>P.P.S.</small>
      <b>27</b>
    </span>
  );
}

function VotingPage({ onStudentLogin, authUser, authRole, authReady, participant, selectedCategory, onNavigate }) {
  const [proposals, setProposals] = useState([]);
  const [ownVotes, setOwnVotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyProposal, setBusyProposal] = useState(null);
  const [voteFeedback, setVoteFeedback] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeCategory, setActiveCategory] = useState(selectedCategory || "prenda");
  const [commentDrafts, setCommentDrafts] = useState({});

  useEffect(() => {
    let active = true;
    const loadPublicVotes = async () => {
      setLoading(true);
      setLoadError("");
      if (!supabase) {
        setLoadError("La consulta pública no está disponible en este momento.");
        setLoading(false);
        return;
      }

      const { data: proposalRows, error: proposalError } = await supabase
        .from("voting_proposals")
        .select("id, title, description, category, image_url, starts_at, ends_at, created_at")
        .eq("status", "open")
        .order("created_at", { ascending: false });

      if (proposalError) {
        if (active) {
          setLoadError("No se pudieron cargar las propuestas. Inténtalo nuevamente.");
          setLoading(false);
        }
        return;
      }

      const ids = (proposalRows ?? []).map((proposal) => proposal.id);
      let optionRows = [];
      if (ids.length) {
        const { data, error } = await supabase
          .from("voting_options")
          .select("id, proposal_id, label, description, sort_order")
          .in("proposal_id", ids)
          .order("sort_order", { ascending: true });
        if (error) {
          if (active) {
            setLoadError("No se pudieron cargar los datos de las propuestas.");
            setLoading(false);
          }
          return;
        }
        optionRows = data ?? [];
      }

      let voteRows = [];
      if (authUser?.id && authRole === "student") {
        const { data, error } = await supabase
          .from("votes")
          .select("proposal_id, option_id, status")
          .eq("user_id", authUser.id);
        if (!error) voteRows = data ?? [];
      }

      const now = Date.now();
      const visibleProposals = (proposalRows ?? [])
        .filter((proposal) => !proposal.ends_at || new Date(proposal.ends_at).getTime() > now)
        .map((proposal) => ({
          ...proposal,
          category: PROPOSAL_CATEGORIES.some((category) => category.id === proposal.category) ? proposal.category : "libre",
          options: optionRows.filter((option) => option.proposal_id === proposal.id),
        }));

      if (active) {
        setProposals(visibleProposals);
        setOwnVotes(voteRows);
        setLoading(false);
      }
    };

    loadPublicVotes().catch(() => {
      if (active) {
        setLoadError("Ocurrió un error al consultar las propuestas.");
        setLoading(false);
      }
    });

    return () => { active = false; };
  }, [authUser?.id, authRole, reloadKey]);

  useEffect(() => {
    setActiveCategory(
      PROPOSAL_CATEGORIES.some((category) => category.id === selectedCategory)
        ? selectedCategory
        : "prenda"
    );
  }, [selectedCategory]);

  const submitVote = async (proposal) => {
    if (!authUser) {
      onStudentLogin();
      return;
    }
    if (!authReady) {
      setVoteFeedback({ proposalId: proposal.id, error: true, message: "Estamos verificando tu acceso. Inténtalo nuevamente en unos segundos." });
      return;
    }
    if (authRole !== "student") {
      setVoteFeedback({ proposalId: proposal.id, error: true, message: "Las votaciones están disponibles únicamente para cuentas de estudiante." });
      return;
    }
    if (!participant?.is_active) {
      onStudentLogin();
      return;
    }

    // Una propuesta es una papeleta individual: solo necesita su opción técnica de voto.
    const optionId = proposal.options[0]?.id;
    if (!optionId) {
      setVoteFeedback({ proposalId: proposal.id, error: true, message: "Esta propuesta todavía no está lista para recibir votos." });
      return;
    }

    const rawComment = commentDrafts[proposal.id] ?? "";
    const trimmedComment = rawComment.trim();
    if (rawComment.length > 500) {
      setVoteFeedback({ proposalId: proposal.id, error: true, message: "El comentario no puede superar los 500 caracteres." });
      return;
    }
    if (rawComment.length > 0 && !trimmedComment) {
      setVoteFeedback({ proposalId: proposal.id, error: true, message: "El comentario no puede contener únicamente espacios." });
      return;
    }

    setBusyProposal(proposal.id);
    setVoteFeedback(null);
    try {
      const { error } = await supabase.from("votes").insert({
        proposal_id: proposal.id,
        option_id: optionId,
        user_id: authUser.id,
        comment: trimmedComment || null,
      });

      if (error) {
        const alreadyVoted = error.code === "23505";
        setVoteFeedback({
          proposalId: proposal.id,
          error: true,
          message: alreadyVoted
            ? "Tu voto para esta propuesta ya está registrado."
            : "No se pudo registrar el voto. Comprueba tu identificación escolar e inténtalo nuevamente.",
        });
        if (alreadyVoted) {
          const { data } = await supabase.from("votes").select("proposal_id, option_id, status").eq("user_id", authUser.id);
          if (data) setOwnVotes(data);
        }
      } else {
        setOwnVotes((current) => [...current, { proposal_id: proposal.id, option_id: optionId, status: "pending" }]);
        setCommentDrafts((current) => ({ ...current, [proposal.id]: "" }));
        setVoteFeedback({ proposalId: proposal.id, error: false, message: "Tu voto fue enviado y está pendiente de revisión. Se contabilizará cuando sea aprobado." });
      }
    } catch {
      setVoteFeedback({
        proposalId: proposal.id,
        error: true,
        message: "No se pudo conectar con el sistema de votaciones. Inténtalo nuevamente.",
      });
    } finally {
      setBusyProposal(null);
    }
  };

  const now = Date.now();
  const eligible = Boolean(authReady && authUser && authRole === "student" && participant?.is_active);
  const categoryCounts = PROPOSAL_CATEGORIES.map((category) => ({
    ...category,
    count: proposals.filter((proposal) => proposal.category === category.id).length,
  }));
  const jumpToCategory = (categoryId) => {
    setActiveCategory(categoryId);
    onNavigate("votaciones", categoryId);
  };
  const activeCategoryInfo = PROPOSAL_CATEGORIES.find((category) => category.id === activeCategory) ?? PROPOSAL_CATEGORIES[0];

  return (
    <section className="inner-page section-wrap public-list-page">
      <PublicPageNav active="votaciones" onNavigate={onNavigate}/>
      <header className="pps-public-page-hero pps-voting-page-hero">
        <div className="pps-public-page-hero-copy">
          <span className="pps-public-eyebrow">PROMOCIÓN 2027 · PARTICIPACIÓN</span>
          <span className="pps-public-step">{activeCategoryInfo.eyebrow}</span>
          <h1>Votaciones<br /><em>{activeCategoryInfo.label.toLowerCase()}.</em></h1>
          <p>{activeCategoryInfo.description} Cada propuesta recibe un voto por estudiante; puedes apoyar distintas propuestas y añadir un comentario opcional.</p>
          <div className="pps-public-hero-foot">
            <span><i /> VOTO INDIVIDUAL</span><span>REVISIÓN ANTES DEL RECUENTO</span>
          </div>
        </div>
        <div className="pps-public-page-hero-art">
          <CategoryArtwork category={activeCategory}/>
          <span className="pps-public-hero-art-ring" />
          <strong>27</strong>
          <small>P.P.S. · PROMOCIÓN</small>
        </div>
      </header>
      {!loading && !loadError && <CategoryJumpNav items={categoryCounts} active={activeCategory} onSelect={jumpToCategory}/>}

      {loading ? (
        <div className="content-panel public-loading" role="status">Cargando propuestas…</div>
      ) : loadError ? (
        <div className="content-panel">
          <EmptyState icon="clock" title="No se pudo cargar la información" text={loadError}/>
          <div className="public-retry-action"><button className="public-action-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>Reintentar consulta</button></div>
        </div>
      ) : (
        <div className="public-category-stack">
          {PROPOSAL_CATEGORIES.filter((category) => category.id === activeCategory).map((category) => {
            const categoryProposals = proposals.filter((proposal) => proposal.category === category.id);
            return (
              <section id={`category-${category.id}`} data-category={category.id} className={`public-category-section public-category-${category.id}`} key={category.id} tabIndex={-1}>
                <div className="public-category-heading">
                  <div className="pps-category-heading-main">
                    <CategoryArtwork category={category.id}/>
                    <div><span>{category.eyebrow}</span><h2>{category.label}</h2><p>{category.description}</p></div>
                  </div>
                  <strong>{String(categoryProposals.length).padStart(2, "0")} <small>{categoryProposals.length === 1 ? "propuesta" : "propuestas"}</small></strong>
                </div>
                {categoryProposals.length ? <div className="public-proposal-grid">
                  {categoryProposals.map((proposal) => {
                    const startsAt = proposal.starts_at ? new Date(proposal.starts_at).getTime() : null;
                    const endsAt = proposal.ends_at ? new Date(proposal.ends_at).getTime() : null;
                    const scheduled = startsAt !== null && startsAt > now;
                    const canVoteNow = !scheduled && (endsAt === null || endsAt > now);
                    const existingVote = ownVotes.find((vote) => vote.proposal_id === proposal.id);
                    const canCast = canVoteNow && proposal.options.length > 0;

                    return (
                      <article className={`public-proposal-card public-proposal-${category.id}`} key={proposal.id}>
                        {category.id === "prenda" && (
                          <div className="public-proposal-image">
                            {proposal.image_url
                              ? <img src={proposal.image_url} alt={`Imagen de la propuesta ${proposal.title}`} loading="lazy" />
                              : <div className="public-proposal-image-empty"><span>P.P.S.</span><small>PROPUESTA DE VESTUARIO</small></div>}
                          </div>
                        )}
                        <div className="public-proposal-content">
                          <div className="public-proposal-topline">
                            <span className="public-proposal-label">{category.eyebrow} · PROPUESTA INDIVIDUAL</span>
                            <span className={scheduled ? "public-status is-scheduled" : "public-status is-open"}>
                              <i /> {scheduled ? "Programada" : "Abierta"}
                            </span>
                          </div>
                          <h2>{proposal.title}</h2>
                          {proposal.description && <p className="public-proposal-description">{proposal.description}</p>}
                          <p className="public-proposal-date">
                            <Icon name="clock" size={14} />
                            {scheduled
                              ? `Abre el ${formatPublicDate(proposal.starts_at)}`
                              : endsAt
                                ? `Cierra el ${formatPublicDate(proposal.ends_at)}`
                                : "Votación disponible"}
                          </p>

                          {existingVote ? (
                            <div className={`public-vote-state pps-vote-status-${existingVote.status || "pending"}`} role="status">
                              <PublicVoteStamp/>
                              <span>
                                <strong>{existingVote.status === "approved" ? "Voto aprobado" : existingVote.status === "rejected" ? "Voto rechazado" : "Voto pendiente de revisión"}</strong>
                                <small>{existingVote.status === "approved"
                                  ? "Tu apoyo ya forma parte del recuento oficial."
                                  : existingVote.status === "rejected"
                                    ? "Este voto no se contabiliza. Contacta con la administración si necesitas aclararlo."
                                    : "Tu voto se contabilizará en los resultados cuando sea aprobado."}</small>
                              </span>
                            </div>
                          ) : canCast && eligible ? (
                            <>
                              <div className="pps-vote-comment-field">
                                <label htmlFor={`vote-comment-${proposal.id}`}>¿Quieres dejar un comentario sobre tu elección? <span>Opcional</span></label>
                                <textarea
                                  id={`vote-comment-${proposal.id}`}
                                  rows={3}
                                  maxLength={500}
                                  value={commentDrafts[proposal.id] ?? ""}
                                  disabled={busyProposal === proposal.id}
                                  onChange={(event) => setCommentDrafts((current) => ({ ...current, [proposal.id]: event.target.value }))}
                                  placeholder="Escribe un comentario si deseas explicar tu elección..."
                                />
                                <small>{(commentDrafts[proposal.id] ?? "").length}/500 caracteres</small>
                              </div>
                              <button
                                className="public-action-button"
                                type="button"
                                disabled={busyProposal === proposal.id}
                                onClick={() => submitVote(proposal)}
                              >
                                {busyProposal === proposal.id ? "Enviando…" : "Enviar voto para revisión"}
                                <Icon name="arrow" size={16} />
                              </button>
                            </>
                          ) : canVoteNow ? (
                            <div className="public-vote-access">
                              <p>{!proposal.options.length
                                ? "Esta propuesta todavía se está preparando."
                                : !authUser
                                  ? "Inicia sesión con tu cuenta de estudiante para poder votar."
                                  : !authReady
                                    ? "Estamos verificando los permisos de tu cuenta."
                                    : authRole !== "student"
                                      ? "Las votaciones están disponibles únicamente para cuentas de estudiante."
                                      : "Completa tu registro escolar para habilitar tu cuenta y poder votar."}</p>
                              {!authUser || (authReady && authRole === "student" && !participant?.is_active) ? (
                                <button className="public-action-button" type="button" onClick={onStudentLogin}>
                                  {authUser ? "Completar acceso escolar" : "Iniciar sesión para votar"}
                                  <Icon name="arrow" size={16} />
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            <p className="public-scheduled-note">La votación todavía no está habilitada.</p>
                          )}

                          {voteFeedback?.proposalId === proposal.id && (
                            <p className={voteFeedback.error ? "public-vote-feedback is-error" : "public-vote-feedback"} role="status">
                              {voteFeedback.message}
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div> : <CategoryEmpty category={category}/>}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ResultsPage({ onNavigate, selectedCategory }) {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [activeCategory, setActiveCategory] = useState(selectedCategory || "prenda");

  useEffect(() => {
    let active = true;
    const loadPublishedResults = async () => {
      setLoading(true);
      setLoadError("");
      if (!supabase) {
        setLoadError("La consulta pública no está disponible en este momento.");
        setLoading(false);
        return;
      }

      const { data: proposals, error: proposalError } = await supabase
        .from("voting_proposals")
        .select("id, title, description, category, image_url, created_at")
        .eq("results_published", true)
        .order("created_at", { ascending: false });

      if (proposalError) {
        if (active) {
          setLoadError("No se pudieron cargar los resultados publicados.");
          setLoading(false);
        }
        return;
      }

      const ids = (proposals ?? []).map((proposal) => proposal.id);
      if (!ids.length) {
        if (active) {
          setResults([]);
          setLoading(false);
        }
        return;
      }

      const [optionsResult, talliesResult] = await Promise.all([
        supabase.from("voting_options")
          .select("id, proposal_id, label, sort_order")
          .in("proposal_id", ids)
          .order("sort_order", { ascending: true }),
        supabase.from("vote_tallies")
          .select("proposal_id, option_id, vote_count")
          .in("proposal_id", ids),
      ]);

      if (optionsResult.error || talliesResult.error) {
        if (active) {
          setLoadError("No se pudieron cargar los datos de los resultados.");
          setLoading(false);
        }
        return;
      }

      const nextResults = buildPublishedResults(
        proposals ?? [],
        optionsResult.data ?? [],
        talliesResult.data ?? [],
      ).map((proposal) => ({
        ...proposal,
        category: PROPOSAL_CATEGORIES.some((category) => category.id === proposal.category) ? proposal.category : "libre",
      }));

      if (active) {
        setResults(nextResults);
        setLoading(false);
      }
    };

    loadPublishedResults().catch(() => {
      if (active) {
        setLoadError("Ocurrió un error al consultar los resultados.");
        setLoading(false);
      }
    });

    return () => { active = false; };
  }, [reloadKey]);

  useEffect(() => {
    setActiveCategory(
      PROPOSAL_CATEGORIES.some((category) => category.id === selectedCategory)
        ? selectedCategory
        : "prenda"
    );
  }, [selectedCategory]);

  const categoryCounts = PROPOSAL_CATEGORIES.map((category) => ({
    ...category,
    count: results.filter((proposal) => proposal.category === category.id).length,
  }));
  const currentCategory = PROPOSAL_CATEGORIES.find((category) => category.id === activeCategory) ?? PROPOSAL_CATEGORIES[0];
  const categoryResults = results.filter((proposal) => proposal.category === currentCategory.id);
  const categoryTotal = categoryResults.reduce((sum, proposal) => sum + proposal.totalVotes, 0);
  const highestCount = Math.max(0, ...categoryResults.map((proposal) => proposal.totalVotes));
  const leaders = categoryResults.filter((proposal) => proposal.totalVotes === highestCount);

  return (
    <section className="inner-page section-wrap public-list-page public-results-page">
      <PublicPageNav active="resultados" onNavigate={onNavigate}/>
      <header className="pps-public-page-hero pps-results-hero" data-testid="results-hero">
        <div className="section-heading pps-public-page-hero-copy pps-results-hero-copy">
          <span className="pps-public-eyebrow">PROMOCIÓN 2027 · TRANSPARENCIA</span>
          <span className="pps-public-step">{PROPOSAL_CATEGORIES.find((category) => category.id === activeCategory)?.eyebrow || "01 · VESTUARIO"}</span>
          <h1>Resultados<br /><em>publicados.</em></h1>
          <p>Consulta únicamente los resultados oficiales que la administración ha publicado. Las propuestas se comparan dentro de su propia categoría.</p>
        </div>
        <div className="pps-results-hero-number" aria-label="Promoción 2027">
          <span className="pps-results-hero-number-kicker">PROMOCIÓN</span>
          <strong>27</strong>
          <span className="pps-results-hero-number-rule"><i/> P.P.S. <i/></span>
          <span className="pps-results-hero-number-year">DOS MIL VEINTISIETE · LA CHORRERA</span>
        </div>
      </header>

      {!loading && !loadError && (
        <CategoryJumpNav items={categoryCounts} active={activeCategory} onSelect={(categoryId) => onNavigate("resultados", categoryId)} purpose="resultados"/>
      )}

      {loading ? (
        <div className="content-panel public-loading" role="status">Cargando resultados publicados…</div>
      ) : loadError ? (
        <div className="content-panel">
          <EmptyState icon="chart" title="No se pudo cargar la información" text={loadError}/>
          <div className="public-retry-action"><button className="public-action-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>Reintentar consulta</button></div>
        </div>
      ) : (
        <section
          id={`results-category-${currentCategory.id}`}
          data-category={currentCategory.id}
          className={`public-category-section public-category-${currentCategory.id} public-results-category pps-results-active-category`}
          key={currentCategory.id}
          data-testid="results-active-category"
          aria-labelledby="pps-results-category-title"
          aria-live="polite"
        >
          <div className="public-category-heading">
            <div className="pps-category-heading-main">
              <CategoryArtwork category={currentCategory.id}/>
              <div>
                <span>{currentCategory.eyebrow} · RESULTADOS OFICIALES</span>
                <h2 id="pps-results-category-title">{currentCategory.label}</h2>
                <p>Comparación de votos entre las propuestas publicadas de esta categoría.</p>
              </div>
            </div>
            <strong>{categoryTotal.toLocaleString("es-PA")} <small>votos</small></strong>
          </div>
          {categoryResults.length ? <>
            {categoryResults.length > 1 && highestCount > 0 && (
              <p className="public-category-insight">
                {leaders.length > 1
                  ? `Empate en el mayor recuento publicado: ${leaders.map((proposal) => proposal.title).join(" · ")}.`
                  : `Mayor recuento entre las propuestas publicadas: ${leaders[0].title}.`}
              </p>
            )}
            <div className="public-proposal-grid">
              {categoryResults.map((proposal) => {
                const percentage = categoryTotal ? Math.round((proposal.totalVotes / categoryTotal) * 100) : 0;
                return (
                  <article className={`public-proposal-card public-proposal-${currentCategory.id}`} key={proposal.id}>
                    {currentCategory.id === "prenda" && proposal.image_url && <div className="public-proposal-image"><img src={proposal.image_url} alt={`Imagen de ${proposal.title}`} loading="lazy"/></div>}
                    <div className="public-proposal-content">
                      <div className="public-proposal-topline"><span className="public-proposal-label">{currentCategory.eyebrow}</span><span className="public-status is-published"><i/> Publicado</span></div>
                      <h2>{proposal.title}</h2>
                      {proposal.description && <p className="public-proposal-description">{proposal.description}</p>}
                      <div className="public-result-total"><strong>{proposal.totalVotes.toLocaleString("es-PA")}</strong><span>{proposal.totalVotes === 1 ? "voto recibido" : "votos recibidos"}</span></div>
                      <div className="public-result-option">
                        <div className="public-result-label"><strong>Porcentaje de los votos de esta categoría</strong><span>{percentage}%</span></div>
                        <div className="public-result-track" role="progressbar" aria-label={`Porcentaje de los votos de esta categoría para ${proposal.title}: ${proposal.totalVotes} de ${categoryTotal} votos`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percentage}><span style={{ width: `${percentage}%` }}/></div>
                      </div>
                      <p className="public-result-denominator">{proposal.totalVotes.toLocaleString("es-PA")} de {categoryTotal.toLocaleString("es-PA")} votos publicados en esta categoría.</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </> : <CategoryEmpty category={currentCategory} isResults/>}
        </section>
      )}
    </section>
  );
}
function AdminPage({
  onNavigate, onGoogleLogin, onSendOtp, onVerifyOtp, onSignOut, onClearAuthError,
  authError, configured, authUser, authRole, authReady
}) {
  const authorized = ["owner", "coowner", "admin"].includes(authRole);
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");

  const submitEmailAccess = async (event) => {
    event.preventDefault();
    setBusy(true);
    setLocalError("");
    onClearAuthError?.();
    try {
      const error = otpSent ? await onVerifyOtp(email, token) : await onSendOtp(email);
      if (error) throw error;
      if (!otpSent) {
        setOtpSent(true);
        setLocalError("Enviamos un código de seis dígitos. Revisa tu correo y la carpeta de spam.");
      }
    } catch (error) {
      setLocalError(error?.message || "No se pudo completar el acceso. Inténtalo nuevamente.");
    } finally {
      setBusy(false);
    }
  };

  if (authorized && authReady) {
    return (
      <Suspense fallback={<div className="admin-dashboard-loading" role="status" aria-live="polite">Cargando el panel administrativo…</div>}>
        <AdminDashboard authUser={authUser} authRole={authRole} onSignOut={onSignOut} onNavigate={onNavigate}/>
      </Suspense>
    );
  }

  return (
    <section className="inner-page section-wrap admin-page admin-gateway">
      <div className="admin-page-topline">
        <button className="admin-return" type="button" onClick={() => onNavigate("inicio")}><Icon name="arrow" size={15}/> Volver al inicio</button>
        <span className="admin-reference">P.P.S. <i/> PROMOCIÓN 2027</span>
      </div>
      <div className="admin-gateway-content">
        <div className="admin-gateway-heading">
          <span className="admin-overline"><i/> ÁREA PRIVADA</span>
          <h1>Acceso <em>administrativo.</em></h1>
          <p>Identifícate con el método vinculado a tu cuenta. Los permisos se verifican después de iniciar sesión.</p>
        </div>
        <div className="admin-access admin-login-card admin-gateway-card">
          <div className="admin-lock"><Icon name={authUser && !authReady ? "clock" : authorized ? "shield" : "lock"} size={25}/></div>
          <div className="admin-login-copy">
            {authUser && !authReady ? (
              <>
                <span className="admin-access-kicker">VERIFICACIÓN</span>
                <h2>Comprobando <em>permisos.</em></h2>
                <p>Estamos validando tu cuenta con los permisos guardados en el sistema.</p>
              </>
            ) : authUser ? (
              <>
                <span className="admin-access-kicker">ACCESO NO AUTORIZADO</span>
                <h2>Cuenta sin <em>permisos.</em></h2>
                <p>{authUser.email} no tiene un rol administrativo asignado. Inicia sesión con una cuenta autorizada.</p>
                <button className="button button-dark" type="button" onClick={onSignOut}>Cerrar sesión</button>
              </>
            ) : (
              <>
                <span className="admin-access-kicker">IDENTIDAD Y ACCESO</span>
                <h2>Continúa con tu<br/><em>cuenta autorizada.</em></h2>
                <p>Accede directamente con Google o solicita un código de verificación por correo.</p>
                <button className="button button-dark button-full google-login-button" type="button" onClick={onGoogleLogin} disabled={!configured || busy}>
                  <GoogleMark/> Continuar con Google
                </button>
                <div className="canyon-divider">O CONTINÚA CON TU CORREO</div>
                <form className="admin-email-auth admin-gateway-auth" onSubmit={submitEmailAccess}>
                  <label htmlFor="gateway-email">Correo electrónico</label>
                  <input id="gateway-email" name="email" type="email" value={email}
                    onChange={(event) => { setEmail(event.target.value); setToken(""); setLocalError(""); onClearAuthError?.(); }}
                    placeholder="correo@ejemplo.com" autoComplete="email" spellCheck={false} disabled={busy || otpSent}
                    aria-describedby="admin-auth-feedback" required/>
                  {otpSent && (
                    <>
                      <label htmlFor="gateway-otp">Código de verificación</label>
                      <input id="gateway-otp" name="one-time-code" type="text" inputMode="numeric" autoComplete="one-time-code" spellCheck={false}
                        maxLength={6} pattern="[0-9]{6}" value={token}
                        onChange={(event) => { setToken(event.target.value.replace(/\D/g, "").slice(0, 6)); setLocalError(""); onClearAuthError?.(); }}
                        placeholder="000000" aria-describedby={(localError || authError) ? "admin-auth-feedback" : undefined} required/>
                    </>
                  )}
                  <button className="canyon-email-submit" type="submit" disabled={!configured || busy || (otpSent && token.length !== 6)}>
                    {busy ? "Comprobando…" : otpSent ? "Verificar código" : "Enviar código"} <Icon name="arrow" size={17}/>
                  </button>
                  <p id="admin-auth-feedback" className={localError.startsWith("Enviamos") ? "auth-feedback" : "auth-feedback auth-feedback-error"} role={localError.startsWith("Enviamos") ? "status" : "alert"} aria-live={localError.startsWith("Enviamos") ? "polite" : "assertive"} aria-atomic="true" hidden={!localError && !authError}>{localError || authError}</p>
                  {otpSent && <button className="admin-change-email" type="button" onClick={() => { setOtpSent(false); setToken(""); setLocalError(""); }}>Usar otro correo</button>}
                </form>
                {!configured && <p className="setup-note"><Icon name="lock" size={15}/><span>La conexión de autenticación todavía no está configurada.</span></p>}
              </>
            )}
          </div>
          <div className="admin-login-foot"><Icon name="shield" size={14}/><span>Iniciar sesión no concede permisos por sí solo. La autorización se comprueba contra Supabase.</span></div>
        </div>
      </div>
    </section>
  );
}

export default App;
