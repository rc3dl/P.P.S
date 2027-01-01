/* GUÍA QUE RESPONDE. La visita señala en el dibujo dónde está el problema, dice desde cuándo y recibe qué hacer y un mensaje listo.
SÍ: veterinaria (pata), dental (muela), taller (pieza), celulares, costura, plomería. NO: si solo hay un servicio.
CAMBIA: ZONAS, TIEMPOS, respuesta(), el dibujo de Dibujo() y los colores de .guia. Los consejos los da el propietario: si no los tienes, deja los corchetes. */
import { useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

const WHATSAPP = '[NÚMERO]';
const ZONAS = [ // x, y: punto exacto del dibujo, en unidades del viewBox
  { id: 'cadena', nombre: 'la cadena', x: 236, y: 214, nota: 'salta, suena o se sale' },
  { id: 'frenos', nombre: 'los frenos', x: 352, y: 112, nota: 'chillan o no agarran' },
  { id: 'rueda', nombre: 'la rueda de atrás', x: 110, y: 200, nota: 'baila, roza o pierde aire' },
];
const TIEMPOS = ['Desde hoy', 'Hace unos días', 'Hace semanas'];
const respuesta = (zona, tiempo) => ({
  titulo: tiempo === 2 ? 'Tráela antes de volver a usarla.' : 'Puede esperar a que pases.',
  detalle: `[QUÉ SUELE SER CUANDO FALLA ${zona.nombre.toUpperCase()}, CUÁNTO TARDA Y PRECIO DESDE]`,
});

const Dibujo = ({ zona }) => ( // las partes llevan data-zona: la elegida se enciende
  <g fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
    {[['rueda', 110], ['', 380]].map(([id, x]) => <g key={x} className={id && id === zona ? 'viva' : ''}>
      <circle cx={x} cy="200" r="76" strokeWidth="10" />
      <circle cx={x} cy="200" r="66" strokeWidth="1.5" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} strokeWidth="1.2" d={`M${x} 200L${x + 66 * Math.cos(i * .5236)} ${200 + 66 * Math.sin(i * .5236)}`} />)}
    </g>)}
    <path d="M110 200L188 106L332 98L226 204ZM188 106L226 204M110 200H226M170 84L188 106M150 82H194" />
    <path className={zona === 'frenos' ? 'viva' : ''} d="M380 200L326 74M326 74Q352 60 368 76M352 124L366 116" />
    <g className={zona === 'cadena' ? 'viva' : ''}><circle cx="226" cy="204" r="20" strokeWidth="5" /><path strokeWidth="3" strokeDasharray="3 5" d="M110 191L226 184M110 209L226 224" /><path d="M226 204L246 236M238 238H258" strokeWidth="5" /></g>
  </g>
);

