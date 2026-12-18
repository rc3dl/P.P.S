import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { supabase } from "../lib/supabase.js";
import { dur, ease, spring } from "../motion/tokens.js";
import {
  Icon, EmptyState, formatPublicDate, PROPOSAL_CATEGORIES,
  PublicPageNav, CategoryArtwork, CategoryEmpty, ProposalImage,
} from "./public-shared.jsx";
import { CategoryJumpNav, PublicVoteStamp } from "./public-motion.jsx";
import { MotionProvider } from "../motion/MotionProvider.jsx";

function VotingCategoryHeading({ category, count, loading = false }) {
  return (
    <div className="public-category-heading">
      <div className="pps-category-heading-main">
        <CategoryArtwork category={category.id}/>
        <div><span>Propuestas abiertas</span><h2>{category.label}</h2><p>{category.description}</p></div>
      </div>
      <strong>{loading ? "—" : String(count).padStart(2, "0")} <small>{loading ? " " : count === 1 ? "propuesta" : "propuestas"}</small></strong>
    </div>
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
  // Solo el voto recién enviado se celebra; los votos existentes se muestran quietos (D3).
  const [justVoted, setJustVoted] = useState(null);
  const heroArtMounted = useRef(false);
  useEffect(() => { heroArtMounted.current = true; }, []);
  useEffect(() => {
    if (!justVoted) return undefined;
    const id = window.setTimeout(() => setJustVoted(null), 2600);
    return () => window.clearTimeout(id);
  }, [justVoted]);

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
        setJustVoted(proposal.id);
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
    <MotionProvider>
      <PublicPageNav active="votaciones" onNavigate={onNavigate}/>
      <section className="public-list-page wrap">
      <header className={`pps-public-page-hero pps-voting-page-hero pps-category-context-${activeCategory}`}>
        <div className="pps-public-page-hero-copy">
          <h1>Votaciones<br /><em className="word-mask" key={activeCategory}><span>{activeCategoryInfo.label.toLowerCase()}.</span></em></h1>
          <p>{activeCategoryInfo.description} Cada propuesta recibe un voto por estudiante; puedes apoyar distintas propuestas y añadir un comentario opcional.</p>
          <div className="pps-public-meta">
            <span className="pps-public-step">{activeCategoryInfo.eyebrow}</span>
            <span className="pps-public-eyebrow">Voto individual · revisión antes del recuento</span>
          </div>
        </div>
        <div className="pps-public-page-hero-art">
          <m.span className="pps-hero-art-motion art-play" key={activeCategory}
            initial={heroArtMounted.current ? { scale: 0.6, rotate: -14, opacity: 0 } : false}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={spring.drop}>
            <CategoryArtwork category={activeCategory}/>
          </m.span>
          <span className="pps-public-hero-art-ring" />
          <strong aria-hidden="true">27</strong>
        </div>
      </header>
      <CategoryJumpNav items={categoryCounts} active={activeCategory} onSelect={jumpToCategory} loading={loading}/>
      <div className="public-category-stack" aria-busy={loading || undefined}>
        <AnimatePresence mode="wait" initial={false}>
        {PROPOSAL_CATEGORIES.filter((category) => category.id === activeCategory).map((category) => {
          const categoryProposals = proposals.filter((proposal) => proposal.category === category.id);
          return (
            <m.section id={`category-${category.id}`} data-category={category.id} className={`public-category-section public-category-${category.id}`} key={category.id} tabIndex={-1}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0, transition: { duration: dur.enter, ease: ease.out } }}
              exit={{ opacity: 0, y: -8, transition: { duration: dur.exit, ease: ease.out } }}>
              <VotingCategoryHeading category={category} count={categoryProposals.length} loading={loading || Boolean(loadError)}/>
              {loading ? (
                <div className="public-category-loading" role="status">Cargando propuestas…</div>
              ) : loadError ? (
                <div className="public-category-error">
                  <EmptyState icon="clock" title="No se pudo cargar la información" text={loadError}/>
                  <div className="public-retry-action"><button className="public-action-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>Reintentar consulta</button></div>
                </div>
              ) : categoryProposals.length ? <div className="public-proposal-grid" data-count={Math.min(categoryProposals.length, 3)}>
                  {categoryProposals.map((proposal, index) => {
                    const startsAt = proposal.starts_at ? new Date(proposal.starts_at).getTime() : null;
                    const endsAt = proposal.ends_at ? new Date(proposal.ends_at).getTime() : null;
                    const scheduled = startsAt !== null && startsAt > now;
                    const canVoteNow = !scheduled && (endsAt === null || endsAt > now);
                    const existingVote = ownVotes.find((vote) => vote.proposal_id === proposal.id);
                    const canCast = canVoteNow && proposal.options.length > 0;
                    const fresh = justVoted === proposal.id;
                    const voteKey = existingVote ? "voted" : canCast && eligible ? "form" : canVoteNow ? "access" : "scheduled";

                    return (
                      <m.article className={`public-proposal-card public-proposal-${category.id}${fresh ? " is-just-voted" : ""}`} key={proposal.id}
                        style={{ "--i": index }}
                        whileHover={{ y: -4 }}
                        transition={spring.lift}>
                        {category.id === "prenda" && (
                          <ProposalImage imageUrl={proposal.image_url} title={proposal.title} seed={proposal.id} index={index}/>
                        )}
                        <div className="public-proposal-content">
                          <div className="public-proposal-topline">
                            <span className="public-proposal-label">Propuesta {String(index + 1).padStart(2, "0")}</span>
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

                          <div className="pps-vote-area">
                          <AnimatePresence initial={false}>
                          <m.div className="pps-vote-swap" key={voteKey}
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto", transition: { height: { ...spring.lift, bounce: 0 }, opacity: { duration: 0.25, delay: 0.08 } } }}
                            exit={{ opacity: 0, height: 0, transition: { height: { duration: dur.swap, ease: ease.out }, opacity: { duration: 0.12 } } }}>
                          <div className="pps-vote-swap-inner">
                          {existingVote ? (
                            <div className={`public-vote-state pps-vote-status-${existingVote.status || "pending"}`} role="status">
                              <PublicVoteStamp status={existingVote.status || "pending"} fresh={fresh}/>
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
                          </div>
                          </m.div>
                          </AnimatePresence>
                          </div>

                          {voteFeedback?.proposalId === proposal.id && (
                            <p className={voteFeedback.error ? "public-vote-feedback is-error" : "public-vote-feedback"} role="status">
                              {voteFeedback.message}
                            </p>
                          )}
                        </div>
                      </m.article>
                    );
                  })}
                </div> : <CategoryEmpty category={category}/>}
            </m.section>
          );
        })}
        </AnimatePresence>
      </div>
      </section>
    </MotionProvider>
  );
}

export default VotingPage;
