import { useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

const MUELLE = { type: 'spring', stiffness: 420, damping: 34 };
const ANIMALES = {
  perro: {
    id: 'perro', nombre: 'Perro', nombreMin: 'perro',
    luz: '#D9B98F', base: '#A87952', sombra: '#664833', claro: '#F0E2CB',
    cola: 'M238 286 C198 278 175 254 164 226 Q151 194 137 205 Q132 232 158 266 Q185 300 245 310Z',
    cuerpo: 'M222 250 C236 214 302 190 388 197 C455 177 561 189 632 213 C687 231 715 253 700 279 C685 308 615 322 520 318 L318 307 C252 300 214 279 222 250Z',
    cuello: 'M632 222 C656 197 680 160 700 140 C719 122 741 132 751 160 L767 245 Q741 273 705 271 L658 257Z',
    cabeza: 'M704 145 C722 118 757 110 785 125 C808 139 814 164 827 182 L855 189 Q872 195 860 209 L835 226 L815 220 Q797 241 772 231 C744 222 721 202 710 180 C702 166 699 155 704 145Z',
    hocico: 'M823 184 Q843 178 862 191 Q872 199 860 211 L836 226 Q816 219 813 204Z',
    oreja: 'M739 126 C727 89 746 76 770 106 Q786 127 774 153 Q753 158 739 126Z',
    ojo: [790, 159], nariz: [862, 199],
    patas: [
      { id: 'trasera-lejos', nombre: 'de atrás, la más lejana', tipo: 'tra', cerca: false, pivot: [367, 306], pie: [342, 472], d: 'M365 300 C359 340 354 382 345 420 L337 459 Q331 473 345 478 L372 478 Q383 472 373 459 L386 401 L402 313Z' },
      { id: 'delantera-lejos', nombre: 'de delante, la más lejana', tipo: 'del', cerca: false, pivot: [665, 292], pie: [706, 472], d: 'M662 284 C666 327 676 369 687 414 L690 458 Q694 474 710 473 L736 469 Q743 461 729 452 L716 398 L697 301Z' },
      { id: 'trasera-cerca', nombre: 'de atrás, la más cercana', tipo: 'tra', cerca: true, pivot: [438, 313], pie: [425, 476], d: 'M431 306 C424 348 420 390 413 428 L407 461 Q402 476 416 480 L444 480 Q457 473 444 461 L455 403 L470 318Z' },
      { id: 'delantera-cerca', nombre: 'de delante, la más cercana', tipo: 'del', cerca: true, pivot: [730, 290], pie: [790, 478], d: 'M731 281 C746 319 766 355 779 395 L782 438 L801 457 Q814 469 802 480 L773 481 Q760 476 772 460 L752 414 L711 309Z' }
    ]
  },
  gato: {
    id: 'gato', nombre: 'Gato', nombreMin: 'gato',
    luz: '#C6C0B6', base: '#827B72', sombra: '#49443F', claro: '#ECE6DA',
    cola: 'M240 282 C194 257 169 224 177 179 C184 140 209 128 218 145 C223 156 205 177 207 198 C210 228 234 244 260 249Z',
    cuerpo: 'M227 253 C246 207 308 178 387 184 C464 161 562 180 631 207 C683 228 705 254 690 289 C673 322 608 339 520 335 L322 326 C258 318 217 289 227 253Z',
    cuello: 'M635 230 C662 196 682 157 703 132 C723 111 751 123 766 157 L779 246 Q751 277 715 278 L663 266Z',
    cabeza: 'M707 145 L713 95 L744 124 Q767 106 793 125 L812 91 L823 153 Q843 178 855 191 L893 199 Q918 207 908 225 L879 245 L849 239 Q825 263 791 251 C754 240 728 222 710 192Z',
    hocico: 'M850 185 Q884 178 910 199 Q921 211 909 226 L881 243 Q855 237 844 215Z',
    oreja: 'M712 142 L713 96 L744 126 L754 154Z',
    ojo: [803, 164], nariz: [913, 210],
    patas: [
      { id: 'trasera-lejos', nombre: 'de atrás, la más lejana', tipo: 'tra', cerca: false, pivot: [367, 305], pie: [342, 472], d: 'M365 300 C359 340 354 382 345 420 L337 459 Q331 473 345 478 L372 478 Q383 472 373 459 L386 401 L402 313Z' },
      { id: 'delantera-lejos', nombre: 'de delante, la más lejana', tipo: 'del', cerca: false, pivot: [665, 292], pie: [706, 472], d: 'M662 284 C666 327 676 369 687 414 L690 458 Q694 474 710 473 L736 469 Q743 461 729 452 L716 398 L697 301Z' },
      { id: 'trasera-cerca', nombre: 'de atrás, la más cercana', tipo: 'tra', cerca: true, pivot: [438, 313], pie: [425, 476], d: 'M431 306 C424 348 420 390 413 428 L407 461 Q402 476 416 480 L444 480 Q457 473 444 461 L455 403 L470 318Z' },
      { id: 'delantera-cerca', nombre: 'de delante, la más cercana', tipo: 'del', cerca: true, pivot: [730, 290], pie: [790, 478], d: 'M731 281 C746 319 766 355 779 395 L782 438 L801 457 Q814 469 802 480 L773 481 Q760 476 772 460 L752 414 L711 309Z' }
    ]
  },
  cuy: {
    id: 'cuy', nombre: 'Cuy', nombreMin: 'cuy',
    luz: '#E2B17B', base: '#B56B38', sombra: '#713E23', claro: '#F6E7D0',
    cola: 'M252 294 Q222 286 206 267 Q196 252 187 265 Q190 286 224 305Z',
    cuerpo: 'M245 283 C249 224 305 187 385 192 C458 170 554 189 618 226 C660 252 672 291 643 326 C618 355 558 366 487 361 L317 351 C268 343 235 319 245 283Z',
    cuello: 'M604 248 Q634 208 662 205 Q695 205 711 247 L717 310 Q690 340 654 332 L614 316Z',
    cabeza: 'M653 219 Q678 187 718 198 Q748 202 766 229 Q783 253 807 269 Q821 280 805 295 L776 303 Q747 323 716 311 Q684 301 663 274 Q643 245 653 219Z',
    hocico: 'M767 267 Q797 260 812 279 Q820 290 805 300 L777 305 Q760 292 757 281Z',
    oreja: 'M681 213 Q662 190 645 207 Q635 230 657 245 Q674 245 687 230Z',
    ojo: [739, 246], nariz: [811, 286],
    patas: [
      { id: 'trasera-lejos', nombre: 'de atrás, la más lejana', tipo: 'tra', cerca: false, pivot: [367, 332], pie: [353, 468], d: 'M362 323 C358 358 356 395 350 425 L345 455 Q340 467 352 472 L376 472 Q385 466 375 455 L387 405 L399 330Z' },
      { id: 'delantera-lejos', nombre: 'de delante, la más lejana', tipo: 'del', cerca: false, pivot: [625, 324], pie: [670, 470], d: 'M622 315 C627 350 640 388 651 421 L654 456 Q658 470 672 471 L696 466 Q703 459 689 450 L678 405 L657 329Z' },
      { id: 'trasera-cerca', nombre: 'de atrás, la más cercana', tipo: 'tra', cerca: true, pivot: [435, 340], pie: [422, 471], d: 'M430 332 C425 366 422 401 415 432 L410 457 Q405 471 418 475 L442 475 Q451 467 441 456 L453 410 L465 337Z' },
      { id: 'delantera-cerca', nombre: 'de delante, la más cercana', tipo: 'del', cerca: true, pivot: [660, 328], pie: [724, 473], d: 'M658 319 C671 348 691 382 704 414 L707 447 L724 459 Q737 469 726 477 L701 478 Q689 472 700 458 L679 425 L641 343Z' }
    ]
  }
};
const LISTA = Object.values(ANIMALES);

function Pata({ animal, pata, elegida }) {
  const angulo = pata.tipo === 'del' ? -8 : 6;
  return <motion.g
    animate={{ y: elegida ? -17 : 0, rotate: elegida ? angulo : 0 }}
    transition={MUELLE}
    style={{ transformBox: 'view-box', transformOrigin: pata.pivot[0] + 'px ' + pata.pivot[1] + 'px' }}
    className="mirada-pata">
    <motion.path d={pata.d} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2"
      strokeLinejoin="round" animate={{ fill: elegida ? animal.base : 'url(#mirada-pelo)' }} transition={MUELLE}/>
    <motion.ellipse cx={pata.pie[0]} cy={pata.pie[1]} rx="19" ry="8"
      fill={elegida ? '#A54535' : '#60452F'} opacity={elegida ? .92 : .22}
      animate={{ scaleX: elegida ? 1.4 : 1, opacity: elegida ? .95 : .22 }} transition={MUELLE}/>
    {elegida && <motion.circle cx={pata.pie[0]} cy={pata.pie[1]-5} r="18"
      fill="#A54535" stroke="#FFF7E9" strokeWidth="3" initial={{ scale: .2, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }} transition={MUELLE}/>}
  </motion.g>;
}

function Animal({ animal, seleccion, elegir }) {
  return <div className="mirada-figura">
    <svg className="mirada-dibujo" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet"
      role="img" aria-label={'Vista completa de un ' + animal.nombreMin + ' de perfil. Las cuatro patas se pueden seleccionar.'}>
      <defs>
        <linearGradient id="mirada-pared" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#E9E5D9"/><stop offset="1" stopColor="#D8C9AE"/>
        </linearGradient>
        <linearGradient id="mirada-pelo" x1=".12" y1="0" x2=".74" y2="1">
          <stop stopColor={animal.luz}/><stop offset=".48" stopColor={animal.base}/><stop offset="1" stopColor={animal.sombra}/>
        </linearGradient>
        <linearGradient id="mirada-tierra" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#B88B61"/><stop offset="1" stopColor="#785338"/>
        </linearGradient>
        <radialGradient id="mirada-sol"><stop stopColor="#F5DFA9"/><stop offset="1" stopColor="#D3A34E"/></radialGradient>
        <filter id="mirada-textura" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".045 .12" numOctaves="2" seed="8"/>
          <feColorMatrix type="saturate" values="0"/>
          <feComponentTransfer><feFuncA type="table" tableValues="0 .11"/></feComponentTransfer>
          <feBlend in="SourceGraphic" mode="multiply"/>
        </filter>
      </defs>
      <rect width="1000" height="560" fill="url(#mirada-pared)"/>
      <circle cx="860" cy="84" r="43" fill="url(#mirada-sol)"/>
      <path d="M0 224L104 150L193 195L313 95L410 190L512 128L641 205L754 112L862 192L1000 141V344H0Z" fill="#839089"/>
      <path d="M265 145L313 95L410 190L359 173L327 183L298 160Z M705 162L754 112L862 192L818 174L778 188L742 169Z" fill="#F4F0E4"/>
      <path d="M0 222H1000V424H0Z" fill="url(#mirada-pared)"/>
      <path d="M0 282Q220 266 470 283T1000 272M0 320Q240 303 490 321T1000 311" fill="none" stroke="#BDA98B" strokeWidth="3" opacity=".46"/>
      <path d="M54 183H137V425H54Z" fill="#785338"/>
      <path d="M69 183V425M90 183V425M112 183V425M132 183V425" stroke="#D3A34E" strokeWidth="11"/>
      <path d="M54 183H137" stroke="#503A2A" strokeWidth="9"/>
      <path d="M0 418Q215 398 473 418T1000 410V560H0Z" fill="url(#mirada-tierra)"/>
      <path d="M0 444Q215 425 473 444T1000 434M140 490Q286 474 414 488M590 514Q740 496 924 511" fill="none" stroke="#583D2A" strokeWidth="2" opacity=".3"/>
      <ellipse cx="550" cy="470" rx="360" ry="17" fill="#473326" opacity=".22"/>
      <AnimatePresence mode="wait" initial={false}>
        <motion.g key={animal.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: .12 } }} transition={MUELLE}>
          <path d={animal.cola} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2.5" strokeLinejoin="round"/>
          {animal.patas.filter(p => !p.cerca).map(p =>
            <Pata key={p.id} animal={animal} pata={p} elegida={seleccion === p.id}/>)}
          <path d={animal.cuerpo} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2.5" strokeLinejoin="round"/>
          <path d={animal.id === 'perro' ? 'M265 236Q385 171 557 205' : animal.id === 'gato' ? 'M271 239Q410 182 570 219' : 'M286 278Q414 220 553 263'}
            fill="none" stroke={animal.claro} strokeWidth="15" strokeLinecap="round" opacity=".22"/>
          <path d={animal.cuello} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2.5" strokeLinejoin="round"/>
          <path d={animal.oreja} fill={animal.sombra} stroke={animal.sombra} strokeWidth="2"/>
          <path d={animal.cabeza} fill="url(#mirada-pelo)" stroke={animal.sombra} strokeWidth="2.5" strokeLinejoin="round"/>
          <path d={animal.hocico} fill={animal.claro} opacity=".76"/>
          <circle cx={animal.ojo[0]} cy={animal.ojo[1]} r="5.7" fill="#211B17"/>
          <circle cx={animal.ojo[0]-1.5} cy={animal.ojo[1]-2} r="1.8" fill="#FFF8EC"/>
          <ellipse cx={animal.nariz[0]} cy={animal.nariz[1]} rx="6.5" ry="5" fill="#33251D"/>
          <path d={animal.id === 'cuy' ? 'M807 296Q794 302 781 299' : animal.id === 'perro' ? 'M859 211Q843 219 829 216' : 'M912 219Q893 233 877 231'}
            fill="none" stroke="#523725" strokeWidth="2.4" strokeLinecap="round"/>
          {animal.patas.filter(p => p.cerca).map(p =>
            <Pata key={p.id} animal={animal} pata={p} elegida={seleccion === p.id}/>)}
        </motion.g>
      </AnimatePresence>
      <rect width="1000" height="560" filter="url(#mirada-textura)" opacity=".12" pointerEvents="none"/>
    </svg>
    <div className="mirada-zonas" role="group" aria-label="Selecciona una pata del animal">
      {animal.patas.map(pata => <button key={pata.id} type="button" className="mirada-zona"
        style={{ left: (pata.pie[0] / 10) + '%', top: (pata.pie[1] / 5.6) + '%' }}
        aria-label={'Tocar la pata ' + pata.nombre} aria-pressed={seleccion === pata.id}
        onClick={() => elegir(pata.id)} title={'Pata ' + pata.nombre}/>)}
    </div>
  </div>;
}

