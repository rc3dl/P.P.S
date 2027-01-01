/* AGENDA. La visita elige servicio, día y hora reales y sale con el mensaje de reserva escrito. No confirma nada: lo confirma el negocio.
SÍ: peluquería, consulta, clases, taller con cita. NO: si se atiende por orden de llegada.
CAMBIA: SERVICIOS, HORARIO (0 es domingo; vacío = cerrado), ZONA horaria y los colores de .agenda. Sin precio real deja ''. */
import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

const WHATSAPP = '[NÚMERO]', ZONA = 'America/Lima', PASO = 30, DIAS = 12;
const SERVICIOS = [{ nombre: '[SERVICIO 1]', minutos: 30, precio: '' }, { nombre: '[SERVICIO 2]', minutos: 60, precio: '' }, { nombre: '[SERVICIO 3]', minutos: 90, precio: '' }];
const HORARIO = { 1: ['09:00', '18:00'], 2: ['09:00', '18:00'], 3: ['09:00', '18:00'], 4: ['09:00', '18:00'], 5: ['09:00', '18:00'], 6: ['09:00', '13:00'] };

const min = t => t.split(':').reduce((h, m) => h * 60 + +m, 0), hora = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const ahora = () => { // fecha y minuto en la ciudad del negocio, no en la de la visita
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { dia: new Date(Date.UTC(p.year, p.month - 1, p.day)), minuto: p.hour * 60 + +p.minute };
};
const decir = (dia, opciones) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', ...opciones }).format(dia);

function Opciones({ nombre, clase, lista, valor, cambiar }) { // un grupo de radios de verdad: funciona con flechas
  return <fieldset className={clase}><legend>{nombre}</legend><div>{lista.map(o => <label key={o.id} data-no={o.no || undefined}>
    <input type="radio" name={clase} checked={valor === o.id} disabled={!!o.no} onChange={() => cambiar(o.id)} />
    {valor === o.id && <motion.i layoutId={clase} />}<span>{o.ver}</span></label>)}</div></fieldset>;
}

