import { useId, useRef, useState } from "react";
import { AnimatedNumber } from "../motion/AnimatedNumber.jsx";
import { useInViewOnce } from "../motion/hooks.js";
import { CategoryArtwork, Icon, Reveal, SiteHeader } from "./public-shared.jsx";

/*
 * Portada (registro brand). Ocho secciones, cada una responde a una pregunta:
 * 1 ¿Qué es? (apertura) · 2 ¿Qué se decide? · 3 ¿Cómo se vota? (práctica) · 4 ¿Cómo entro? (acceso, en App.jsx)
 * 5 ¿Cuándo cuenta mi voto? · 6 ¿Dónde veo el resultado? · 7 Dudas · 8 ¿Por qué importa? (legado + acción).
 * Todo con CSS y JS ligero: Motion no entra en la carga inicial.
 */

export const HOME_CATEGORIES = [
  { id: "prenda", name: "Prendas", text: "Diseños y piezas para vestir a la promoción." },
  { id: "nombre", name: "Nombres", text: "Cómo vamos a llamar lo que nos representa." },
  { id: "libre", name: "Ideas libres", text: "Propuestas distintas que también merecen voto." },
];

/* Papeleta pequeña con marca: el objeto que la frase del titular pone en la pausa. */
function BallotGlyph() {
  return (
    <span className="ballot-glyph" aria-hidden="true">
      <svg viewBox="0 0 120 88" focusable="false">
        <rect className="ballot-glyph-paper" x="6" y="6" width="108" height="76" rx="8" />
        <rect className="ballot-glyph-box" x="20" y="24" width="22" height="22" rx="4" />
        <path className="ballot-glyph-check" d="M24 35.5 30 41.5 44 22" />
        <rect className="ballot-glyph-line" x="52" y="28" width="48" height="7" rx="3.5" />
        <rect className="ballot-glyph-line is-soft" x="20" y="58" width="80" height="7" rx="3.5" />
      </svg>
    </span>
  );
}

/* 1 · Apertura: frase con la papeleta en la pausa, contexto, ejemplo y una acción. */
export function HomeOpening({ onNavigate, onPrimary, primaryLabel }) {
  return (
    <section id="inicio" className="home-opening on-dark" aria-labelledby="inicio-title">
      <SiteHeader active="inicio" onNavigate={onNavigate} />
      <div className="wrap opening-grid">
        <h1 id="inicio-title" className="opening-title">
          <span className="word-mask" style={{ "--i": 0 }}><span>La</span></span>{" "}
          <span className="word-mask" style={{ "--i": 1 }}><span>promoción</span></span>{" "}
          <BallotGlyph />{" "}
          <span className="word-mask opening-accent" style={{ "--i": 2 }}><span>decide.</span></span>
        </h1>
        <p className="opening-context">
          Vota las prendas, el nombre y las ideas de la Promoción 2027 de la Escuela Secundaria Pedro Pablo Sánchez, en La Chorrera.
        </p>
        <figure className="opening-sample">
          <div className="sample-ballot" aria-hidden="true">
            <span className="sample-ballot-head"><span>Prendas</span><span>Papeleta</span></span>
            <strong className="sample-ballot-title">Suéter de la promoción</strong>
            <span className="sample-option is-picked"><i /> Marino con franja amarilla</span>
            <span className="sample-option"><i /> Amarillo con letras marinas</span>
            <span className="sample-ballot-stamp">Enviado</span>
          </div>
          <figcaption>Papeleta de ejemplo. Una por propuesta.</figcaption>
        </figure>
        <div className="opening-action">
          <button className="ts-button" type="button" onClick={onPrimary}><span>{primaryLabel}</span></button>
          <button className="opening-secondary" type="button" onClick={() => onNavigate("resultados")}>Ver resultados</button>
        </div>
      </div>
    </section>
  );
}

/* 2 · Qué se decide: índice editorial de las tres categorías. */
export function HomeDecisions({ onOpenCategory, onNavigate }) {
  return (
    <section className="home-decide" aria-labelledby="decide-title">
      <div className="wrap">
        <Reveal className="home-head">
          <h2 id="decide-title">Tres decisiones, una sola promoción.</h2>
          <p>Cada categoría tiene sus propias propuestas. Entra en la que quieras y vota las que estén abiertas.</p>
        </Reveal>
        <ul className="decide-list">
          {HOME_CATEGORIES.map((item, index) => (
            <Reveal as="li" key={item.id} delay={index * 80}>
              <button className={`decide-row decide-row-${item.id} art-hover`} type="button" onClick={(event) => onOpenCategory(event, item.id)}>
                <span className="decide-name">{item.name}</span>
                <span className="decide-text">{item.text}</span>
                <span className="decide-art"><CategoryArtwork category={item.id} /></span>
                <span className="decide-go">Ver propuestas <Icon name="arrow" size={18} /></span>
              </button>
            </Reveal>
          ))}
        </ul>
        <p className="decide-results">¿Una votación ya cerró? <button className="text-button" type="button" onClick={() => onNavigate("resultados")}>Ver resultados publicados</button></p>
      </div>
    </section>
  );
}

