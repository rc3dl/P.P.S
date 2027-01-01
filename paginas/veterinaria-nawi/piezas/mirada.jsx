import { useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

const ANIMALES = {
  perro: {
    id: 'perro', nombre: 'Perro', base: '#B9763F', luz: '#DDA76E', sombra: '#704326',
    cuerpo: 'M145 239 C151 190 202 160 258 163 C310 137 390 143 446 166 C501 187 535 211 541 246 C540 279 506 299 456 302 C383 312 305 300 245 296 C181 291 145 270 145 239Z',
    cuello: 'M474 220 C498 195 500 161 526 137 C548 119 568 137 577 161 L600 229 Q568 267 524 267 L485 257Z',
    cabeza: 'M536 135 C555 111 583 117 599 141 C611 159 615 179 630 194 L660 201 Q678 207 666 221 L642 232 L616 228 Q598 251 572 246 Q545 241 531 218Z',
    hocico: 'M619 190 Q646 181 667 199 Q679 208 666 220 L642 231 Q622 226 615 213Z',
    oreja: 'M558 143 Q546 108 522 118 Q509 129 523 160 Q534 176 549 173Z',
    cola: 'M157 222 Q123 213 112 181 Q103 162 91 172 Q89 193 111 218 Q128 238 157 245',
    ojo: [608, 174], nariz: [670, 207], anchoPata: 19,
    patas: [
      { id: 'trasera-fondo', nombre: 'trasera del fondo', x: 286, arriba: 267, tipo: 'trasera', cerca: false },
      { id: 'trasera-cerca', nombre: 'trasera cercana', x: 226, arriba: 266, tipo: 'trasera', cerca: true },
      { id: 'delantera-fondo', nombre: 'delantera del fondo', x: 500, arriba: 256, tipo: 'delantera', cerca: false },
      { id: 'delantera-cerca', nombre: 'delantera cercana', x: 550, arriba: 253, tipo: 'delantera', cerca: true },
    ],
  },
  gato: {
    id: 'gato', nombre: 'Gato', base: '#77716A', luz: '#B5AEA4', sombra: '#45413D',
    cuerpo: 'M150 244 C158 196 209 171 265 177 C318 151 393 164 451 183 C499 199 535 219 544 246 C540 277 507 295 455 296 C380 305 300 294 240 293 C180 289 147 272 150 244Z',
    cuello: 'M482 221 C501 195 509 162 533 142 C552 127 568 140 579 163 L597 231 Q565 267 525 263 L488 255Z',
    cabeza: 'M534 145 L541 103 L566 129 Q588 118 601 132 L619 107 L625 154 Q635 178 641 190 L664 201 Q676 208 665 220 L639 229 Q617 247 592 236 Q558 239 539 216Z',
    hocico: 'M628 188 Q650 184 667 201 Q676 211 661 219 L640 228 Q625 220 620 207Z',
    oreja: 'M541 139 L540 101 L565 129 L577 143Z',
    cola: 'M157 225 Q129 203 118 167 Q111 139 127 119 Q143 108 148 127 Q130 143 143 168 Q151 190 177 196',
    ojo: [614, 171], nariz: [669, 208], anchoPata: 14,
    patas: [
      { id: 'trasera-fondo', nombre: 'trasera del fondo', x: 288, arriba: 267, tipo: 'trasera', cerca: false },
      { id: 'trasera-cerca', nombre: 'trasera cercana', x: 230, arriba: 265, tipo: 'trasera', cerca: true },
      { id: 'delantera-fondo', nombre: 'delantera del fondo', x: 501, arriba: 258, tipo: 'delantera', cerca: false },
      { id: 'delantera-cerca', nombre: 'delantera cercana', x: 550, arriba: 253, tipo: 'delantera', cerca: true },
    ],
  },
  cuy: {
    id: 'cuy', nombre: 'Cuy', base: '#B76532', luz: '#E0A05C', sombra: '#763D22',
    cuerpo: 'M183 281 C187 232 226 199 286 195 C338 174 406 187 452 211 C492 232 514 261 510 290 C501 328 459 340 402 338 L272 337 C221 335 183 315 183 281Z',
    cuello: 'M455 271 Q474 241 493 222 Q515 208 538 222 L552 284 Q523 311 490 312 L455 301Z',
    cabeza: 'M506 226 Q527 205 550 212 Q570 216 582 239 Q596 256 611 268 Q618 277 606 285 L580 291 Q560 309 535 297 Q512 286 506 265Z',
    hocico: 'M584 262 Q606 260 616 274 Q619 282 607 288 L585 292 Q572 282 574 273Z',
    oreja: 'M528 224 Q515 205 501 220 Q494 239 515 246 Q530 243 535 233Z',
    cola: 'M190 270 Q169 260 159 246 Q152 238 146 246 Q150 268 181 284',
    ojo: [570, 252], nariz: [614, 279], anchoPata: 12,
    patas: [
      { id: 'trasera-fondo', nombre: 'trasera del fondo', x: 296, arriba: 315, tipo: 'trasera', cerca: false },
      { id: 'trasera-cerca', nombre: 'trasera cercana', x: 250, arriba: 314, tipo: 'trasera', cerca: true },
      { id: 'delantera-fondo', nombre: 'delantera del fondo', x: 472, arriba: 310, tipo: 'delantera', cerca: false },
      { id: 'delantera-cerca', nombre: 'delantera cercana', x: 516, arriba: 308, tipo: 'delantera', cerca: true },
    ],
  },
};
const LISTA = Object.values(ANIMALES);
const MUELLE = { type: 'spring', stiffness: 420, damping: 34 };

function trazarPata(animal, pata) {
  const suelo = 382, largo = suelo - pata.arriba, medio = pata.arriba + largo * .56;
  const x = pata.x, w = animal.anchoPata;
  const rodilla = pata.tipo === 'trasera' ? x + w * .5 : x + w * .12;
  const tobillo = pata.tipo === 'trasera' ? x - w * .28 : x + w * .12;
  const pie = pata.tipo === 'trasera' ? x + w * .5 : x + w * .62;
  const d = [
    'M' + (x - w * .68) + ' ' + pata.arriba,
    'C' + (x - w * 1.45) + ' ' + (pata.arriba + largo * .22) + ' ' + (rodilla - w * .75) + ' ' + (medio - 8) + ' ' + rodilla + ' ' + medio,
    'C' + (tobillo + w * .85) + ' ' + (medio + largo * .21) + ' ' + (tobillo - w * .42) + ' ' + (suelo - 18) + ' ' + tobillo + ' ' + (suelo - 8),
    'L' + (pie + w * .65) + ' ' + (suelo - 5),
    'Q' + (pie + w * 1.5) + ' ' + (suelo + 7) + ' ' + (pie + w * .7) + ' ' + (suelo + 12),
    'L' + (x - w * .72) + ' ' + (suelo + 12),
    'Q' + (x - w * 1.32) + ' ' + (suelo + 8) + ' ' + (x - w * .95) + ' ' + (suelo - 4),
    'L' + (tobillo - w * .85) + ' ' + (suelo - 19),
    'C' + (rodilla - w * 1.25) + ' ' + (medio - 7) + ' ' + (x - w * .95) + ' ' + (pata.arriba + largo * .2) + ' ' + (x - w * .68) + ' ' + pata.arriba + 'Z',
  ].join(' ');
  const hit = 'M' + x + ' ' + (pata.arriba + 4) + ' Q' + rodilla + ' ' + medio + ' ' + tobillo + ' ' + (suelo - 9) + ' L' + (pie + w) + ' ' + (suelo + 5);
  return { d, hit, jointX: x, jointY: pata.arriba + 9, pieX: pie + 8, pieY: suelo + 1, suelo };
}

function Pata({ animal, pata, elegida, elegir }) {
  const forma = trazarPata(animal, pata);
  const nombre = pata.nombre.charAt(0).toUpperCase() + pata.nombre.slice(1);
  const color = elegida ? '#A54535' : (pata.cerca ? animal.base : animal.sombra);
  return <motion.g role="button" tabIndex={0} aria-label={nombre + '. Toca para señalarla.'}
    aria-pressed={elegida} onClick={() => elegir(pata.id)}
    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); elegir(pata.id); } }}
    whileHover={{ scale: 1.025 }} whileTap={{ scale: .97 }}
    animate={{ y: elegida ? -13 : 0, rotate: elegida ? (pata.tipo === 'delantera' ? -8 : 7) : 0 }}
    transition={MUELLE}
    style={{ transformBox: 'view-box', transformOrigin: forma.jointX + 'px ' + forma.jointY + 'px', cursor: 'pointer' }}
    className="mirada-pata">
    <motion.path d={forma.d} fill={color} stroke={elegida ? '#6F3027' : animal.sombra} strokeWidth="2"
      animate={{ fill: color }} transition={MUELLE} />
    <path d={forma.hit} fill="none" stroke="#FFFFFF" strokeOpacity=".015" strokeWidth="42" strokeLinecap="round" />
    <motion.circle cx={forma.pieX} cy={forma.pieY} r="13" fill={elegida ? '#A54535' : 'none'}
      stroke={elegida ? '#FFF7E9' : '#FFF7E9'} strokeWidth={elegida ? 3 : 1.5}
      animate={{ scale: elegida ? 1 : .65, opacity: elegida ? 1 : .2 }} transition={MUELLE} />
  </motion.g>;
}

