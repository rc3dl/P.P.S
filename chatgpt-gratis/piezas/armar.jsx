/* ARMA EL TUYO. Cada elección cambia el dibujo con un muelle, suma el precio y escribe el pedido.
SÍ: tortas, ramos, muebles, hamburguesas, joyas, marcos: todo lo que se hace a medida. NO: productos ya hechos; usa pedido.html.
CAMBIA: GRUPOS, el dibujo de Torta() y los colores de .armar. dato: lo que nadie sabe antes de pedir (sabor, cuánto aguanta, con qué va). precio: null si no lo sabes; el total dirá "por confirmar". */
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig, animate } from 'motion/react';

const WHATSAPP = '[NÚMERO]', MONEDA = 'S/';
const GRUPOS = [
  { id: 'pisos', titulo: 'Pisos', opciones: [{ id: 1, nombre: 'uno, para 10', dato: '[DATO DE UNO]', precio: null }, { id: 2, nombre: 'dos, para 25', dato: '[DATO DE DOS]', precio: null }, { id: 3, nombre: 'tres, para 45', dato: '[DATO DE TRES]', precio: null }] },
  { id: 'crema', titulo: 'Cobertura', opciones: [{ id: 'vainilla', nombre: 'vainilla', color: '#f3e3c1', dato: '[DATO DE VAINILLA]', precio: 0 }, { id: 'lucuma', nombre: 'lúcuma', color: '#d99a3d', dato: '[DATO DE LÚCUMA]', precio: null }, { id: 'cacao', nombre: 'cacao', color: '#6b3f2a', dato: '[DATO DE CACAO]', precio: null }] },
  { id: 'encima', titulo: 'Encima', opciones: [{ id: 'fresas', nombre: 'fresas', dato: '[DATO DE FRESAS]', precio: null }, { id: 'velas', nombre: 'velas', dato: '[DATO DE VELAS]', precio: 0 }, { id: 'nada', nombre: 'nada', dato: '[DATO DE NADA]', precio: 0 }] },
];
const muelle = { type: 'spring', stiffness: 260, damping: 19 };

function Piso({ n, color }) { // n: 0 abajo. Volumen = luz a un lado + sombra al otro + borde que gotea
  const a = 118 - n * 30, y = 300 - n * 62, gotas = Array.from({ length: 7 }, (_, i) => a * 2 / 7 * i - a);
  return <motion.g initial={{ y: -170, opacity: 0, scaleY: 1.15 }} animate={{ y: 0, opacity: 1, scaleY: 1 }} exit={{ y: -60, opacity: 0, transition: { duration: .16 } }} transition={muelle} style={{ originY: 1 }}>
    <path d={`M${200 - a} ${y - 58}V${y}A${a} 15 0 0 0 ${200 + a} ${y}V${y - 58}Z`} fill="#e8c48c" />
    <motion.path animate={{ fill: color }} initial={false} d={`M${200 - a} ${y - 58}V${y - 26}` + gotas.map((g, i) => `q${a / 7} ${[20, 8, 26, 12, 22, 6, 18][i]} ${a * 2 / 7} 0`).join('') + `V${y - 58}Z`} />
    <path d={`M${200 - a} ${y - 58}V${y}A${a} 15 0 0 0 ${200 + a} ${y}V${y - 58}Z`} fill="url(#ar-luz)" />
    <motion.ellipse animate={{ fill: color }} initial={false} cx="200" cy={y - 58} rx={a} ry="15" /><ellipse cx="190" cy={y - 60} rx={a * .8} ry="9" fill="#fff" opacity=".22" />
  </motion.g>;
}
function Torta({ pisos, crema, encima }) {
  const color = GRUPOS[1].opciones.find(o => o.id === crema).color, alto = 242 - (pisos - 1) * 62, ancho = 118 - (pisos - 1) * 30;
  return <svg viewBox="0 0 400 350" role="img" aria-label={`Torta de ${pisos} pisos con ${crema} y ${encima}`}>
    <defs><linearGradient id="ar-luz"><stop stopColor="#fff" stopOpacity=".34" /><stop offset=".38" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#3a1408" stopOpacity=".36" /></linearGradient>
      <radialGradient id="ar-fresa" cx=".35" cy=".3"><stop stopColor="#ff8a75" /><stop offset=".5" stopColor="#d5261f" /><stop offset="1" stopColor="#8a0f16" /></radialGradient></defs>
    <ellipse cx="206" cy="326" rx="160" ry="14" opacity=".16" /><ellipse cx="200" cy="312" rx="150" ry="17" fill="#fff" /><path d="M50 312a150 17 0 0 0 300 0v6a150 17 0 0 1-300 0Z" fill="#cfc7b8" />
    <AnimatePresence>{Array.from({ length: pisos }, (_, n) => <Piso key={n} n={n} color={color} />)}</AnimatePresence>
    <motion.g animate={{ y: alto }} initial={false} transition={muelle}><AnimatePresence mode="popLayout">
      {encima !== 'nada' && Array.from({ length: 5 }, (_, i) => { const x = 200 + (i - 2) * ancho * .34, y = i % 2 ? -5 : 3;
        return <motion.g key={encima + i} initial={{ y: -46, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0, transition: { duration: .1 } }} transition={{ ...muelle, delay: i * .045 }}>
          {encima === 'fresas' ? <><path d={`M${x - 11} ${y - 12}q11-9 22 0q2 15-11 23q-13-8-11-23Z`} fill="url(#ar-fresa)" /><path d={`M${x - 8} ${y - 14}l8-5 8 5-8 4Z`} fill="#3f7a35" /></>
            : <><path d={`M${x} ${y}V${y - 34}`} stroke="#fff" strokeWidth="6" /><path d={`M${x - 3} ${y - 6}l6-5M${x - 3} ${y - 18}l6-5`} stroke="#c2472f" strokeWidth="2.5" /><path d={`M${x} ${y - 52}q8 11 0 17q-8-6 0-17Z`} fill="#f5a524" /></>}
        </motion.g>; })}
    </AnimatePresence></motion.g>
  </svg>;
}
function Cifra({ valor }) { // la cifra rueda hasta la nueva
  const sitio = useRef(), antes = useRef(valor);
  useEffect(() => { const c = animate(antes.current, valor, { duration: .45, onUpdate: v => { antes.current = v; if (sitio.current) sitio.current.textContent = `${MONEDA} ${v.toFixed(2)}`; } }); return () => c.stop(); }, [valor]);
  return <b ref={sitio}>{MONEDA} {valor.toFixed(2)}</b>;
}

