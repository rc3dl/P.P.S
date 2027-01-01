import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

const ANIMALES = [
  { id: 'perro', nombre: 'Perro', cambios: ['Apoya menos una pata', 'Camina más despacio o rígido', 'Evita subir o saltar', 'Otro cambio'] },
  { id: 'gato', nombre: 'Gato', cambios: ['Apoya menos una pata', 'Evita saltar o subir', 'Se mueve menos de lo habitual', 'Otro cambio'] },
  { id: 'cuy', nombre: 'Cuy', cambios: ['Evita apoyar una pata', 'Se desplaza menos', 'Se mueve de forma distinta', 'Otro cambio'] },
];
const PATAS = ['Delantera derecha', 'Delantera izquierda', 'Trasera derecha', 'Trasera izquierda', 'No lo distingo'];
const TIEMPOS = ['Desde hoy', 'Hace 2–3 días', 'Hace más de una semana', 'No lo sé'];
const VIDEOS = [{ id: 'si', nombre: 'Sí, puedo grabarlo' }, { id: 'no', nombre: 'No por ahora' }];

function Opcion({ activa, children, onClick, id }) {
  return <motion.button className="mirada-opcion" type="button" aria-pressed={activa}
    whileHover={{ y: -1 }} whileTap={{ y: 1, scale: .985 }} onClick={onClick}>
    {activa && <motion.i layoutId={id} />}
    <span>{children}</span>
  </motion.button>;
}