export default function Mirada() {
  const [especie, setEspecie] = useState('perro');
  const [seleccion, setSeleccion] = useState(null);
  const [estado, setEstado] = useState('');
  const [manual, setManual] = useState(false);
  const animal = ANIMALES[especie];
  const pata = animal.patas.find(p => p.id === seleccion);
  const mensaje = pata
    ? 'Hola, quisiera consultar por mi ' + animal.nombreMin + '. He notado un cambio en la pata ' + pata.nombre + '. ¿Cuándo podría llevarlo? Puedo enviar un video corto caminando de lado y contar desde cuándo lo noto.'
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
      if (!navigator.clipboard?.writeText) throw new Error('Portapapeles no disponible');
      await navigator.clipboard.writeText(mensaje);
      setManual(false);
      setEstado('Mensaje copiado. Pégalo en WhatsApp y añade desde cuándo notas el cambio.');
    } catch {
      setManual(true);
      setEstado('No se pudo copiar. Selecciona el texto y cópialo para pegarlo en WhatsApp.');
    }
  }

  return <MotionConfig reducedMotion="user" transition={MUELLE}>
    <style>{CSS}</style>
    <section className="mirada" aria-label="Señala la pata que te preocupa">
      <header className="mirada-cabecera">
        <div><h2>¿Cojea? Muéstranos dónde.</h2><p>Toca directamente la pata. El animal te mostrará cuál elegiste.</p></div>
        <span className="mirada-sello">Ñawi · primero miramos</span>
      </header>

      <div className="mirada-escena">
        <Animal animal={animal} seleccion={seleccion} elegir={elegirPata}/>
        {!seleccion && <motion.p className="mirada-indicacion" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>Toca una de las cuatro patas</motion.p>}
        <AnimatePresence>
          {seleccion && <motion.div className="mirada-senal" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }}>
            <span>{pata.nombre}</span>
          </motion.div>}
        </AnimatePresence>
      </div>

      <div className="mirada-elecciones">
        <div className="mirada-especies" role="group" aria-label="Especie del animal">
          {LISTA.map(item => <motion.button key={item.id} type="button" aria-pressed={especie === item.id}
            whileHover={{ y: -2 }} whileTap={{ y: 2 }} onClick={() => cambiarAnimal(item.id)}>
            {item.nombre}
          </motion.button>)}
        </div>
        <div className="mirada-respuesta" aria-live="polite" aria-atomic="true">
          <AnimatePresence mode="wait" initial={false}>
            {pata ? <motion.div key={especie + seleccion} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5, transition: { duration: .12 } }}>
              <h3>Has señalado la pata {pata.nombre}.</h3>
              <p>Cuéntanos desde cuándo notas el cambio. Un video corto, de lado y sin forzar el paso, también puede ayudar.</p>
            </motion.div> : <motion.div key="vacio" initial={{ opacity: .5 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h3>¿Qué pata te preocupa?</h3>
              <p>Elige perro, gato o cuy y toca la pata directamente en el dibujo.</p>
            </motion.div>}
          </AnimatePresence>
        </div>
        <motion.button className="mirada-copiar" type="button" disabled={!pata}
          whileHover={pata ? { y: -2 } : {}} whileTap={pata ? { y: 2, scale: .985 } : {}}
          onClick={copiar}>{estado && !manual ? 'Copiado' : 'Preparar mensaje'}</motion.button>
        <p className="mirada-estado" role="status">{estado}</p>
        {manual && <textarea className="mirada-manual" readOnly value={mensaje} aria-label="Mensaje para copiar manualmente"/>}
      </div>
      <p className="mirada-cuidado">No es un diagnóstico. No lo hagas caminar si se incomoda.</p>
    </section>
  </MotionConfig>;
}

