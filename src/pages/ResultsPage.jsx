import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { supabase } from "../lib/supabase.js";
import { buildPublishedResults } from "../lib/voting-utils.js";
import {
  EmptyState, PROPOSAL_CATEGORIES, PublicPageNav,
  CategoryEmpty, ProposalImage,
} from "./public-shared.jsx";
import { CategoryJumpNav } from "./public-motion.jsx";
import { MotionProvider } from "../motion/MotionProvider.jsx";
import { AnimatedNumber } from "../motion/AnimatedNumber.jsx";
import { useInViewOnce } from "../motion/hooks.js";
import { dur, ease } from "../motion/tokens.js";

/* Tarjeta de resultado: barra, número y porcentaje comparten un único disparador y la misma curva (D4). */
function ResultCard({ proposal, category, index, categoryTotal, isLeader }) {
  const ref = useRef(null);
  // Umbral bajo: la cifra y la barra arrancan en cuanto la tarjeta asoma, para no dejar ver
  // «0 votos · 0 %» junto al denominador real mientras la tarjeta entra en pantalla.
  const inView = useInViewOnce(ref, { amount: 0.12, margin: "0px 0px -6% 0px" });
  const percentage = categoryTotal ? Math.round((proposal.totalVotes / categoryTotal) * 100) : 0;
  return (
    <article ref={ref}
      className={`public-proposal-card public-proposal-${category.id}${inView ? " is-in" : ""}${isLeader ? " is-leader" : ""}`}
      style={{ "--i": index }}>
      {category.id === "prenda" && <ProposalImage imageUrl={proposal.image_url} title={proposal.title} seed={proposal.id}/>}
      <div className="public-proposal-content">
        <div className="public-proposal-topline">
          <span className="public-proposal-label">Propuesta {String(index + 1).padStart(2, "0")}</span>
          {isLeader && inView
            ? <span className="public-status is-leader"><i/> Mayor recuento</span>
            : <span className="public-status is-published"><i/> Publicado</span>}
        </div>
        <h2>{proposal.title}</h2>
        {proposal.description && <p className="public-proposal-description">{proposal.description}</p>}
        <div className="public-result-total"><strong><AnimatedNumber value={proposal.totalVotes} play={inView} /></strong><span>{proposal.totalVotes === 1 ? "voto recibido" : "votos recibidos"}</span></div>
        <div className="public-result-option">
          <div className="public-result-label"><strong>Porcentaje de los votos de esta categoría</strong><span><AnimatedNumber value={percentage} play={inView} />%</span></div>
          <div className="public-result-track" role="progressbar" aria-label={`Porcentaje de los votos de esta categoría para ${proposal.title}: ${proposal.totalVotes} de ${categoryTotal} votos`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percentage}><span style={{ "--p": percentage / 100 }} /></div>
        </div>
        <p className="public-result-denominator">{proposal.totalVotes.toLocaleString("es-PA")} de {categoryTotal.toLocaleString("es-PA")} votos publicados en esta categoría.</p>
      </div>
    </article>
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
  const publishedTotal = results.reduce((sum, proposal) => sum + proposal.totalVotes, 0);
  const markLeaders = categoryResults.length > 1 && highestCount > 0;

  return (
    <MotionProvider>
      <PublicPageNav active="resultados" onNavigate={onNavigate}/>
      <section className="public-list-page public-results-page wrap">
      <header className={`pps-public-page-hero pps-results-hero pps-category-context-${activeCategory}`} data-testid="results-hero">
        <div className="section-heading pps-public-page-hero-copy pps-results-hero-copy">
          <h1>Resultados<br /><em className="word-mask" key={currentCategory.id}><span>{currentCategory.label.toLowerCase()}.</span></em></h1>
          <p>Solo se muestran los resultados oficiales que la administración ha publicado.</p>
          <p className="pps-public-rules">Cada propuesta se compara con las de su misma categoría y solo cuentan los votos aprobados.</p>
        </div>
        <div className="pps-results-hero-number">
          <span className="pps-results-hero-number-kicker">Votos publicados</span>
          <strong>{loading || loadError ? "—" : <AnimatedNumber value={publishedTotal} duration={1400} />}</strong>
          <span className="pps-results-hero-number-year">en las tres categorías</span>
        </div>
      </header>

      {!loading && !loadError && (
        <CategoryJumpNav items={categoryCounts} active={activeCategory} onSelect={(categoryId) => onNavigate("resultados", categoryId, { keepScroll: true })} purpose="resultados"/>
      )}

      {loading ? (
        <div className="content-panel public-loading" role="status">Cargando resultados publicados…</div>
      ) : loadError ? (
        <div className="content-panel">
          <EmptyState icon="chart" title="No se pudo cargar la información" text={loadError}/>
          <div className="public-retry-action"><button className="public-action-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>Reintentar consulta</button></div>
        </div>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
        <m.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: dur.enter, ease: ease.out } }}
          exit={{ opacity: 0, transition: { duration: dur.exit, ease: ease.out } }}
          id={`results-category-${currentCategory.id}`}
          data-category={currentCategory.id}
          className={`public-category-section public-category-${currentCategory.id} public-results-category pps-results-active-category`}
          key={currentCategory.id}
          data-testid="results-active-category"
          aria-labelledby="pps-results-category-title"
        >
          <div className="public-category-heading" aria-live="polite" aria-atomic="true">
            <h2 id="pps-results-category-title">Resultados publicados<span className="sr-only"> de {currentCategory.label}</span></h2>
            <strong><AnimatedNumber value={categoryTotal} /> <small>{categoryTotal === 1 ? "voto" : "votos"}</small></strong>
          </div>
          {categoryResults.length ? <>
            {categoryResults.length > 1 && highestCount > 0 && (
              <p className="public-category-insight">
                {leaders.length > 1
                  ? `Empate en el mayor recuento publicado: ${leaders.map((proposal) => proposal.title).join(" · ")}.`
                  : `Mayor recuento entre las propuestas publicadas: ${leaders[0].title}.`}
              </p>
            )}
            <div className="public-proposal-grid" data-count={Math.min(categoryResults.length, 3)}>
              {categoryResults.map((proposal, index) => (
                <ResultCard key={proposal.id} proposal={proposal} category={currentCategory} index={index}
                  categoryTotal={categoryTotal} isLeader={markLeaders && proposal.totalVotes === highestCount} />
              ))}
            </div>
          </> : <CategoryEmpty category={currentCategory} isResults/>}
        </m.section>
        </AnimatePresence>
      )}
      </section>
    </MotionProvider>
  );
}
export default ResultsPage;
