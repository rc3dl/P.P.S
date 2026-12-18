import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "./lib/supabase.js";
import { canViewTransition, withViewTransition } from "./motion/view-transition.js";
import { hasFinePointer, prefersReducedMotion } from "./motion/tokens.js";
import { HeroAmbient, HeroCollage, HeroRibbon, useHeroPointer } from "./motion/HeroScene.jsx";
import { AnimatedNumber } from "./motion/AnimatedNumber.jsx";

/* Página diferida que se puede precargar: si el chunk ya llegó, se pinta sin pasar por Suspense,
   así la View Transition captura la página nueva y no el "Cargando…". */
function preloadable(factory) {
  let Loaded = null;
  const load = () => factory().then((mod) => { Loaded = mod.default; return mod; });
  const Lazy = lazy(load);
  function PreloadablePage(props) {
    const [Component] = useState(() => Loaded || Lazy);
    return <Component {...props} />;
  }
  PreloadablePage.preload = load;
  return PreloadablePage;
}
const VotingPage = preloadable(() => import("./pages/VotingPage.jsx"));
const ResultsPage = preloadable(() => import("./pages/ResultsPage.jsx"));
const PAGE_PRELOAD = { votaciones: VotingPage.preload, resultados: ResultsPage.preload };
const AdminDashboard = lazy(() => import("./admin/AdminDashboard.jsx"));
import { STUDENT_GROUPS, normaliseGroup } from "./lib/participant-utils.js";
import { ROLE_PERMISSIONS, can } from "./lib/permissions.js";
import { Brand, CategoryArtwork, Icon, IntroSplash, Reveal, SiteHeader } from "./pages/public-shared.jsx";

export { ROLE_PERMISSIONS };

function preferredScrollBehavior(){
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}


const validPages = new Set(["inicio", "votaciones", "resultados", "admin"]);