export default function Mirada() {
  const [animal, setAnimal] = useState(null);
  const [cambio, setCambio] = useState(null);
  const [pata, setPata] = useState(null);
  const [tiempo, setTiempo] = useState(null);
  const [video, setVideo] = useState(null);
  const [estadoCopia, setEstadoCopia] = useState('');
  const [mostrarManual, setMostrarManual] = useState(false);
  const texto = useRef(null);

  const datos = ANIMALES.find(x => x.id === animal);
  const necesitaPata = /pata/i.test(cambio || '');
  const completa = !!(datos && cambio && tiempo && video && (!necesitaPata || pata));
  const resumen = completa
    ? [datos.nombre, cambio, necesitaPata ? pata : null, tiempo.toLowerCase()].filter(Boolean).join(' · ')
    : '';
  const mensaje = useMemo(() => {
    if (!completa) return '';
    return [
      'Hola, quisiera consultar por mi ' + datos.nombre.toLowerCase() + '.',
      'He notado este cambio: ' + cambio.toLowerCase() + '.',
      necesitaPata ? 'Pata: ' + pata.toLowerCase() + '.' : '',
      'Lo noto: ' + tiempo.toLowerCase() + '.',
      video === 'si' ? 'Puedo enviar un video corto caminando de lado.' : 'Por ahora no tengo un video.',
    ].filter(Boolean).join(' ');
  }, [completa, datos, cambio, necesitaPata, pata, tiempo, video]);

  function cambiarAnimal(id) {
    setAnimal(id); setCambio(null); setPata(null); setTiempo(null); setVideo(null);
    setEstadoCopia(''); setMostrarManual(false);
  }
  function cambiarCambio(valor) {
    setCambio(valor); setPata(null); setEstadoCopia(''); setMostrarManual(false);
  }
  async function copiarMensaje() {
    if (!mensaje) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Portapapeles no disponible');
      await navigator.clipboard.writeText(mensaje);
      setMostrarManual(false);
      setEstadoCopia('Mensaje copiado. Pégalo en tu conversación de WhatsApp.');
    } catch {
      setMostrarManual(true);
      setEstadoCopia('Selecciona el texto y cópialo para pegarlo en WhatsApp.');
      requestAnimationFrame(() => { texto.current?.focus(); texto.current?.select(); });
    }
  }
  function reiniciar() {
    setAnimal(null); setCambio(null); setPata(null); setTiempo(null); setVideo(null);
    setEstadoCopia(''); setMostrarManual(false);
  }

  return <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
    <style>{CSS}</style>
    <div className="mirada">
      <div className="mirada-formulario">
        <div className="mirada-codigo"><span>Ficha de observación</span><span>Ñawi · 01</span></div>
        <p className="mirada-intro">No hace falta saber qué tiene. Cuéntanos qué viste.</p>

        <section className="mirada-paso" aria-labelledby="mirada-animal">
          <h3 id="mirada-animal"><span>01</span> ¿A quién vamos a mirar?</h3>
          <div className="mirada-opciones mirada-animales" role="group" aria-label="Especie">
            {ANIMALES.map(x => <Opcion key={x.id} id="mirada-animal-activo" activa={animal === x.id} onClick={() => cambiarAnimal(x.id)}>{x.nombre}</Opcion>)}
          </div>
        </section>

        <AnimatePresence initial={false} mode="wait">
          {datos && <motion.div key={animal} className="mirada-datos"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: .12 } }}>
            <section className="mirada-paso" aria-labelledby="mirada-cambio">
              <h3 id="mirada-cambio"><span>02</span> ¿Qué cambió?</h3>
              <div className="mirada-opciones" role="group" aria-label="Cambio observado">
                {datos.cambios.map(x => <Opcion key={x} id="mirada-cambio-activo" activa={cambio === x} onClick={() => cambiarCambio(x)}>{x}</Opcion>)}
              </div>
            </section>

            {necesitaPata && <motion.section className="mirada-paso" aria-labelledby="mirada-pata"
              initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <h3 id="mirada-pata"><span>↳</span> ¿Cuál parece apoyar menos?</h3>
              <div className="mirada-opciones mirada-patas" role="group" aria-label="Pata que parece apoyar menos">
                {PATAS.map(x => <Opcion key={x} id="mirada-pata-activa" activa={pata === x} onClick={() => { setPata(x); setEstadoCopia(''); setMostrarManual(false); }}>{x}</Opcion>)}
              </div>
            </motion.section>}

            <section className="mirada-paso" aria-labelledby="mirada-tiempo">
              <h3 id="mirada-tiempo"><span>03</span> ¿Desde cuándo lo notas?</h3>
              <div className="mirada-opciones mirada-tiempos" role="group" aria-label="Tiempo desde que notaste el cambio">
                {TIEMPOS.map(x => <Opcion key={x} id="mirada-tiempo-activo" activa={tiempo === x} onClick={() => { setTiempo(x); setEstadoCopia(''); setMostrarManual(false); }}>{x}</Opcion>)}
              </div>
            </section>

            <section className="mirada-paso" aria-labelledby="mirada-video">
              <h3 id="mirada-video"><span>04</span> ¿Puedes grabarlo de lado?</h3>
              <p className="mirada-ayuda">Unos segundos, con el cuerpo completo dentro del encuadre.</p>
              <div className="mirada-opciones mirada-video" role="group" aria-label="Disponibilidad de video">
                {VIDEOS.map(x => <Opcion key={x.id} id="mirada-video-activo" activa={video === x.id} onClick={() => { setVideo(x.id); setEstadoCopia(''); setMostrarManual(false); }}>{x.nombre}</Opcion>)}
              </div>
            </section>
          </motion.div>}
        </AnimatePresence>
        <p className="mirada-pie-form">Lo que marcas describe lo que observaste; no es un diagnóstico.</p>
      </div>

      <aside className="mirada-nota" aria-label="Resumen y recomendaciones">
        <div className="mirada-nota-cab"><span>Nota para la consulta</span><span>La Soledad · Huaraz</span></div>
        <div className="mirada-respuesta" aria-live="polite" aria-atomic="true">
          <AnimatePresence mode="wait" initial={false}>
            {completa ? <motion.div key={resumen} className="mirada-lista"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: .12 } }}>
              <p className="mirada-etiqueta">Lo que nos contarás</p>
              <h3>{datos.nombre}: {cambio.toLowerCase()}.</h3>
              {necesitaPata && <p className="mirada-resumen-pata">{pata}.</p>}
              <p className="mirada-resumen-tiempo">{tiempo}.</p>
              <p className="mirada-instruccion">{video === 'si'
                ? 'Graba de lado mientras camina por sí solo unos segundos sobre un suelo plano. Mantén el cuerpo entero a la vista; no lo persigas ni lo hagas repetir el paso. Si se incomoda, detén la grabación.'
                : 'No hace falta forzarlo para conseguir un video. Cuéntanos lo que viste y dinos que por ahora no puedes grabarlo.'}</p>
              <div className="mirada-mensaje">
                <span>Mensaje preparado</span>
                <p>{mensaje}</p>
              </div>
              <button className="mirada-copiar" type="button" onClick={copiarMensaje}>Copiar mensaje para WhatsApp <span aria-hidden="true">↗</span></button>
              <p className={mostrarManual ? "mirada-estado mirada-estado-fallback" : "mirada-estado"} role="status">{estadoCopia}</p>
              {mostrarManual && <textarea ref={texto} className="mirada-manual" readOnly value={mensaje} aria-label="Mensaje para copiar manualmente" />}
            </motion.div> : <motion.div key="mirada-vacia" className="mirada-vacia"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span className="mirada-numero">— —</span>
              <h3>Tu observación empieza aquí.</h3>
              <p>Elige el animal y lo que cambió. Iremos preparando una nota clara, paso a paso.</p>
              <p className="mirada-pendiente">Aún faltan datos para preparar el mensaje.</p>
              <button className="mirada-copiar" type="button" disabled>Completa la ficha para preparar el mensaje</button>
            </motion.div>}
          </AnimatePresence>
        </div>
        <div className="mirada-alerta">
          <span>Importante</span>
          <p>Si no puede ponerse de pie, tiene dolor intenso, sangra o respira con dificultad, busca atención veterinaria presencial hoy. No esperes una respuesta por mensaje.</p>
        </div>
        <div className="mirada-nota-pie">
          <span>Primero mirar. Después, tocar.</span>
          <button type="button" onClick={reiniciar}>Empezar de nuevo</button>
        </div>
      </aside>
    </div>
  </MotionConfig>;
}