function Animal({ animal, seleccion, elegir }) {
  const fondo = animal.id === 'cuy' ? '#F3D9B8' : '#F6E7CF';
  return <svg className="mirada-dibujo" viewBox="0 0 720 500" preserveAspectRatio="xMidYMid slice"
    role="group" aria-label={'Ilustración de un ' + animal.nombre.toLowerCase() + ' de perfil. Toca una de sus patas.'}>
    <defs>
      <linearGradient id="mirada-pared" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#EBD9BC"/><stop offset="1" stopColor="#D5B68D"/></linearGradient>
      <linearGradient id="mirada-pelo" x1="0" y1="0" x2="0" y2="1"><stop stopColor={animal.luz}/><stop offset=".58" stopColor={animal.base}/><stop offset="1" stopColor={animal.sombra}/></linearGradient>
      <linearGradient id="mirada-tierra" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#BA8B5F"/><stop offset="1" stopColor="#916746"/></linearGradient>
      <radialGradient id="mirada-sol"><stop stopColor="#F4D998"/><stop offset="1" stopColor="#D3A34E"/></radialGradient>
      <filter id="mirada-grano"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="2" seed="8"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .09"/></feComponentTransfer><feBlend in="SourceGraphic" mode="multiply"/></filter>
    </defs>
    <rect width="720" height="500" fill="url(#mirada-pared)"/>
    <circle cx="635" cy="83" r="35" fill="url(#mirada-sol)"/>
    <path d="M0 188L95 132L164 169L259 92L343 169L423 119L520 184L607 111L720 184V320H0Z" fill="#87918A"/>
    <path d="M215 146L259 92L343 169L297 154L269 166L244 150Z M568 151L607 111L670 172L628 158L604 169L583 156Z" fill="#F5F0E5"/>
    <path d="M0 185H720V393H0Z" fill="#EADCC4"/>
    <path d="M0 247Q170 235 332 246T720 239M0 282Q177 273 342 282T720 275" fill="none" stroke="#C6AE8D" strokeWidth="2" opacity=".55"/>
    <g aria-hidden="true">
      <path d="M0 153H71V393H0Z" fill="#785338"/>
      <path d="M10 153V393M28 153V393M48 153V393M66 153V393" stroke="#D3A34E" strokeWidth="8"/>
      <path d="M0 153H71" stroke="#5B402B" strokeWidth="8"/>
    </g>
    <path d="M0 378Q180 365 365 378T720 370V500H0Z" fill="url(#mirada-tierra)"/>
    <path d="M0 401Q190 388 365 402T720 393M54 432Q190 420 324 432M428 454Q550 441 692 451" fill="none" stroke="#68492F" strokeWidth="2" opacity=".26"/>
    <g opacity=".23" fill="#5F402B"><ellipse cx="220" cy="390" rx="28" ry="5"/><ellipse cx="292" cy="392" rx="25" ry="5"/><ellipse cx="500" cy="391" rx="25" ry="5"/></g>
    <AnimatePresence mode="wait" initial={false}>
      <motion.g key={animal.id} initial={{ opacity: 0, scale: .965, y: 7 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: .985, transition: { duration: .12 } }}
        transition={MUELLE} style={{ transformBox: 'view-box', transformOrigin: '360px 250px' }}>
        {animal.patas.filter(p => !p.cerca).map(p => {
          const form = trazarPata(animal, p);
          return <g key={'sombra-' + p.id}><ellipse cx={form.pieX} cy="389" rx="25" ry="6" fill="#513722" opacity={seleccion === p.id ? .12 : .28}/></g>;
        })}
        <path d={animal.cola} fill="none" stroke={animal.sombra} strokeWidth={animal.id === 'cuy' ? 13 : 19} strokeLinecap="round" strokeLinejoin="round"/>
        <path d={animal.cuello} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2"/>
        <path d={animal.cuerpo} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2"/>
        <path d={animal.id === 'perro' ? 'M181 215Q282 165 420 192' : animal.id === 'gato' ? 'M184 226Q302 170 451 202' : 'M215 270Q316 216 459 260'}
          fill="none" stroke={animal.luz} strokeWidth="8" strokeLinecap="round" opacity=".55"/>
        <path d={animal.oreja} fill={animal.sombra} stroke={animal.sombra} strokeWidth="2"/>
        <path d={animal.cabeza} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2"/>
        <path d={animal.hocico} fill={animal.luz} opacity=".88"/>
        <circle cx={animal.ojo[0]} cy={animal.ojo[1]} r="5.5" fill="#29231D"/>
        <circle cx={animal.ojo[0]-1.5} cy={animal.ojo[1]-2} r="1.8" fill="#FFF9ED"/>
        <circle cx={animal.nariz[0]} cy={animal.nariz[1]} r={animal.id === 'cuy' ? 4 : 5.5} fill="#34231D"/>
        <path d={animal.id === 'cuy' ? 'M605 286Q594 292 584 289' : 'M663 219Q648 228 636 227'} fill="none" stroke="#523725" strokeWidth="2" strokeLinecap="round"/>
        {animal.patas.filter(p => !p.cerca).map(p => <Pata key={p.id} animal={animal} pata={p} elegida={seleccion === p.id} elegir={elegir}/>)}
        {animal.patas.filter(p => p.cerca).map(p => <Pata key={p.id} animal={animal} pata={p} elegida={seleccion === p.id} elegir={elegir}/>)}
      </motion.g>
    </AnimatePresence>
    <rect width="720" height="500" filter="url(#mirada-grano)" opacity=".12" pointerEvents="none"/>
  </svg>;
}