export default function Agenda() {
  const [hoy] = useState(ahora), [s, setS] = useState(0), [d, setD] = useState(null), [h, setH] = useState(null), sentido = useRef(1);
  const huecos = (dia, k) => { const abre = HORARIO[dia.getUTCDay()], r = []; if (!abre) return r;
    for (let m = min(abre[0]); m + SERVICIOS[s].minutos <= min(abre[1]); m += PASO) if (k || m > hoy.minuto + 30) r.push(m); return r; };
  const dias = useMemo(() => Array.from({ length: DIAS }, (_, k) => { const dia = new Date(+hoy.dia + k * 864e5); return { k, dia, libres: huecos(dia, k) }; }), [s]);
  const dia = dias[d], vale = dia && dia.libres.includes(h), servicio = SERVICIOS[s];
  const cuando = vale && `${decir(dia.dia, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${hora(h)}`;
  const mensaje = vale && `Hola, quiero reservar ${servicio.nombre} el ${cuando}. ¿Está libre?`;
  return <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 520, damping: 40 }}>
    <style>{CSS}</style>
    <div className="agenda">
      <Opciones nombre="Qué necesitas" clase="ag-servicio" valor={s} cambiar={setS} lista={SERVICIOS.map((x, id) => ({ id, ver: <><b>{x.nombre}</b><small>{x.minutos} min{x.precio && ' · ' + x.precio}</small></> }))} />
      <Opciones nombre="Qué día" clase="ag-dia" valor={d} cambiar={k => { sentido.current = k > d ? 1 : -1; setD(k); }} lista={dias.map(x => ({ id: x.k, no: !x.libres.length, ver: <><small>{x.k ? decir(x.dia, { weekday: 'short' }) : 'hoy'}</small><b>{x.dia.getUTCDate()}</b></> }))} />
      <div className="ag-zona"><AnimatePresence mode="popLayout" initial={false}>
        {dia && <motion.div key={d + '-' + s} initial={{ opacity: 0, x: 24 * sentido.current }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: .1 } }}>
          <Opciones nombre="A qué hora" clase="ag-hora" valor={h} cambiar={setH} lista={dia.libres.map(m => ({ id: m, ver: hora(m) }))} /></motion.div>}
      </AnimatePresence></div>
      <div className="ag-nota" aria-live="polite">{vale
        ? <motion.div key={mensaje} initial={{ opacity: 0, rotate: -1.5, y: 10 }} animate={{ opacity: 1, rotate: 0, y: 0 }}><small>Tu cita</small><strong>{cuando}</strong><p>{servicio.nombre}, {servicio.minutos} minutos. Terminas a las {hora(h + servicio.minutos)}.</p>
          <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`}>Pedir esta hora</a></motion.div>
        : <p>{dia ? 'Elige la hora.' : 'Elige el día. Los cerrados aparecen tachados.'}</p>}</div>
    </div>
  </MotionConfig>;
}

const CSS = `
.agenda{--papel:#fffdf7;--tinta:#22302a;--acento:#1f6b4a;--suave:color-mix(in oklab,var(--tinta) 16%,transparent);display:grid;gap:28px 48px;color:var(--tinta);font-size:1.0625rem;line-height:1.4}
@media(min-width:860px){.agenda{grid-template-columns:1.5fr 1fr}.agenda>*{grid-column:1}.agenda .ag-nota{grid-column:2;grid-row:1/4}}
.agenda fieldset{border:0;margin:0;padding:0;min-width:0}.agenda legend{padding:0;margin-bottom:12px;font-weight:600}
.agenda label{position:relative;display:flex;flex-direction:column;justify-content:center;min-height:48px;cursor:pointer;transition:transform .12s}
.agenda input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:inherit}
.agenda span{position:relative;display:flex;flex-direction:column;pointer-events:none}.agenda i{position:absolute;inset:0;background:var(--tinta);border-radius:3px}
.agenda label:active{transform:scale(.97)}.agenda label:has(:checked){color:var(--papel)}.agenda label:has(:focus-visible){outline:3px solid var(--acento);outline-offset:3px}
.agenda small{font-size:.9375rem}
.ag-servicio label{padding:12px 16px;border-bottom:1.5px solid var(--suave)}.ag-servicio label:hover{border-color:var(--tinta)}.ag-servicio span{flex-direction:row;justify-content:space-between;gap:16px;align-items:baseline}
.ag-dia>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px}.ag-dia label{min-height:68px;text-align:center;box-shadow:inset 0 0 0 1.5px var(--suave);border-radius:3px}
.ag-dia b{font-size:1.5rem;line-height:1.1;font-variant-numeric:tabular-nums}.ag-dia label:hover,.ag-hora label:hover{box-shadow:inset 0 0 0 1.5px var(--tinta)}
.agenda [data-no]{cursor:default;box-shadow:none!important;background:linear-gradient(to top right,transparent 48.5%,var(--suave) 49% 51%,transparent 51.5%)}.agenda [data-no] span{opacity:.62}
.ag-hora>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:6px}.ag-hora label{align-items:center;box-shadow:inset 0 0 0 1.5px var(--suave);border-radius:3px;font-variant-numeric:tabular-nums}
.ag-zona{min-height:120px}.ag-nota{min-height:230px}.ag-nota>div{background:var(--papel);padding:28px 24px;box-shadow:0 1px 0 #fff inset,0 1px 2px #0002,0 14px 30px -14px #0005;border-radius:2px;border-top:6px solid var(--acento)}
.ag-nota strong{display:block;font-size:1.75rem;line-height:1.12;letter-spacing:-.015em;text-wrap:balance}.ag-nota strong::first-letter{text-transform:uppercase}
.agenda a{display:flex;align-items:center;justify-content:center;min-height:52px;background:var(--acento);color:#fff;font-weight:600;text-decoration:none;border-radius:3px;box-shadow:inset 0 -3px 0 #0003;transition:background .15s,transform .12s}
.agenda a:hover{background:color-mix(in oklab,var(--acento) 86%,#fff)}.agenda a:active{transform:translateY(2px)}.agenda a:focus-visible{outline:3px solid var(--tinta);outline-offset:3px}`;