const CSS = [
'.especies{padding-block:82px!important;background:#F6F1E6!important;color:#29322E!important}',
'.mirada{--m-tinta:#29322E;--m-tierra:#785338;--m-adobe:#D9B98F;--m-rojo:#A54535;--m-sol:#D3A34E;--m-papel:#F6F1E6;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(280px,.65fr);grid-template-rows:auto 1fr auto;gap:17px 24px;padding:clamp(16px,2.6vw,30px);background:linear-gradient(112deg,#fff8e9a8 0%,#fff0 42%),url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27420%27 height=%27420%27%3E%3Cfilter id=%27n%27 x=%270%27 y=%270%27 width=%27100%25%27 height=%27100%25%27%3E%3CfeTurbulence type=%27fractalNoise%27 baseFrequency=%27.045 .12%27 numOctaves=%273%27 stitchTiles=%27stitch%27/%3E%3CfeColorMatrix type=%27saturate%27 values=%270%27/%3E%3CfeComponentTransfer%3E%3CfeFuncA type=%27table%27 tableValues=%270 .12%27/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width=%27420%27 height=%27420%27 filter=%27url(%23n)%27/%3E%3C/svg%3E"),#E9DDC9;background-blend-mode:normal,multiply,normal;color:var(--m-tinta);font:17px/1.4 "Alegreya Sans",sans-serif;box-shadow:inset 0 1px #fff,0 22px 40px -32px #3F2D1F;overflow:hidden;border-top:4px solid #D3A34E}',
'.mirada *{box-sizing:border-box}',
'.mirada-cabecera{grid-column:1/-1;display:flex;align-items:end;justify-content:space-between;gap:18px}',
'.mirada-cabecera h2{max-width:14ch;margin:0 0 5px;font:900 clamp(34px,4.2vw,50px)/.94 "Archivo",sans-serif;letter-spacing:-.05em;text-wrap:balance}',
'.mirada-cabecera p{max-width:39ch;margin:0;color:#65513D;font-size:17px;line-height:1.3}',
'.mirada-sello{align-self:start;padding:8px 12px;border:1px solid #A98C67;border-radius:0 16px 0 16px;color:#785338;font-size:14px;white-space:nowrap}',
'.mirada-escena{position:relative;grid-column:1;grid-row:2;min-width:0;align-self:center;aspect-ratio:1000/560;max-height:470px;overflow:hidden;background:#D9C8AB;box-shadow:0 12px 22px -16px #3B291D, inset 0 1px #fff}',
'.mirada-dibujo{display:block;width:100%;height:100%;touch-action:pan-y}',

'.mirada-figura{position:relative;width:100%;height:100%}',
'.mirada-zonas{position:absolute;inset:0;pointer-events:none}',
'.mirada-zona{position:absolute;z-index:3;width:clamp(42px,5vw,58px);height:clamp(42px,5vw,58px);min-height:0;padding:0;border:2px solid transparent;border-radius:50%;background:transparent;color:transparent;box-shadow:none;transform:translate(-50%,-50%);pointer-events:auto;touch-action:manipulation;cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s}',
'.mirada-zona:hover{border-color:#A54535AA;background:#FFF7;box-shadow:0 0 0 4px #FFF7}',
'.mirada-zona[aria-pressed=true]{border-color:#A54535;background:#A5453522;box-shadow:0 0 0 4px #FFF8}',
'.mirada-zona:active{transform:translate(-50%,-50%) scale(.94);box-shadow:none}',
'.mirada-zona:focus-visible{outline:3px solid #A54535;outline-offset:3px}',

'.mirada-pata{outline:none;touch-action:manipulation}',
'.mirada-pata:focus-visible{filter:drop-shadow(0 0 5px #A54535)}',
'.mirada-indicacion{position:absolute;left:14px;bottom:12px;margin:0;padding:7px 11px;background:#29322E;color:#FFFDF8;font-size:15px;pointer-events:none;box-shadow:0 4px 12px #3F2D1F55}',
'.mirada-senal{position:absolute;right:14px;bottom:12px;max-width:56%;padding:8px 12px;background:#A54535;color:#FFFDF8;font-size:15px;line-height:1.12;box-shadow:0 4px 12px #3F2D1F55}',
'.mirada-elecciones{grid-column:2;grid-row:2;align-self:center;display:grid;gap:13px;min-width:0}',
'.mirada-especies{display:flex;gap:6px;align-items:center}',
'.mirada-especies button{flex:1;min-width:0;min-height:44px;padding:8px 9px;border:1px solid #B79C7B;border-bottom:3px solid #9A7955;background:#F8F1E5;color:#29322E;font:700 16px/1.1 "Alegreya Sans",sans-serif;cursor:pointer;transition:background .16s,color .16s,border-color .16s,transform .16s,box-shadow .16s}',
'.mirada-especies button:hover{border-color:#785338;box-shadow:0 4px 10px #62462F22}',
'.mirada-especies button[aria-pressed=true]{background:#785338;border-color:#5A3E29;color:#FFFDF8;box-shadow:inset 0 1px #FFFFFF55}',
'.mirada-especies button:focus-visible,.mirada-copiar:focus-visible{outline:3px solid #A54535;outline-offset:3px}',
'.mirada-respuesta{min-height:142px;padding:15px 0;border-top:1px solid #BDA889;border-bottom:1px solid #BDA889}',
'.mirada-respuesta h3{margin:0 0 7px;font:800 clamp(21px,2.4vw,27px)/1.04 "Archivo",sans-serif;letter-spacing:-.03em;text-wrap:balance}',
'.mirada-respuesta p{max-width:42ch;margin:0;color:#5D4A38;font-size:16px;line-height:1.36}',
'.mirada-copiar{width:100%;min-height:50px;padding:11px 16px;border:0;border-bottom:4px solid #4B3423;background:#785338;color:#FFFDF8;font:700 17px/1.1 "Alegreya Sans",sans-serif;cursor:pointer;box-shadow:inset 0 1px #fff7,0 5px 9px -6px #39271C;transition:background .16s,transform .16s,box-shadow .16s}',
'.mirada-copiar:hover:not(:disabled){background:#936744;box-shadow:inset 0 1px #fff7,0 8px 14px -6px #39271C}',
'.mirada-copiar:active:not(:disabled){transform:translateY(3px);border-bottom-width:1px;box-shadow:inset 0 1px #fff5}',
'.mirada-copiar:disabled{background:#B7AA98;border-color:#9D8F7B;color:#F6F1E6;cursor:not-allowed;opacity:.85;box-shadow:none}',
'.mirada-estado{grid-column:1/-1;min-height:0;margin:0;color:#52614F;font-size:15px;line-height:1.2}',
'.mirada-estado:empty{display:none}',
'.mirada-manual{grid-column:1/-1;display:block;width:100%;min-height:64px;padding:8px;border:1px solid #A58C6B;background:#FFFDF8;color:#29322E;font:16px/1.3 "Alegreya Sans",sans-serif;resize:vertical}',
'.mirada-cuidado{grid-column:1/-1;margin:0;padding-top:10px;border-top:1px solid #C6AD8D;color:#6B5A47;font-size:15px}',
'@media(max-width:760px){.especies{padding-block:50px!important}.mirada{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto auto;gap:12px;padding:13px}.mirada-cabecera{grid-column:1;display:block}.mirada-cabecera h2{font-size:clamp(32px,9vw,43px)}.mirada-sello{display:inline-block;margin-top:10px}.mirada-escena{grid-column:1;grid-row:2;width:100%;aspect-ratio:1000/590;max-height:none}.mirada-elecciones{grid-column:1;grid-row:3;gap:10px}.mirada-respuesta{min-height:0;padding:12px 0}.mirada-respuesta h3{font-size:23px}.mirada-copiar{width:100%}.mirada-cuidado{grid-column:1}.mirada-estado,.mirada-manual{grid-column:1}}',
'@media(max-width:380px){.mirada{padding:10px}.mirada-senal{max-width:68%;font-size:13px}.mirada-especies button{font-size:15px;padding-inline:5px}.mirada-respuesta p{font-size:15px}}',
'@media(prefers-reduced-motion:reduce){.mirada *{scroll-behavior:auto}.mirada-especies button,.mirada-copiar{transition:none}}'
].join('\n');