export default function Mirada() {
  const [especie, setEspecie] = useState('perro');
  const [seleccion, setSeleccion] = useState(null);
  const [estado, setEstado] = useState('');
  const [manual, setManual] = useState(false);
  const animal = ANIMALES[especie];
  const pata = animal.patas.find(p => p.id === seleccion);
  const nombrePata = pata ? pata.nombre : '';
  const mensaje = pata
    ? 'Hola, quisiera consultar por mi ' + animal.nombre.toLowerCase() + '. He notado un cambio en la pata ' + nombrePata + '. ¿Cuándo podría llevarlo? Puedo enviar un video corto caminando de lado y contar desde cuándo lo noto.'
    : '';

  function elegirPata(id) {
    setSeleccion(id);
    setEstado('');
    setManual(false);
  }
  function cambiarAnimal(id) {
    setEspecie(id);
    setSeleccion(null);
    setEstado('');
    setManual(false);
  }
  async function copiar() {
    if (!mensaje) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('Portapapeles no disponible');
      await navigator.clipboard.writeText(mensaje);
      setManual(false);
      setEstado('Nota copiada. Pégala en WhatsApp y añade desde cuándo notas el cambio.');
    } catch {
      setManual(true);
      setEstado('No se pudo copiar. Selecciona el texto y cópialo para pegarlo en WhatsApp.');
    }
  }

  return <MotionConfig reducedMotion="user" transition={MUELLE}>
    <style>{CSS}</style>
    <section className="mirada" aria-label="Guía visual para señalar una pata">
      <header className="mirada-cabecera">
        <h2>¿Cojea? Muéstranos dónde.</h2>
        <p>Toca la pata sobre el dibujo. La señalada se levantará.</p>
      </header>

      <div className="mirada-escena">
        <Animal animal={animal} seleccion={seleccion} elegir={elegirPata}/>
        {!seleccion && <motion.p className="mirada-indicacion" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Toca una pata</motion.p>}
        <AnimatePresence>
          {seleccion && <motion.div className="mirada-senal" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }}>
            <span>{nombrePata}</span>
          </motion.div>}
        </AnimatePresence>
      </div>

      <div className="mirada-elecciones">
        <div className="mirada-especies" role="group" aria-label="Qué animal es">
          {LISTA.map(item => <motion.button key={item.id} type="button" aria-pressed={especie === item.id}
            whileHover={{ y: -2 }} whileTap={{ y: 1, scale: .97 }} onClick={() => cambiarAnimal(item.id)}>
            {item.nombre}
          </motion.button>)}
        </div>
        <div className="mirada-respuesta" aria-live="polite" aria-atomic="true">
          <div className="mirada-respuesta-texto">
            <AnimatePresence mode="wait" initial={false}>
              {pata ? <motion.div key={especie + seleccion} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5, transition: { duration: .12 } }}>
                <h3>Has señalado la pata {nombrePata}.</h3>
                <p>Esto nos ayuda a entender dónde ves el cambio. Si puede caminar sin incomodarse, un video corto de lado nos permitirá observar el apoyo.</p>
              </motion.div> : <motion.div key="vacio" initial={{ opacity: .5 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <h3>La pata que te preocupa.</h3>
                <p>Perro, gato o cuy: tócala directamente en el dibujo.</p>
              </motion.div>}
            </AnimatePresence>
          </div>
          <motion.button className="mirada-copiar" type="button" disabled={!pata} whileHover={pata ? { y: -2 } : {}}
            whileTap={pata ? { y: 1, scale: .985 } : {}} onClick={copiar}>
            {estado && !manual ? 'Copiado' : 'Preparar mensaje'}
          </motion.button>
        </div>
        <p className="mirada-estado" role="status">{estado}</p>
        {manual && <textarea className="mirada-manual" readOnly value={mensaje} aria-label="Mensaje para copiar manualmente"/>}
      </div>
      <p className="mirada-cuidado">No es un diagnóstico. No lo hagas caminar si se incomoda.</p>
    </section>
  </MotionConfig>;
}