/* 3 · Papeleta de práctica: el mismo gesto que el voto real, sin guardar nada. */
const PRACTICE_OPTIONS = ["Marino con franja amarilla", "Amarillo con letras marinas", "Blanco con detalles en oro"];

export function HomePractice() {
  const [choice, setChoice] = useState("");
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  const firstOption = useRef(null);
  const againButton = useRef(null);
  const ids = useId();

  const submit = (event) => {
    event.preventDefault();
    if (!choice) return;
    setSent(true);
    requestAnimationFrame(() => againButton.current?.focus({ preventScroll: true }));
  };
  const reset = () => {
    setSent(false);
    setChoice("");
    setComment("");
    requestAnimationFrame(() => firstOption.current?.focus({ preventScroll: true }));
  };

  return (
    <section id="practica" className="home-practice" aria-labelledby="practica-title">
      <div className="wrap practice-grid">
        <Reveal className="practice-copy">
          <h2 id="practica-title">Prueba antes de votar.</h2>
          <p>Elige una opción, escribe un comentario si quieres y envíala. Es de práctica: no se guarda y no cuenta.</p>
          <p className="practice-note">El voto real funciona igual, una vez por cada propuesta abierta.</p>
        </Reveal>

        <div className={`practice-ballot ${sent ? "is-sent" : ""}`}>
          <div className="practice-ballot-head">
            <span>Prendas</span>
            <span>Papeleta de práctica</span>
          </div>
          {!sent ? (
            <form className="practice-form" onSubmit={submit}>
              <fieldset>
                <legend>Suéter de la promoción</legend>
                {PRACTICE_OPTIONS.map((option, index) => (
                  <label key={option} className={`practice-option ${choice === option ? "is-picked" : ""}`}>
                    <input ref={index === 0 ? firstOption : undefined} type="radio" name={`${ids}-option`} value={option}
                      checked={choice === option} onChange={() => setChoice(option)} />
                    <span className="practice-box" aria-hidden="true">
                      <svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5 10 17.5 19 7" /></svg>
                    </span>
                    <span>{option}</span>
                  </label>
                ))}
              </fieldset>
              <label className="form-label" htmlFor={`${ids}-comment`}>Comentario <span className="practice-optional">opcional, solo lo lee el equipo</span></label>
              <textarea id={`${ids}-comment`} rows={2} maxLength={280} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Por qué te gusta, qué cambiarías…" />
              <button className="button button-navy button-full" type="submit" disabled={!choice}>
                {choice ? "Enviar voto de práctica" : "Elige una opción para enviar"}
              </button>
            </form>
          ) : (
            <div className="practice-result" role="status" aria-live="polite">
              <span className="practice-stamp" aria-hidden="true">Pendiente</span>
              <strong>Enviado. Ahora espera revisión.</strong>
              <p>Elegiste <b>{choice}</b>{comment.trim() ? ", con un comentario para el equipo" : ""}. Con un voto real verías este estado hasta que el equipo lo apruebe.</p>
              <button ref={againButton} className="text-button" type="button" onClick={reset}>Probar otra vez</button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* 5 · Después de votar: el recorrido de una papeleta hasta el recuento. */
const VOTE_STATES = [
  { id: "sent", name: "Enviado", text: "Tu papeleta llega al equipo de la promoción." },
  { id: "pending", name: "Pendiente de revisión", text: "El equipo la revisa antes del recuento." },
  { id: "approved", name: "Aprobado", text: "Ya suma en los resultados." },
];

export function HomeAfterVote() {
  return (
    <section className="home-after on-dark" aria-labelledby="despues-title">
      <div className="wrap">
        <Reveal className="home-head">
          <h2 id="despues-title">Tu voto cuenta cuando se aprueba.</h2>
          <p>Cada papeleta pasa por revisión. Solo las aprobadas se suman; si una se rechaza, no cuenta y lo verás en tu papeleta.</p>
        </Reveal>
        <ol className="after-track">
          {VOTE_STATES.map((state, index) => (
            <Reveal as="li" key={state.id} delay={index * 120} className={`after-step after-step-${state.id}`}>
              <span className="after-dot" aria-hidden="true" />
              <strong>{state.name}</strong>
              <span>{state.text}</span>
            </Reveal>
          ))}
        </ol>
        <p className="after-private">Tu comentario es opcional y privado: lo lee el equipo, no se publica.</p>
      </div>
    </section>
  );
}

/* 6 · Resultados: vista previa con datos de ejemplo y enlace a los publicados. */
const SAMPLE_RESULTS = [
  { name: "Marino con franja amarilla", value: 48 },
  { name: "Amarillo con letras marinas", value: 34 },
  { name: "Blanco con detalles en oro", value: 18 },
];

export function HomeResultsPreview({ onNavigate }) {
  const chart = useRef(null);
  const inView = useInViewOnce(chart, { amount: 0.4 });
  return (
    <section className="home-results" aria-labelledby="resultados-home-title">
      <div className="wrap results-grid">
        <Reveal className="results-copy">
          <h2 id="resultados-home-title">Resultados a la vista.</h2>
          <p>El equipo decide cuándo publicar cada votación. Entonces cualquiera puede ver el recuento de papeletas aprobadas.</p>
          <button className="ts-button ts-button-navy" type="button" onClick={() => onNavigate("resultados")}><span>Ver resultados publicados</span></button>
        </Reveal>
        <figure ref={chart} className={`results-sample ${inView ? "is-in" : ""}`}>
          <figcaption>Ejemplo con datos ficticios</figcaption>
          <p className="results-sample-title">Suéter de la promoción</p>
          <ul>
            {SAMPLE_RESULTS.map((row, index) => (
              <li key={row.name} style={{ "--p": row.value / 100, "--bar-delay": `${index * 90}ms` }} className={index === 0 ? "is-leader" : ""}>
                <span className="results-row-name">{row.name}</span>
                <span className="results-row-value pps-num">{row.value}&nbsp;%</span>
                <span className="results-row-bar" aria-hidden="true"><i /></span>
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}

/* 7 · Dudas frecuentes: respuestas cortas a partir de las reglas de la plataforma. */
const FAQ = [
  ["¿Necesito una cuenta de Google?", "No. También puedes entrar con un código de seis dígitos que te llega al correo."],
  ["¿Cuántas veces puedo votar?", "Una vez por cada propuesta abierta. Puedes votar en todas las propuestas abiertas de las tres categorías."],
  ["¿Quién lee mi comentario?", "Solo el equipo de la promoción. Es opcional y no se publica."],
  ["¿Por qué mi voto dice «pendiente»?", "Todos los votos pasan por revisión. Cuando el equipo aprueba el tuyo, cuenta en los resultados."],
  ["Me equivoqué en mi nombre o en mi grupo.", "Entra y usa «Editar mi perfil». Puedes corregir tus nombres, apellidos y grupo; tu cuenta y tus votos no cambian."],
  ["Mi cuenta aparece inactiva.", "Tu registro escolar está inactivo y el equipo de la promoción tiene que ayudarte a resolverlo."],
];

export function HomeFaq() {
  return (
    <section className="home-faq" aria-labelledby="dudas-title">
      <div className="wrap faq-grid">
        <Reveal className="home-head faq-head">
          <h2 id="dudas-title">Dudas frecuentes.</h2>
        </Reveal>
        <div className="faq-list">
          {FAQ.map(([question, answer]) => (
            <details key={question} className="faq-item">
              <summary><span>{question}</span><i aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* 8 · Legado y cierre: 1946 → 2027 y la acción principal otra vez. */
export function HomeLegacy({ onPrimary, primaryLabel }) {
  return (
    <section className="home-legacy on-dark" aria-labelledby="legado-title">
      <div className="wrap legacy-grid">
        <p className="legacy-year" aria-hidden="true"><AnimatedNumber value={2027} from={1946} duration={1800} /></p>
        <Reveal className="legacy-copy">
          <h2 id="legado-title">Desde 1946, una promoción tras otra.</h2>
          <p>Con el lema «Por una patria grande», la Promoción 2027 decide aquí lo que dejará como huella en el colegio Pedro Pablo Sánchez.</p>
          <button className="ts-button" type="button" onClick={onPrimary}><span>{primaryLabel}</span></button>
        </Reveal>
      </div>
    </section>
  );
}