const CSS = `
.mirada{--m-tinta:#29322e;--m-tierra:#785338;--m-pared:#916746;--m-adobe:#d9b98f;--m-rojo:#a54535;--m-sol:#d3a34e;--m-papel:#f6f1e6;display:grid;grid-template-columns:minmax(0,1.06fr) minmax(280px,.94fr);gap:clamp(20px,3.2vw,44px);align-items:stretch;padding:clamp(18px,3.2vw,38px);border:1px solid #bca58a;border-top:5px solid var(--m-tierra);background:var(--m-papel);color:var(--m-tinta);font-size:16px;line-height:1.45;box-shadow:0 14px 30px -26px #342416}
.mirada *{box-sizing:border-box}
.mirada button,.mirada textarea{font:inherit}
.mirada-formulario{min-width:0}
.mirada-codigo,.mirada-nota-cab{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--m-tierra);font-size:.75rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase}
.mirada-codigo{padding-bottom:13px;border-bottom:1px solid #cbbba2}
.mirada-intro{max-width:33ch;margin:18px 0 24px;font-size:clamp(1.25rem,2vw,1.7rem);line-height:1.14;font-weight:700;letter-spacing:-.025em}
.mirada-paso{padding:18px 0 20px;border-top:1px solid #cbbba2}
.mirada-paso h3{display:flex;align-items:baseline;gap:10px;margin:0 0 13px;font-size:1rem;line-height:1.25;font-weight:700}
.mirada-paso h3>span{color:var(--m-rojo);font-size:.75rem;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:.06em}
.mirada-opciones{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.mirada-animales{grid-template-columns:repeat(3,minmax(0,1fr))}
.mirada-opcion{position:relative;display:flex;align-items:center;justify-content:flex-start;min-width:0;min-height:48px;padding:10px 12px;border:1px solid #c7b69e;border-bottom:3px solid #a58c6b;background:#fdfaf2;color:var(--m-tinta);text-align:left;cursor:pointer;touch-action:manipulation;transition:border-color .16s,background .16s,transform .12s}
.mirada-opcion>span{position:relative;z-index:1}
.mirada-opcion>i{position:absolute;inset:0;background:var(--m-tierra)}
.mirada-opcion[aria-pressed="true"]{border-color:var(--m-tierra);border-bottom-color:#4e3828;color:#fffdf8}
.mirada-opcion:hover{border-color:var(--m-tierra)}
.mirada-opcion:focus-visible,.mirada-copiar:focus-visible,.mirada-nota-pie button:focus-visible{outline:3px solid var(--m-rojo);outline-offset:3px}
.mirada-ayuda{margin:-5px 0 12px;color:#655b4c;font-size:.9rem}
.mirada-patas{grid-template-columns:repeat(2,minmax(0,1fr))}
.mirada-patas .mirada-opcion:last-child{grid-column:1/-1}
.mirada-datos{overflow:hidden}
.mirada-pie-form{margin:14px 0 0;color:#6e6456;font-size:.83rem}
.mirada-nota{display:flex;flex-direction:column;min-width:0;padding:22px;background:#eee5d3;border-left:4px solid var(--m-rojo);box-shadow:inset 0 1px #fff9,0 8px 18px -18px #342416}
.mirada-nota-cab{padding-bottom:14px;border-bottom:1px solid #c9b99f}
.mirada-respuesta{display:grid;align-content:start;min-height:330px;padding:24px 0 18px}
.mirada-etiqueta,.mirada-mensaje>span{margin:0 0 8px;color:var(--m-rojo);font-size:.75rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase}
.mirada-lista h3,.mirada-vacia h3{max-width:20ch;margin:0 0 8px;font-size:clamp(1.45rem,2.4vw,2rem);line-height:1.08;letter-spacing:-.025em}
.mirada-resumen-pata{margin:7px 0 0;font-weight:700}
.mirada-resumen-tiempo{margin:4px 0 0;color:#655b4c;font-size:.9rem}
.mirada-instruccion{margin:18px 0 20px;max-width:45ch}
.mirada-mensaje{padding:14px 15px;background:#faf7ed;border-left:2px solid var(--m-sol)}
.mirada-mensaje p{margin:0;font-size:.92rem;overflow-wrap:anywhere}
.mirada-copiar{display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;min-height:52px;margin-top:14px;padding:12px 16px;border:0;border-bottom:3px solid #4e3828;background:var(--m-tierra);color:#fffdf8;font-weight:700;text-align:left;cursor:pointer;transition:background .16s,transform .12s}
.mirada-copiar:hover{background:#62442e}.mirada-copiar:active{transform:translateY(2px)}
.mirada-copiar:disabled,.mirada-copiar:disabled:hover{background:#b7ac9e;border-bottom-color:#938674;color:#f7f2e8;cursor:not-allowed;opacity:.82}
.mirada-copiar:disabled:active{transform:none}
.mirada-estado-fallback{padding:8px 10px;border-left:2px solid var(--m-rojo);background:#f0dfd8;color:#783d31}
.mirada-estado{min-height:1.3em;margin:8px 0 0;color:#52614f;font-size:.83rem}
.mirada-manual{display:block;width:100%;min-height:112px;margin-top:8px;padding:10px;border:1px solid #a58c6b;background:#fffdf8;color:var(--m-tinta);font-size:16px;line-height:1.4;resize:vertical}
.mirada-vacia{align-self:center}
.mirada-numero{display:block;margin-bottom:16px;color:var(--m-rojo);font-size:1.1rem;font-weight:800;letter-spacing:.18em}
.mirada-vacia p{max-width:34ch}
.mirada-vacia .mirada-pendiente{margin-top:24px;padding-top:12px;border-top:1px solid #c9b99f;color:#655b4c;font-size:.88rem}
.mirada-alerta{margin-top:auto;padding:13px 14px;background:#e2d1ba;border-top:2px solid var(--m-rojo)}
.mirada-alerta>span{color:#783d31;font-size:.75rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase}
.mirada-alerta p{margin:5px 0 0;font-size:.9rem}
.mirada-nota-pie{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-top:16px;margin-top:18px;border-top:1px solid #c9b99f;color:var(--m-tierra);font-size:.82rem;font-weight:700}
.mirada-nota-pie button{padding:7px 0;border:0;border-bottom:1px solid currentColor;background:transparent;color:inherit;text-decoration:none;cursor:pointer}
@media(max-width:760px){.mirada{grid-template-columns:minmax(0,1fr);gap:20px}.mirada-nota{padding:18px}.mirada-respuesta{min-height:260px}}
@media(max-width:380px){.mirada{padding:15px}.mirada-opcion{padding:10px 9px}.mirada-animales{gap:5px}.mirada-animales .mirada-opcion{justify-content:center;text-align:center}.mirada-nota-cab{font-size:.68rem}}
@media(prefers-reduced-motion:reduce){.mirada *{scroll-behavior:auto!important;transition-duration:.01ms!important;animation-duration:.01ms!important;animation-iteration-count:1!important}}
`;