const CSS = [
'.especies{padding-block:22px!important;background:#F6F1E6!important}',
'.mirada{--m-tinta:#29322E;--m-tierra:#785338;--m-pared:#916746;--m-adobe:#D9B98F;--m-rojo:#A54535;--m-sol:#D3A34E;--m-papel:#F6F1E6;display:grid;grid-template-rows:auto auto auto;gap:8px;padding:16px;background:radial-gradient(ellipse at 54% 32%,#FBF3E4 0%,#F1E5D2 62%,#E6D5BB 100%);color:var(--m-tinta);font:17px/1.35 "Alegreya Sans",sans-serif;box-shadow:0 18px 42px -30px #3F2D1F, inset 0 1px #FFFFFF;overflow:hidden}',
'.mirada *{box-sizing:border-box}',
'.mirada-cabecera{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;flex-wrap:wrap}',
'.mirada-cabecera h2{max-width:14ch;margin:0;font:900 clamp(30px,4.2vw,48px)/.96 "Archivo",sans-serif;letter-spacing:-.045em;text-wrap:balance}',
'.mirada-cabecera p{max-width:29ch;margin:0 0 2px;color:#65513D;font-size:17px;line-height:1.25}',
'.mirada-escena{position:relative;height:clamp(270px,42svh,350px);min-width:0;margin:0 -16px;overflow:hidden;background:#D9B98F;box-shadow:inset 0 14px 26px -26px #3A2818,inset 0 -12px 22px -24px #3A2818}',
'.mirada-dibujo{display:block;width:100%;height:100%;touch-action:pan-y}',
'.mirada-pata{outline:none;touch-action:manipulation}',
'.mirada-pata:focus-visible{filter:drop-shadow(0 0 5px #A54535)}',
'.mirada-indicacion{position:absolute;left:16px;bottom:12px;margin:0;padding:7px 12px;background:#29322E;color:#FFFDF8;font-size:16px;pointer-events:none;box-shadow:0 3px 10px #3F2D1F44}',
'.mirada-senal{position:absolute;right:14px;bottom:12px;max-width:52%;padding:7px 12px;background:#A54535;color:#FFFDF8;font-size:16px;line-height:1.1;box-shadow:0 3px 10px #3F2D1F44}',
'.mirada-elecciones{display:grid;gap:8px}',
'.mirada-especies{display:flex;gap:7px;align-items:center}',
'.mirada-especies button{flex:1;min-width:0;min-height:44px;padding:8px 12px;border:1px solid #B79C7B;border-bottom:3px solid #9A7955;background:#F8F1E5;color:#29322E;font:700 17px/1.1 "Alegreya Sans",sans-serif;cursor:pointer;transition:background .16s,color .16s,border-color .16s,transform .16s,box-shadow .16s}',
'.mirada-especies button:hover{border-color:#785338;box-shadow:0 4px 10px #62462F22}',
'.mirada-especies button:active{transform:translateY(1px)}',
'.mirada-especies button[aria-pressed=true]{background:#785338;border-color:#5A3E29;color:#FFFDF8;box-shadow:inset 0 1px #FFFFFF55}',
'.mirada-especies button:focus-visible,.mirada-copiar:focus-visible{outline:3px solid #A54535;outline-offset:3px}',
'.mirada-respuesta{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:14px;min-height:84px;padding:8px 0 0;border-top:1px solid #C6AD8D}',
'.mirada-respuesta-texto{min-width:0}',
'.mirada-respuesta h3{margin:0 0 3px;font:800 clamp(19px,2.2vw,25px)/1.1 "Archivo",sans-serif;letter-spacing:-.025em}',
'.mirada-respuesta p{max-width:54ch;margin:0;color:#5D4A38;font-size:16px;line-height:1.28}',
'.mirada-copiar{min-width:150px;min-height:48px;padding:10px 15px;border:0;border-bottom:3px solid #4B3423;background:#785338;color:#FFFDF8;font:700 16px/1.1 "Alegreya Sans",sans-serif;cursor:pointer;transition:background .16s,transform .16s,box-shadow .16s}',
'.mirada-copiar:hover:not(:disabled){background:#936744;box-shadow:0 6px 14px #3F2D1F33}',
'.mirada-copiar:active:not(:disabled){transform:translateY(1px)}',
'.mirada-copiar:disabled{background:#B7AA98;border-color:#9D8F7B;color:#F6F1E6;cursor:not-allowed;opacity:.8}',
'.mirada-estado{min-height:0;margin:0;color:#52614F;font-size:16px;line-height:1.2}',
'.mirada-estado:empty{display:none}',
'.mirada-manual{display:block;width:100%;min-height:64px;padding:8px;border:1px solid #A58C6B;background:#FFFDF8;color:#29322E;font:16px/1.3 "Alegreya Sans",sans-serif;resize:vertical}',
'.mirada-cuidado{margin:0;padding-top:7px;border-top:1px solid #C6AD8D;color:#6B5A47;font-size:16px}',
'@media(max-width:760px){.mirada{gap:7px;padding:12px}.mirada-cabecera{display:block}.mirada-cabecera h2{max-width:none;font-size:clamp(29px,8.2vw,36px)}.mirada-cabecera p{margin-top:5px;font-size:16px}.mirada-escena{height:clamp(260px,40svh,310px);margin-inline:-12px}.mirada-respuesta{grid-template-columns:minmax(0,1fr) auto;gap:8px;min-height:88px}.mirada-copiar{min-width:126px;max-width:136px;padding:9px 10px}.mirada-respuesta h3{font-size:20px}.mirada-respuesta p{font-size:16px}}',
'@media(max-width:370px){.mirada{padding:10px}.mirada-cabecera h2{font-size:29px}.mirada-escena{height:258px;margin-inline:-10px}.mirada-especies{gap:5px}.mirada-especies button{padding-inline:7px}.mirada-respuesta{grid-template-columns:minmax(0,1fr) 118px}.mirada-copiar{min-width:118px;max-width:118px;font-size:15px}}',
'@media(prefers-reduced-motion:reduce){.mirada *{scroll-behavior:auto!important;transition-duration:.01ms!important;animation-duration:.01ms!important;animation-iteration-count:1!important}}',
'::selection{background:#A54535;color:#FFFDF8}'
].join('\n');