export default function Guia() {
  const [zona, setZona] = useState(null), [tiempo, setTiempo] = useState(null);
  const elegida = ZONAS.find(z => z.id === zona), lista = elegida && tiempo !== null, r = lista && respuesta(elegida, tiempo);
  const mensaje = lista && `Hola, tengo un problema con ${elegida.nombre}. Empezó ${TIEMPOS[tiempo].toLowerCase()}. ¿Cuándo puedo llevarla?`;
  return <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
    <style>{CSS}</style>
    <div className="guia">
      <div className="guia-dibujo">
        <svg viewBox="0 0 490 300" aria-hidden="true"><Dibujo zona={zona} /></svg>
        {ZONAS.map(z => <motion.button key={z.id} type="button" aria-pressed={zona === z.id} aria-label={`${z.nombre}: ${z.nota}`}
          style={{ left: z.x / 4.9 + '%', top: z.y / 3 + '%' }} whileHover={{ scale: 1.12 }} whileTap={{ scale: .9 }} onClick={() => setZona(z.id)}>
          {zona === z.id && <motion.i layoutId="punto" />}</motion.button>)}
      </div>
      <div className="guia-lado">
        <p className="guia-paso">{elegida ? <>Señalaste <b>{elegida.nombre}</b>: {elegida.nota}.</> : 'Toca en el dibujo la parte que falla.'}</p>
        <fieldset disabled={!elegida}><legend>¿Desde cuándo?</legend>
          {TIEMPOS.map((t, i) => <button key={t} type="button" aria-pressed={tiempo === i} onClick={() => setTiempo(i)}>
            {tiempo === i && <motion.i layoutId="tiempo" />}<span>{t}</span></button>)}
        </fieldset>
        <div aria-live="polite" className="guia-respuesta"><AnimatePresence mode="wait" initial={false}>
          {lista && <motion.div key={zona + tiempo} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: .12 } }}>
            <h3>{r.titulo}</h3><p>{r.detalle}</p>
            <blockquote>{mensaje}</blockquote>
            <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`}>Enviar este mensaje</a>
          </motion.div>}
        </AnimatePresence></div>
      </div>
    </div>
  </MotionConfig>;
}

const CSS = `
.guia{--papel:#f3eee2;--tinta:#1f2a2e;--acento:#c8401f;--suave:color-mix(in oklab,var(--tinta) 14%,transparent);display:grid;gap:clamp(24px,4vw,56px);color:var(--tinta);font-size:1.0625rem;line-height:1.5}
@media(min-width:820px){.guia{grid-template-columns:1.25fr 1fr;align-items:center}}
.guia-dibujo{position:relative;background:radial-gradient(90% 70% at 50% 88%,var(--suave),transparent 70%),var(--papel);border-radius:4px;padding:0}
.guia svg{display:block;width:100%;height:auto}.guia svg g,.guia svg path{transition:color .25s,stroke .25s}.guia .viva{stroke:var(--acento)}
.guia button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
.guia-dibujo button{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;padding:0;border:0;border-radius:50%;background:none}
.guia-dibujo button::before{content:"";position:absolute;inset:14px;border-radius:50%;background:var(--papel);border:3px solid var(--acento);box-shadow:0 2px 6px var(--suave)}
.guia-dibujo i{position:absolute;inset:4px;border-radius:50%;border:3px solid var(--acento);background:color-mix(in oklab,var(--acento) 22%,transparent)}
.guia-paso{margin:0 0 20px;font-size:1.25rem;line-height:1.35;text-wrap:balance}
.guia fieldset{border:0;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px;transition:opacity .25s}.guia fieldset:disabled{opacity:.45}.guia fieldset:disabled button{cursor:default}
.guia legend{padding:0;margin-bottom:10px;font-weight:600}
.guia fieldset button{position:relative;min-height:46px;padding:0 18px;border:1.5px solid var(--suave);border-radius:3px;background:none;transition:border-color .15s,transform .12s}
.guia fieldset button:enabled:hover{border-color:var(--tinta)}.guia fieldset button:enabled:active{transform:translateY(1px)}
.guia fieldset i{position:absolute;inset:-1.5px;border-radius:3px;background:var(--tinta)}.guia fieldset span{position:relative}.guia fieldset [aria-pressed=true]{color:var(--papel)}
.guia-respuesta{min-height:270px;padding-top:28px}.guia h3{margin:0 0 6px;font-size:1.75rem;line-height:1.1;letter-spacing:-.015em;text-wrap:balance}
.guia p{max-width:46ch}.guia blockquote{margin:16px 0;padding:14px 16px;background:var(--papel);border-radius:3px 16px 16px 16px;color:var(--tinta)}
.guia a{display:inline-flex;align-items:center;min-height:50px;padding:0 22px;background:var(--acento);color:#fff;font-weight:600;text-decoration:none;border-radius:3px;box-shadow:inset 0 -3px 0 #0003;transition:background .15s,transform .12s}
.guia a:hover{background:color-mix(in oklab,var(--acento) 86%,#fff)}.guia a:active{transform:translateY(2px)}
.guia :focus-visible{outline:3px solid var(--tinta);outline-offset:3px}`;