function routeFromHash(hash = typeof window === "undefined" ? "" : window.location.hash) {
  const [requested, category] = String(hash || "").replace(/^#/, "").split("/");
  const nextPage = validPages.has(requested) ? requested : "inicio";
  return {
    page: nextPage,
    selectedCategory:
      ["votaciones", "resultados"].includes(nextPage) &&
      ["prenda", "nombre", "libre"].includes(category)
        ? category
        : "",
  };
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

function App() {
  const [page, setPage] = useState(() => routeFromHash().page);
  const [selectedCategory, setSelectedCategory] = useState(() => routeFromHash().selectedCategory);
  const [authUser, setAuthUser] = useState(null);
  const [authRole, setAuthRole] = useState(null);
  const [authPermissions, setAuthPermissions] = useState([]);
  const [participant, setParticipant] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const accountRefreshGeneration = useRef(0);
  const inviteClaimPromises = useRef(new Map());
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
      const [roleResult, participantResult, permissionResult] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle(),
        supabase.from("participants")
          .select("id, first_name, second_name, last_name, second_last_name, group_name, is_active")
          .eq("user_id", user.id).maybeSingle(),
        supabase.rpc("get_my_permissions"),
      ]);
      if (requestGeneration !== accountRefreshGeneration.current) return;
      if (roleResult.error || participantResult.error) {
        setAuthRole(null);
        setAuthPermissions([]);
        setParticipant(null);
        setAuthError("No se pudo verificar el estado y los permisos de esta cuenta.");
        return;
      }
      setAuthRole(roleResult.data?.role ?? null);
      setParticipant(participantResult.data ?? null);
      // Fail closed: if the permission service is unavailable, staff receive no delegated capabilities.
      setAuthPermissions(Array.isArray(permissionResult.data) ? permissionResult.data : []);
      setAuthError(permissionResult.error ? "No se pudo cargar la matriz de permisos de esta cuenta. Las funciones administrativas permanecerán bloqueadas." : "");
    } catch {
      if (requestGeneration !== accountRefreshGeneration.current) return;
      setAuthRole(null);
      setAuthPermissions([]);
      setParticipant(null);
      setAuthError("No se pudo consultar el estado de tu cuenta. Inténtalo nuevamente.");
    }
  };

  useEffect(() => {
    let active = true;
    let authEventReceived = false;
    let readinessGeneration = 0;
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    const hydrate = async (session, { claimInvite = true, generation } = {}) => {
      if (!active || generation !== readinessGeneration) return;
      const user = session?.user ?? null;
      setAuthUser(user);
      if (!user) {
        accountRefreshGeneration.current += 1;
        inviteClaimPromises.current.clear();
        setAuthRole(null);
        setAuthPermissions([]);
        setParticipant(null);
        if (active && generation === readinessGeneration) setAuthReady(true);
        return;
      }

      setAuthReady(false);
      await refreshAccount(user, { claimInvite });
      // A late getSession/INITIAL_SESSION/focus request must never mark a newer
      // account refresh ready while its role lookup is still pending.
      if (active && generation === readinessGeneration) setAuthReady(true);
    };

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authEventReceived) return;
      if (error) setAuthError(error.message);
      const generation = ++readinessGeneration;
      void hydrate(data?.session, { claimInvite: true, generation });
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      authEventReceived = true;
      if (!session?.user) {
        readinessGeneration += 1;
        accountRefreshGeneration.current += 1;
        inviteClaimPromises.current.clear();
        setAuthUser(null);
        setAuthRole(null);
        setAuthPermissions([]);
        setParticipant(null);
        setAuthReady(true);
        return;
      }

      const generation = ++readinessGeneration;
      setAuthUser(session.user);
      setAuthReady(false);
      const claimInvite = event === "SIGNED_IN" || event === "INITIAL_SESSION";
      // Defer Supabase work out of its auth callback, but retain the generation
      // assigned here so an older getSession result cannot win the race.
      window.setTimeout(() => {
        if (active && generation === readinessGeneration) {
          void hydrate(session, { claimInvite, generation });
        }
      }, 0);
    });

    return () => {
      active = false;
      readinessGeneration += 1;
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

  const pageRef = useRef(page);
  pageRef.current = page;

  useEffect(() => {
    const syncPage = () => {
      const nextRoute = routeFromHash();
      const apply = () => {
        setPage(nextRoute.page);
        setSelectedCategory(nextRoute.selectedCategory);
      };
      // Atrás/adelante entre páginas distintas: misma transición que al navegar.
      if (nextRoute.page !== pageRef.current) withViewTransition(apply);
      else apply();
    };
    syncPage();
    window.addEventListener("hashchange", syncPage);
    return () => window.removeEventListener("hashchange", syncPage);
  }, []);

  // Precarga en reposo de las páginas públicas: la navegación y su transición son inmediatas.
  useEffect(() => {
    const warm = () => { VotingPage.preload().catch(() => {}); ResultsPage.preload().catch(() => {}); };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm, { timeout: 4000 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 2500);
    return () => window.clearTimeout(id);
  }, []);

  /** Devuelve una promesa que se resuelve cuando la página nueva ya está en el DOM (si hay transición). */
  const navigate = (target, category = "") => {
    if (!validPages.has(target)) return undefined;
    const nextCategory = ["votaciones", "resultados"].includes(target) && ["prenda", "nombre", "libre"].includes(category) ? category : "";
    const nextHash = nextCategory ? `${target}/${nextCategory}` : target;
    if (target === pageRef.current || !canViewTransition()) {
      if (window.location.hash.slice(1) === nextHash) {
        setPage(target);
        setSelectedCategory(nextCategory);
      } else {
        window.location.hash = nextHash;
      }
      window.scrollTo({ top: 0, behavior: preferredScrollBehavior() });
      return undefined;
    }
    const preload = PAGE_PRELOAD[target]?.() ?? Promise.resolve();
    return preload.catch(() => {}).then(() => {
      const transition = withViewTransition(() => {
        if (window.location.hash.slice(1) !== nextHash) window.history.pushState(null, "", `#${nextHash}`);
        pageRef.current = target;
        setPage(target);
        setSelectedCategory(nextCategory);
        window.scrollTo({ top: 0, behavior: "instant" });
      });
      return transition?.updateCallbackDone.catch(() => {});
    });
  };

  const openStudentLogin = () => {
    Promise.resolve(navigate("inicio")).then(() => window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const accessCard = document.querySelector(".student-profile-card");
        accessCard?.scrollIntoView({ behavior: preferredScrollBehavior(), block: "center" });
        const field = document.querySelector("#student-email, #student-otp, #student-first-name");
        field?.focus({ preventScroll: true });
      });
    }));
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
    if (!supabase || !authUser || !can(authRole, "profile:update:own", authPermissions) || !participant?.is_active) {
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
      <IntroSplash />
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
        {page === "votaciones" && (
          <Suspense fallback={<div className="pps-route-loading" role="status" aria-live="polite">Cargando votaciones…</div>}>
            <VotingPage onStudentLogin={openStudentLogin} authUser={authUser} authRole={authRole} authReady={authReady} participant={participant} selectedCategory={selectedCategory} onNavigate={navigate}/>
          </Suspense>
        )}
        {page === "resultados" && (
          <Suspense fallback={<div className="pps-route-loading" role="status" aria-live="polite">Cargando resultados…</div>}>
            <ResultsPage onNavigate={navigate} selectedCategory={selectedCategory}/>
          </Suspense>
        )}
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
            authPermissions={authPermissions}
            authReady={authReady}
          />
        )}
      </main>
      {page === "inicio" && <HomeFooter onNavigate={navigate} />}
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

  const openAccess = () => {
    if (authUser && participant?.is_active && !isStaff) { onNavigate("votaciones", "prenda"); return; }
    const card = document.querySelector("#acceso");
    card?.scrollIntoView({ behavior: preferredScrollBehavior(), block: "start" });
    window.setTimeout(() => {
      document.querySelector("#student-email, #student-otp, #student-first-name")?.focus({ preventScroll: true });
    }, 350);
  };
  const heroCta = authUser && participant?.is_active && !isStaff ? "Ir a votar" : "Entrar y votar";

  // Parallax del hero: solo puntero fino y sin reduced-motion; escribe variables CSS, sin re-render.
  const [heroPointer] = useState(() => hasFinePointer() && !prefersReducedMotion());
  const heroPointerHandlers = useHeroPointer();
  const openCategory = (event, categoryId) => {
    // Elemento compartido: la ilustración de la tarjeta viaja hasta el hero de Votaciones.
    const art = event.currentTarget.querySelector(".pps-category-art");
    if (art && canViewTransition()) art.style.viewTransitionName = "cat-art";
    onNavigate("votaciones", categoryId);
  };
  const feedbackClass = (text) => (text.startsWith("No se") ? "auth-feedback auth-feedback-error" : "auth-feedback");
  const feedbackRole = (text) => (text.startsWith("No se") ? "alert" : "status");

  return (
    <>
    <section id="inicio" className="hero on-dark" {...(heroPointer ? heroPointerHandlers : {})}>
      <HeroAmbient />
      <SiteHeader active="inicio" onNavigate={onNavigate} />
      <div className="hero-body wrap">
        <HeroCollage />
        <div className="hero-copy">
          <h1>
            <span className="word-mask" style={{ "--i": 0 }}><span>La</span></span>{" "}
            <span className="word-mask" style={{ "--i": 1 }}><span>promoción</span></span>{" "}
            <span className="word-mask accent" style={{ "--i": 2 }}><span>decide.</span></span>
          </h1>
          <p className="kicker">Escuela Secundaria Pedro Pablo Sánchez · La Chorrera</p>
          <p className="hero-lead">Prendas, nombres e ideas de la Promoción 2027. Entra, vota una vez por propuesta y mira los resultados cuando se publiquen.</p>
          <div className="hero-actions">
            <button className="button" type="button" onClick={openAccess}>{heroCta} <Icon name="arrow" size={18} /></button>
            <button className="button button-ghost" type="button" onClick={() => onNavigate("resultados")}>Ver resultados</button>
          </div>
        </div>
      </div>
      <HeroRibbon />
    </section>

    <section id="acceso" className="access-section" aria-labelledby="acceso-title">
      <Reveal className="wrap access-grid">
        <div className="access-intro">
          <h2 id="acceso-title">Tres pasos y ya estás votando.</h2>
          <ol className="steps">
            <li><strong>Entra.</strong> Con Google, o con un código de seis dígitos que te llega al correo.</li>
            <li><strong>Regístrate una sola vez.</strong> Tus cuatro nombres y apellidos y tu grupo.</li>
            <li><strong>Vota.</strong> Un voto por propuesta. El comentario es opcional y lo ve solo el equipo de la promoción.</li>
          </ol>
          <p className="access-note">Tu voto se cuenta en los resultados cuando el equipo lo aprueba.</p>
        </div>

        <div className="auth-card student-profile-card">
          {!authUser ? (
            <>
              {studentStep === 1 ? (
                <>
                  <h3>Accede para participar</h3>
                  <p className="auth-step">Paso 1 de 2 · Entrar</p>
                  <p className="auth-lead">Como estudiante, entra con Google o recibe un código en tu correo.</p>
                  <button className="button button-navy button-full" type="button" onClick={onGoogleLogin} disabled={!configured}>
                    <GoogleMark /> Acceder con Google
                  </button>
                  <p className="form-divider"><span>o con tu correo</span></p>
                  <form className="access-form" onSubmit={handleAccessSubmit}>
                    <label htmlFor="student-email" className="form-label">Correo electrónico</label>
                    <input id="student-email" name="email" type="email" value={studentEmail} onChange={(event) => setStudentEmail(event.target.value)} placeholder="tu.correo@ejemplo.com" autoComplete="email" spellCheck={false} aria-describedby={feedback ? "student-auth-feedback" : undefined} required />
                    <button className="button button-full" type="submit" disabled={busy || !configured}>{busy ? "Enviando…" : "Enviar código de acceso"} <Icon name="arrow" size={18} /></button>
                    <p className="form-hint" role="status" aria-live="polite">Usa tu correo escolar; te enviaremos un código de seis dígitos.</p>
                    {feedback && <p id="student-auth-feedback" className={feedbackClass(feedback)} role={feedbackRole(feedback)} aria-live={feedback.startsWith("No se") ? "assertive" : "polite"} aria-atomic="true">{feedback}</p>}
                  </form>
                </>
              ) : (
                <>
                  <h3>Revisa tu bandeja de entrada</h3>
                  <p className="auth-step">Paso 2 de 2 · Verificar</p>
                  <p className="auth-lead">Enviamos un código de seis dígitos a <strong>{studentEmail}</strong>.</p>
                  <form className="access-form" onSubmit={handleAccessSubmit}>
                    <label htmlFor="student-otp" className="form-label">Código de verificación</label>
                    <input id="student-otp" name="one-time-code" type="text" inputMode="numeric" autoComplete="one-time-code" spellCheck={false} maxLength={6} pattern="[0-9]{6}" value={studentToken} onChange={(event) => setStudentToken(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" aria-describedby={feedback ? "student-otp-feedback" : undefined} required />
                    <button className="button button-full" type="submit" disabled={busy || studentToken.length !== 6}>{busy ? "Verificando…" : "Verificar código"} <Icon name="arrow" size={18} /></button>
                    {feedback && <p id="student-otp-feedback" className={feedbackClass(feedback)} role={feedbackRole(feedback)} aria-live={feedback.startsWith("No se") ? "assertive" : "polite"} aria-atomic="true">{feedback}</p>}
                  </form>
                  <button className="text-button" type="button" onClick={() => { setStudentStep(1); setStudentToken(""); setFeedback(""); }}>Cambiar correo</button>
                </>
              )}
            </>
          ) : !authReady ? (
            <>
              <h3>Comprobando tu identificación</h3>
              <p className="auth-step">Cuenta verificada</p>
              <p className="auth-lead" role="status" aria-live="polite">Estamos consultando tus permisos y tu registro escolar.</p>
            </>
          ) : isStaff ? (
            <>
              <h3>Sesión verificada</h3>
              <p className="auth-step">Acceso administrativo</p>
              <p className="auth-lead">{authUser.email} · {authRole}</p>
              <button className="button button-navy button-full" type="button" onClick={() => onNavigate("admin")}>Ir a administración <Icon name="arrow" size={18} /></button>
              <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
            </>
          ) : participant?.is_active ? (
            <>
              <h3>Hola, {participant.first_name}. Ya puedes participar.</h3>
              <p className="auth-step">Identidad escolar registrada</p>
              <p className="auth-lead">{participantFullName} · Grupo {participant.group_name}</p>
              <button className="button button-full" type="button" onClick={() => onNavigate("votaciones", "prenda")}>Ver votaciones <Icon name="arrow" size={18} /></button>
              {!profileEditing ? (
                <div className="student-profile-actions" role="group" aria-label="Acciones del perfil">
                  <button className="text-button" type="button" onClick={beginProfileEdit}>Editar mi perfil</button>
                  <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
                </div>
              ) : (
                <>
                <form className="access-form student-profile-editor" onSubmit={handleProfileSubmit}>
                  <div className="student-profile-editor-heading">
                    <strong>Mi perfil</strong>
                    <small>Puedes corregir tus nombres, apellidos y grupo. Tu cuenta y tus votos no se modifican.</small>
                  </div>
                  <div className="student-fields-grid">
                    <div className="student-field">
                      <label htmlFor="profile-first-name" className="form-label">Primer nombre</label>
                      <input id="profile-first-name" name="first_name" type="text" autoComplete="given-name" maxLength={70} required value={profileDraft.first_name} onChange={(event) => setProfileDraft({ ...profileDraft, first_name: event.target.value })}/>
                    </div>
                    <div className="student-field">
                      <label htmlFor="profile-second-name" className="form-label">Segundo nombre</label>
                      <input id="profile-second-name" name="second_name" type="text" autoComplete="additional-name" maxLength={70} value={profileDraft.second_name} onChange={(event) => setProfileDraft({ ...profileDraft, second_name: event.target.value })}/>
                    </div>
                    <div className="student-field">
                      <label htmlFor="profile-last-name" className="form-label">Primer apellido</label>
                      <input id="profile-last-name" name="last_name" type="text" autoComplete="family-name" maxLength={70} required value={profileDraft.last_name} onChange={(event) => setProfileDraft({ ...profileDraft, last_name: event.target.value })}/>
                    </div>
                    <div className="student-field">
                      <label htmlFor="profile-second-last-name" className="form-label">Segundo apellido</label>
                      <input id="profile-second-last-name" name="second_last_name" type="text" autoComplete="off" maxLength={70} value={profileDraft.second_last_name} onChange={(event) => setProfileDraft({ ...profileDraft, second_last_name: event.target.value })}/>
                    </div>
                    <div className="student-field student-group-field">
                      <label htmlFor="profile-group" className="form-label">Grupo</label>
                      <select id="profile-group" name="group_name" autoComplete="off" required value={profileDraft.group_name} onChange={(event) => setProfileDraft({ ...profileDraft, group_name: event.target.value })}>
                        <option value="">Selecciona tu grupo</option>
                        {STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="student-profile-editor-actions">
                    <button className="text-button" type="button" disabled={profileSaving} onClick={() => setProfileEditing(false)}>Cancelar</button>
                    <button className="button" type="submit" disabled={profileSaving}>{profileSaving ? "Guardando…" : "Guardar perfil"} <Icon name="arrow" size={18}/></button>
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
              <h3>Contacta con la administración</h3>
              <p className="auth-step">Cuenta inactiva</p>
              <p className="auth-lead">Tu registro escolar está inactivo. El equipo de la promoción debe ayudarte a resolverlo.</p>
              <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
            </>
          ) : (
            <>
              <h3>Completa tus datos de estudiante</h3>
              <p className="auth-step">Registro escolar · paso 2</p>
              <p className="auth-lead">Tu correo ya está verificado. Escribe tus cuatro nombres y apellidos y elige tu grupo para habilitar tu cuenta de inmediato.</p>
              <form className="access-form" onSubmit={handleRegistrationSubmit}>
                <div className="student-fields-grid">
                  <div className="student-field">
                    <label htmlFor="student-first-name" className="form-label">Primer nombre</label>
                    <input ref={firstProfileField} id="student-first-name" name="first_name" type="text" value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="given-name" maxLength={70} required />
                  </div>
                  <div className="student-field">
                    <label htmlFor="student-second-name" className="form-label">Segundo nombre</label>
                    <input id="student-second-name" name="second_name" type="text" autoComplete="additional-name" value={secondName} onChange={(event) => setSecondName(event.target.value)} maxLength={70} required />
                  </div>
                  <div className="student-field">
                    <label htmlFor="student-first-surname" className="form-label">Primer apellido</label>
                    <input id="student-first-surname" name="last_name" type="text" value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="family-name" maxLength={70} required />
                  </div>
                  <div className="student-field">
                    <label htmlFor="student-second-surname" className="form-label">Segundo apellido</label>
                    <input id="student-second-surname" name="second_last_name" type="text" autoComplete="off" value={secondLastName} onChange={(event) => setSecondLastName(event.target.value)} maxLength={70} required />
                  </div>
                  <div className="student-field student-group-field">
                    <label htmlFor="student-group" className="form-label">Grupo</label>
                    <select id="student-group" name="group_name" autoComplete="off" value={studentGroup} onChange={(event) => setStudentGroup(event.target.value)} required>
                      <option value="">Selecciona tu grupo</option>
                      {STUDENT_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                    </select>
                  </div>
                </div>
                <button className="button button-full" type="submit" disabled={busy}>{busy ? "Registrando…" : "Completar registro y continuar"} <Icon name="arrow" size={18} /></button>
                {feedback && <p id="student-registration-feedback" className={feedbackClass(feedback)} role={feedbackRole(feedback)} aria-live={feedback.startsWith("No se") ? "assertive" : "polite"} aria-atomic="true">{feedback}</p>}
              </form>
              <button className="text-button" type="button" onClick={onSignOut}>Cerrar sesión</button>
            </>
          )}

          {!configured && !authUser && <p className="form-hint"><Icon name="lock" size={14} /> La autenticación espera la configuración de las variables de Supabase.</p>}
        </div>
      </Reveal>
    </section>

    <section className="categories-section" aria-labelledby="categorias-title">
      <div className="wrap">
        <Reveal className="section-head">
          <h2 id="categorias-title">Tres categorías, una decisión compartida.</h2>
        </Reveal>
        <ul className="category-grid">
          {[
            { id: "prenda", n: "01", name: "Prendas", text: "Diseños y piezas para vestir a la promoción." },
            { id: "nombre", n: "02", name: "Nombres", text: "Cómo vamos a llamar lo que nos representa." },
            { id: "libre", n: "03", name: "Ideas libres", text: "Propuestas distintas que también merecen voto." },
          ].map((item, index) => (
            <Reveal as="li" key={item.id} delay={index * 90} className="category-item">
              <button className={`category-card category-card-${item.id} art-hover`} type="button" onClick={(event) => openCategory(event, item.id)}>
                <span className="category-card-art" aria-hidden="true"><CategoryArtwork category={item.id}/></span>
                <span className="category-card-copy">
                  <small>{item.n}</small>
                  <strong>{item.name}</strong>
                  <span>{item.text}</span>
                </span>
                <span className="category-card-arrow" aria-hidden="true"><Icon name="arrow" size={20} /></span>
              </button>
            </Reveal>
          ))}
        </ul>
        <p className="category-results-link">¿Una votación ya cerró? <button className="text-button" type="button" onClick={() => onNavigate("resultados")}>Ver resultados publicados</button></p>
      </div>
    </section>

    <section className="legacy-section on-dark" aria-labelledby="legado-title">
      <div className="legacy-band" aria-hidden="true">
        {Array.from({ length: 2027 - 1946 + 1 }, (_, i) => <span key={i}>{1946 + i}</span>)}
      </div>
      <div className="wrap legacy-grid">
        <p className="legacy-year" aria-hidden="true">
          <AnimatedNumber value={2027} from={1946} duration={1800} />
          <span className="legacy-year-caption">De 1946 a 2027</span>
        </p>
        <Reveal>
          <h2 id="legado-title">Desde 1946, una promoción tras otra.</h2>
          <p>Con el lema <em>Por una patria grande</em>, la Promoción 2027 decide aquí lo que dejará como huella en el colegio Pedro Pablo Sánchez, en La Chorrera.</p>
        </Reveal>
      </div>
    </section>
    </>
  );
}

function HomeFooter({ onNavigate }) {
  return (
    <footer className="site-footer on-dark">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <Brand />
          <p>Escuela Secundaria Pedro Pablo Sánchez<br />La Chorrera, Panamá · Promoción 2027</p>
        </div>
        <nav aria-label="Enlaces de la plataforma">
          <button type="button" onClick={() => onNavigate("inicio")}>Inicio</button>
          <button type="button" onClick={() => onNavigate("votaciones")}>Votaciones</button>
          <button type="button" onClick={() => onNavigate("resultados")}>Resultados</button>
          <button type="button" onClick={() => onNavigate("admin")}>Equipo de la promoción</button>
        </nav>
      </div>
    </footer>
  );
}

function AdminPage({
  onNavigate, onGoogleLogin, onSendOtp, onVerifyOtp, onSignOut, onClearAuthError,
  authError, configured, authUser, authRole, authPermissions = [], authReady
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

  if (!authReady) {
    return (
      <section className="inner-page section-wrap admin-page admin-gateway admin-auth-pending" aria-busy="true">
        <div className="admin-page-topline">
          <button className="admin-return" type="button" onClick={() => onNavigate("inicio")}><Icon name="arrow" size={15}/> Volver al inicio</button>
          <span className="admin-reference">P.P.S. <i/> PROMOCIÓN 2027</span>
        </div>
        <div className="admin-gateway-content admin-auth-pending-content">
          <div className="admin-gateway-heading">
            <span className="admin-overline"><i/> ÁREA PRIVADA</span>
            <h1>Acceso <em>administrativo.</em></h1>
            <p>Identifícate con el método vinculado a tu cuenta. Los permisos se verifican después de iniciar sesión.</p>
          </div>
          <div className="admin-access admin-login-card admin-gateway-card admin-auth-pending-card">
            <div className="admin-lock"><Icon name="clock" size={25}/></div>
            <div className="admin-login-copy">
              <span className="admin-access-kicker">IDENTIDAD Y ACCESO</span>
              <h2>Continúa con tu<br/><em>cuenta autorizada.</em></h2>
              <p>Accede directamente con Google o solicita un código de verificación por correo.</p>
              <div className="admin-auth-pending-controls" aria-hidden="true">
                <span className="admin-auth-pending-provider"/>
                <span className="admin-auth-pending-divider"/>
                <span className="admin-auth-pending-label"/>
                <span className="admin-auth-pending-input"/>
                <span className="admin-auth-pending-submit"/>
              </div>
            </div>
            <div className="admin-login-foot"><Icon name="shield" size={14}/><span>Iniciar sesión no concede permisos por sí solo. La autorización se comprueba contra Supabase.</span></div>
          </div>
        </div>
      </section>
    );
  }

  if (authorized) {
    return (
      <Suspense fallback={<div className="admin-dashboard-loading" role="status" aria-live="polite">Cargando el panel administrativo…</div>}>
        <AdminDashboard authUser={authUser} authRole={authRole} authPermissions={authPermissions} onSignOut={onSignOut} onNavigate={onNavigate}/>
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
                <div className="form-divider"><span>o con tu correo</span></div>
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
                  <button className="button button-full" type="submit" disabled={!configured || busy || (otpSent && token.length !== 6)}>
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
