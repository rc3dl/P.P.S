import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { buildPublishedResults } from "../lib/voting-utils.js";
import {
  EmptyState, PROPOSAL_CATEGORIES, PublicPageNav,
  CategoryArtwork, CategoryEmpty, CategoryJumpNav,
} from "./public-shared.jsx";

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
export default ResultsPage;