export default function Armar() {
  const [e, setE] = useState({ pisos: 2, crema: 'lucuma', encima: 'fresas' }), [ultima, setUltima] = useState(null);
  const elegidas = GRUPOS.map(g => g.opciones.find(o => o.id === e[g.id])), falta = elegidas.some(o => o.precio === null);
  const total = elegidas.reduce((s, o) => s + (o.precio || 0), 0), frase = `${elegidas[0].nombre.split(',')[0]} ${e.pisos > 1 ? 'pisos' : 'piso'}, cobertura de ${elegidas[1].nombre}, ${e.encima === 'nada' ? 'sin nada encima' : 'con ' + e.encima}`.replace(/^uno/, 'un');
  const mensaje = `Hola, quiero una torta de ${frase}. ¿Para cuándo podría estar?`;
  return <MotionConfig reducedMotion="user"><style>{CSS}</style><div className="armar">
    <div className="armar-mesa"><Torta {...e} /></div>
    <div className="armar-lado">
      {GRUPOS.map(g => <fieldset key={g.id}><legend>{g.titulo}</legend>{g.opciones.map(o => <label key={o.id}>
        <input type="radio" name={'armar-' + g.id} checked={e[g.id] === o.id} onChange={() => { setE({ ...e, [g.id]: o.id }); setUltima(o); }} />
        {e[g.id] === o.id && <motion.i layoutId={'armar-' + g.id} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
        <span>{o.color && <em style={{ background: o.color }} />}{o.nombre}</span></label>)}</fieldset>)}
      <div className="armar-total" aria-live="polite"><p>Torta de {frase}. {ultima?.dato}</p>{falta ? <b>Precio por confirmar</b> : <Cifra valor={total} />}</div>
      <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`}>Pedir esta torta</a>
    </div></div></MotionConfig>;
}

const CSS = `
.armar{--papel:#fbf5ea;--tinta:#3b1f1a;--acento:#a3282a;--mesa:#e9a9a0;--suave:color-mix(in oklab,var(--tinta) 18%,transparent);display:grid;gap:clamp(24px,4vw,56px);color:var(--tinta);font-size:1.0625rem;line-height:1.45}
@media(min-width:820px){.armar{grid-template-columns:1.1fr 1fr;align-items:center}}
.armar-mesa{background:linear-gradient(var(--mesa) 78%,color-mix(in oklab,var(--mesa) 82%,#000) 78%);border-radius:4px;overflow:hidden}.armar svg{display:block;width:100%;height:auto;overflow:visible}
.armar fieldset{border:0;margin:0 0 20px;padding:0;display:flex;flex-wrap:wrap;gap:0;min-width:0}.armar legend{padding:0;margin-bottom:8px;font-weight:600}
.armar label{position:relative;flex:1 1 auto;display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 14px;cursor:pointer;box-shadow:0 1.5px 0 var(--suave);transition:box-shadow .15s}
.armar label:hover{box-shadow:0 2px 0 var(--tinta)}.armar label:active span{transform:translateY(1px)}.armar input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:inherit}
.armar i{position:absolute;inset:0;background:var(--tinta);border-radius:3px}.armar span{position:relative;display:flex;align-items:center;gap:8px;pointer-events:none}.armar label:has(:checked){color:var(--papel)}
.armar em{width:18px;height:18px;border-radius:50%;box-shadow:inset -3px -3px 5px #0004,0 0 0 1.5px #fff8}.armar label:has(:focus-visible){outline:3px solid var(--acento);outline-offset:3px;z-index:1}
.armar-total{min-height:112px}.armar-total p{margin:0 0 4px}.armar-total b{font-size:1.75rem;line-height:1.15;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.armar a{display:flex;align-items:center;justify-content:center;min-height:54px;margin-top:12px;background:var(--acento);color:#fff;font-weight:600;text-decoration:none;border-radius:3px;box-shadow:inset 0 -3px 0 #0003;transition:background .15s,transform .12s}
.armar a:hover{background:color-mix(in oklab,var(--acento) 86%,#fff)}.armar a:active{transform:translateY(2px)}.armar a:focus-visible{outline:3px solid var(--tinta);outline-offset:3px}`;
