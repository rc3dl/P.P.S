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
      { id: 'trasera-lejos', nombre: 'de atrás, la más lejana', tipo: 'tra', cerca: false, pivot: [367, 306], pie: [326, 472], d: 'M365 300 C359 340 350 382 326 420 L307 459 Q301 473 315 478 L337 478 Q349 472 338 459 L367 401 L402 313Z' },
      { id: 'delantera-lejos', nombre: 'de delante, la más lejana', tipo: 'del', cerca: false, pivot: [665, 292], pie: [672, 472], d: 'M662 284 C666 327 660 369 648 414 L646 458 Q650 474 666 473 L692 469 Q699 461 685 452 L680 398 L697 301Z' },
      { id: 'trasera-cerca', nombre: 'de atrás, la más cercana', tipo: 'tra', cerca: true, pivot: [438, 313], pie: [472, 476], d: 'M431 306 C424 348 431 390 447 428 L450 461 Q445 476 459 480 L486 480 Q499 473 486 461 L478 403 L470 318Z' },
      { id: 'delantera-cerca', nombre: 'de delante, la más cercana', tipo: 'del', cerca: true, pivot: [744, 290], pie: [825, 478], d: 'M744 281 C759 319 782 355 800 395 L817 438 L839 457 Q852 469 840 480 L811 481 Q798 476 810 460 L774 414 L724 309Z' }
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
      { id: 'trasera-lejos', nombre: 'de atrás, la más lejana', tipo: 'tra', cerca: false, pivot: [367, 305], pie: [326, 472], d: 'M365 300 C359 340 350 382 326 420 L307 459 Q301 473 315 478 L337 478 Q349 472 338 459 L367 401 L402 313Z' },
      { id: 'delantera-lejos', nombre: 'de delante, la más lejana', tipo: 'del', cerca: false, pivot: [665, 292], pie: [672, 472], d: 'M662 284 C666 327 660 369 648 414 L646 458 Q650 474 666 473 L692 469 Q699 461 685 452 L680 398 L697 301Z' },
      { id: 'trasera-cerca', nombre: 'de atrás, la más cercana', tipo: 'tra', cerca: true, pivot: [438, 313], pie: [472, 476], d: 'M431 306 C424 348 431 390 447 428 L450 461 Q445 476 459 480 L486 480 Q499 473 486 461 L478 403 L470 318Z' },
      { id: 'delantera-cerca', nombre: 'de delante, la más cercana', tipo: 'del', cerca: true, pivot: [744, 290], pie: [825, 478], d: 'M744 281 C759 319 782 355 800 395 L817 438 L839 457 Q852 469 840 480 L811 481 Q798 476 810 460 L774 414 L724 309Z' }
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
      { id: 'trasera-lejos', nombre: 'de atrás, la más lejana', tipo: 'tra', cerca: false, pivot: [367, 332], pie: [326, 468], d: 'M362 323 C358 358 348 395 323 425 L307 455 Q302 467 315 472 L340 472 Q349 466 338 455 L363 405 L399 330Z' },
      { id: 'delantera-lejos', nombre: 'de delante, la más lejana', tipo: 'del', cerca: false, pivot: [625, 324], pie: [635, 470], d: 'M622 315 C627 350 624 388 615 421 L610 456 Q614 470 628 471 L652 466 Q659 459 645 450 L642 405 L657 329Z' },
      { id: 'trasera-cerca', nombre: 'de atrás, la más cercana', tipo: 'tra', cerca: true, pivot: [435, 340], pie: [472, 471], d: 'M430 332 C425 366 431 401 447 432 L450 457 Q445 471 459 475 L486 475 Q494 467 482 456 L475 410 L465 337Z' },
      { id: 'delantera-cerca', nombre: 'de delante, la más cercana', tipo: 'del', cerca: true, pivot: [690, 328], pie: [796, 473], d: 'M690 319 C703 348 731 382 754 414 L781 447 L807 459 Q820 469 809 477 L783 478 Q771 472 782 458 L730 425 L673 343Z' }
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
    <motion.path d={pata.d} fill="url(#mirada-pelo)" stroke="none" strokeWidth="0"
      strokeLinejoin="round" animate={{ fill: elegida ? animal.base : 'url(#mirada-pelo)' }} transition={MUELLE}/>
    <motion.ellipse cx={pata.pie[0]} cy={pata.pie[1]} rx="19" ry="8"
      fill={elegida ? '#A54535' : '#60452F'} opacity={elegida ? .92 : .22}
      animate={{ scaleX: elegida ? 1.4 : 1, opacity: elegida ? .95 : .22 }} transition={MUELLE}/>
    {elegida && <motion.circle cx={pata.pie[0]} cy={pata.pie[1]-5} r="18"
      fill="#A54535" stroke="#FFF7E9" strokeWidth="3" initial={{ scale: .2, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }} transition={MUELLE}/>}
  </motion.g>;
}

const MODELO_PERRO = {
  lomo: [[62,-188],[22,-181],[-24,-180],[-72,-183],[-108,-170],[-126,-151],[-113,-132],[-87,-125],[-59,-131],[-28,-136],[10,-135],[44,-138],[73,-148],[86,-166]],
  cuello: [[55,-153],[82,-170],[105,-188]], gordo: [28,18], nuca: [106,-194],
  cabeza: [[-10,-6],[-4,-22],[12,-30],[28,-27],[42,-18],[60,-12],[77,-4],[79,5],[68,15],[46,20],[22,20],[3,12]],
  ojo: [27,-12,3.2], nariz: [80,0,5.5], boca: [[77,7],[61,10],[44,14]],
  oreja: [[0,-21],[-10,-30],[-22,-27],[-31,-14],[-30,1],[-22,10],[-12,3],[-6,-10]],
  cola: [[-110,-168],[-141,-174],[-170,-193],[-188,-210]], colaAncho: [7,2.8],
  del: { o: [65,-143], h: [55,73,34], w: [15,5.2], pie: 60 },
  tra: { o: [-93,-150], h: [66,74,49], w: [20,5.6], pie: -106 },
  paso: 53, alza: 20, pieLargo: 17
};
for (const key of ['lomo','cuello','cabeza','boca','oreja','cola']) MODELO_PERRO[key] = MODELO_PERRO[key].map(([x,y]) => [x * 1.16,y]);
for (const key of ['nuca','ojo','nariz']) MODELO_PERRO[key][0] *= 1.16;
for (const key of ['del','tra']) {
  MODELO_PERRO[key].o[0] *= 1.16;
  MODELO_PERRO[key].h[2] *= 1.16;
  MODELO_PERRO[key].pie *= 1.16;
}
MODELO_PERRO.paso *= 1.16;

const PATAS_PERRO_BASE = [
  { id:'trasera-lejos', nombre:'de atrás, la más lejana', tipo:'tra', fase:0, lejos:true },
  { id:'delantera-lejos', nombre:'de delante, la más lejana', tipo:'del', fase:.25, lejos:true },
  { id:'trasera-cerca', nombre:'de atrás, la más cercana', tipo:'tra', fase:.5, lejos:false },
  { id:'delantera-cerca', nombre:'de delante, la más cercana', tipo:'del', fase:.75, lejos:false }
];
const suaveP = t => t*t*(3-2*t);
function f1P(n) { return Number(n).toFixed(1); }
function curvaP(p, cerrada=false) {
  const n=p.length, q=i=>cerrada?p[(i+n)%n]:p[Math.max(0,Math.min(n-1,i))];
  let d='M'+f1P(p[0][0])+' '+f1P(p[0][1]);
  for(let i=0;i<(cerrada?n:n-1);i++){
    const a=q(i-1),b=q(i),c=q(i+1),e=q(i+2);
    d+='C'+f1P(b[0]+(c[0]-a[0])/6)+' '+f1P(b[1]+(c[1]-a[1])/6)+' '+f1P(c[0]-(e[0]-b[0])/6)+' '+f1P(c[1]-(e[1]-b[1])/6)+' '+f1P(c[0])+' '+f1P(c[1]);
  }
  return d+(cerrada?'z':'');
}
function ladoP(p,ancho,k) {
  return p.map((a,i)=>{
    const b=p[Math.max(0,i-1)],c=p[Math.min(p.length-1,i+1)];
    const x=c[0]-b[0],y=c[1]-b[1],l=Math.hypot(x,y)||1,w=ancho(i/(p.length-1))*k;
    return [a[0]-y/l*w,a[1]+x/l*w];
  });
}
function cintaP(p,ancho) { return curvaP([...ladoP(p,ancho,1),...ladoP(p,ancho,-1).reverse()],true); }
function pielP(j,n=3) {
  return j.flatMap((a,i)=>i===j.length-1?[a]:Array.from({length:n},(_,k)=>[
    a[0]+(j[i+1][0]-a[0])*k/n,a[1]+(j[i+1][1]-a[1])*k/n
  ]));
}
function pasoP(p) {
  const A=MODELO_PERRO,L=A.paso*.8,t=p.fase,apoyo=.75;
  if(t<apoyo) return {x:A[p.tipo].pie+L*(.5-t/apoyo),y:0,giro:Math.max(0,t/apoyo-.7)*1.6*.8};
  const u=(t-apoyo)/(1-apoyo);
  return {x:A[p.tipo].pie+L*(suaveP(u)-.5),y:-A.alza*Math.sin(Math.PI*u)*.8,giro:(.48*(1-u)+.5*Math.sin(Math.PI*u))*.8};
}
const PATAS_PERRO = PATAS_PERRO_BASE.map(p=>({...p,...pasoP(p)}));
function geometriaPataPerro(tipo,p) {
  const A=MODELO_PERRO,del=tipo==='del', {o,h}=A[tipo];
  const ang=(del?.1:-.16)-p.giro*(del?1.5:1);
  const b=[p.x+Math.sin(-ang)*h[2],p.y-Math.cos(ang)*h[2]],a=[o[0],o[1]];
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const distancia=Math.min(h[0]+h[1]-.5,Math.max(Math.abs(h[0]-h[1])+.5,Math.hypot(dx,dy)));
  const q=Math.acos((h[0]**2+distancia**2-h[1]**2)/(2*h[0]*distancia));
  const g=Math.atan2(dy,dx)+(del?q:-q);
  const j=[a,[a[0]+Math.cos(g)*h[0],a[1]+Math.sin(g)*h[0]],b,[p.x,p.y-A.pieLargo*.2]];
  const [w0,w1]=A[tipo].w,L=A.pieLargo;
  const pierna=cintaP(pielP(j),t=>t<.34?w0+(w1*1.75-w0)*suaveP(t/.34):t<.68?w1*1.75+(w1*.95-w1*1.75)*suaveP((t-.34)/.34):w1*.95+(w1-w1*.95)*(t-.68)/.32);
  const pie=curvaP([[p.x-L*.54,p.y-L*.22],[p.x-L*.4,p.y-L*.5],[p.x-L*.08,p.y-L*.56],[p.x+L*.27,p.y-L*.45],[p.x+L*.55,p.y-L*.18],[p.x+L*.5,p.y+L*.03],[p.x-L*.28,p.y+L*.04]],true);
  return {pierna,pie,rotacion:p.giro*30};
}
function PerroOriginal({ animal, seleccion }) {
  const A=MODELO_PERRO;
  const piernas=PATAS_PERRO.map(p=>{
    const seleccionada=p.id===seleccion;
    const posicion={x:p.x,y:seleccionada?-13:0,giro:p.giro};
    return {...p,seleccionada,...geometriaPataPerro(p.tipo,posicion),xSuelo:p.x};
  });
  const cola=cintaP(A.cola,t=>A.colaAncho[0]+(A.colaAncho[1]-A.colaAncho[0])*t);
  const cuello=cintaP(A.cuello,t=>A.gordo[0]+(A.gordo[1]-A.gordo[0])*suaveP(t));
  const hocico=curvaP([
    [A.nariz[0]-3,A.nariz[1]+3],[A.nariz[0]-6,A.nariz[1]+11],
    [A.boca[1][0],A.boca[1][1]+6],[A.boca[2][0]-6,A.boca[2][1]+7],
    [A.boca[2][0]-2,A.boca[2][1]-5],[A.boca[1][0],A.boca[1][1]-9]
  ],true);
  return <g transform="translate(445 392) scale(1.28)">
    <defs>
      <linearGradient id="mirada-pelo-original" x1="0" y1="-246" x2="0" y2="2" gradientUnits="userSpaceOnUse">
        <stop stopColor={animal.luz}/><stop offset=".5" stopColor={animal.base}/><stop offset="1" stopColor={animal.sombra}/>
      </linearGradient>
      <radialGradient id="mirada-sombra-original"><stop stopColor="#4a2c1c" stopOpacity=".45"/><stop offset="1" stopColor="#4a2c1c" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="-16" cy="1" rx="185" ry="9" fill="url(#mirada-sombra-original)"/>
    {piernas.filter(p=>p.lejos).map(p=><g key={p.id}>
      <ellipse cx={p.xSuelo} cy="1" rx="14" ry="4" fill="#4a2c1c" opacity=".12"/>
      <path d={p.pierna} fill={animal.sombra}/>
      <path d={p.pie} fill={animal.sombra} transform={'rotate('+f1P(p.rotacion)+' '+f1P(p.xSuelo+MODELO_PERRO.pieLargo*.5)+' 0)'}/>
    </g>)}
    <path d={cola} fill="url(#mirada-pelo-original)"/>
    <path d={curvaP(A.lomo,true)} fill="url(#mirada-pelo-original)"/>
    <path d={cuello} fill="url(#mirada-pelo-original)"/>
    {piernas.filter(p=>!p.lejos).map(p=><motion.g key={p.id}
      animate={{y:p.seleccionada?-3:0}} transition={MUELLE}>
      <ellipse cx={p.xSuelo} cy="1" rx="14" ry="4" fill="#4a2c1c" opacity=".12"/>
      <path d={p.pierna} fill="url(#mirada-pelo-original)"/>
      <path d={p.pie} fill="#60442F" transform={'rotate('+f1P(p.rotacion)+' '+f1P(p.xSuelo+MODELO_PERRO.pieLargo*.5)+' '+f1P(p.seleccionada?-13:0)+')'}/>
    </motion.g>)}
    <g transform={'translate('+A.nuca[0]+' '+A.nuca[1]+')'}>
      <path d={curvaP(A.cabeza,true)} fill="url(#mirada-pelo-original)"/>
      <path d={hocico} fill={animal.claro} opacity=".48"/>
      <path d={curvaP(A.oreja,true)} fill={animal.sombra}/>
      <path d={curvaP(A.oreja.map(([x,y])=>[x+9,y-2]),true)} fill={animal.sombra} opacity=".9"/>
      <circle cx={A.ojo[0]} cy={A.ojo[1]} r={A.ojo[2]} fill="#1d1310"/>
      <circle cx={A.ojo[0]+A.ojo[2]*.3} cy={A.ojo[1]-A.ojo[2]*.35} r={A.ojo[2]*.3} fill="#FFF8EC"/>
      <circle cx={A.nariz[0]} cy={A.nariz[1]} r={A.nariz[2]} fill="#2a1b17"/>
      <path d={curvaP(A.boca)} fill="none" stroke="#3a231a" strokeWidth="1.8" strokeLinecap="round"/>
    </g>
    {seleccion && (()=>{const p=PATAS_PERRO.find(x=>x.id===seleccion);return <motion.g initial={{opacity:0,scale:.4}} animate={{opacity:1,scale:1}} transition={MUELLE}>
      <ellipse cx={p.x} cy="2" rx="22" ry="7" fill="#A54535" opacity=".46"/>
      <circle cx={p.x} cy="0" r="9" fill="#A54535" stroke="#FFF7E9" strokeWidth="2"/>
    </motion.g>;})()}
  </g>;
}

function Animal({ animal, seleccion, elegir }) {
  const perro = animal.id === 'perro';
  return <div className="mirada-figura">
    <svg className="mirada-dibujo" viewBox={perro ? "0 0 900 470" : "0 0 1000 560"}
      preserveAspectRatio="xMidYMid meet" role="img"
      aria-label={perro
        ? "El mismo perro mestizo de la portada, completo y de perfil. Toca una de sus cuatro patas."
        : 'Vista completa de un ' + animal.nombreMin + ' de perfil. Las cuatro patas se pueden seleccionar.'}>
      {perro ? <>
        <defs><linearGradient id="mirada-suelo-original" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#B4875D"/><stop offset="1" stopColor="#8B6343"/>
        </linearGradient></defs>
        <rect width="900" height="470" fill="#E3E5DA"/>
        <circle cx="770" cy="70" r="32" fill="#D3A34E"/>
        <path d="M0 178L90 126L158 151L260 63L346 150L430 98L534 161L635 75L729 158L812 111L900 150V264H0Z" fill="#78867E"/>
        <path d="M211 111L260 63L346 150L298 132L267 141L244 123Z M586 124L635 75L729 158L680 140L647 151L619 134Z" fill="#F2F1E8"/>
        <path d="M0 167H900V372H0Z" fill="#E9EAE0"/>
        <path d="M0 212Q180 207 360 212T900 210M40 247Q210 244 382 248" fill="none" stroke="#C8CDBF" strokeWidth="2" opacity=".55"/>
        <path d="M800 178H900V357H800Z" fill="#A54535"/>
        <path d="M818 178V357M844 178V357M870 178V357M896 178V357" stroke="#D3A34E" strokeWidth="10"/>
        <path d="M800 178H900" stroke="#62462F" strokeWidth="7"/>
        <path d="M0 372Q240 360 470 370T900 366V470H0Z" fill="url(#mirada-suelo-original)"/>
        <PerroOriginal animal={animal} seleccion={seleccion}/>
      </> : <>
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
            <path d={animal.cola} fill="url(#mirada-pelo)" stroke="none"/>
            {animal.patas.filter(p => !p.cerca).map(p =>
              <Pata key={p.id} animal={animal} pata={p} elegida={seleccion === p.id}/>)}
            <path d={animal.cuerpo} fill="url(#mirada-pelo)" stroke="none"/>
            <path d={animal.id === 'gato' ? 'M271 239Q410 182 570 219' : 'M286 278Q414 220 553 263'}
              fill="none" stroke={animal.claro} strokeWidth="15" strokeLinecap="round" opacity=".22"/>
            <path d={animal.cuello} fill="url(#mirada-pelo)" stroke="none"/>
            <path d={animal.oreja} fill={animal.sombra} stroke="none"/>
            <path d={animal.cabeza} fill="url(#mirada-pelo)" stroke="none"/>
            <path d={animal.hocico} fill={animal.claro} opacity=".76"/>
            <circle cx={animal.ojo[0]} cy={animal.ojo[1]} r="5.7" fill="#211B17"/>
            <circle cx={animal.ojo[0]-1.5} cy={animal.ojo[1]-2} r="1.8" fill="#FFF8EC"/>
            <ellipse cx={animal.nariz[0]} cy={animal.nariz[1]} rx="6.5" ry="5" fill="#33251D"/>
            <path d={animal.id === 'cuy' ? 'M807 296Q794 302 781 299' : 'M912 219Q893 233 877 231'}
              fill="none" stroke="#523725" strokeWidth="2.4" strokeLinecap="round"/>
            {animal.patas.filter(p => p.cerca).map(p =>
              <Pata key={p.id} animal={animal} pata={p} elegida={seleccion === p.id}/>)}
          </motion.g>
        </AnimatePresence>
      </>}
    </svg>
    <div className="mirada-zonas" role="group" aria-label="Selecciona una pata del animal">
      {(perro ? PATAS_PERRO : animal.patas).map(pata => <button key={pata.id} type="button" className={'mirada-zona' + (perro ? ' mirada-zona-' + pata.id : '')}
        style={perro
          ? { left: ((445 + pata.x * 1.28) / 9) + '%', top: ((392 + pata.y * 1.28) / 470 * 100) + '%' }
          : { left: (pata.pie[0] / 10) + '%', top: (pata.pie[1] / 5.6) + '%' }}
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
'.mirada-especies button[aria-pressed=true]:hover{background:#936744;border-color:#785338;color:#FFFDF8;box-shadow:0 5px 12px #62462F38}',
'.mirada-especies button[aria-pressed=true]{background:#785338;border-color:#5A3E29;color:#FFFDF8;box-shadow:inset 0 1px #FFFFFF55}',
'.mirada-especies button:focus-visible,.mirada-copiar:focus-visible{outline:3px solid #A54535;outline-offset:3px}',
'.mirada-respuesta{min-height:142px;padding:15px 0;border-top:1px solid #BDA889;border-bottom:1px solid #BDA889}',
'.mirada-respuesta h3{margin:0 0 7px;font:800 clamp(21px,2.4vw,27px)/1.04 "Archivo",sans-serif;letter-spacing:-.03em;text-wrap:balance}',
'.mirada-respuesta p{max-width:42ch;margin:0;color:#5D4A38;font-size:16px;line-height:1.36}',
'.mirada-copiar{width:100%;min-height:50px;padding:11px 16px;border:0;border-bottom:4px solid #4B3423;background:#785338;color:#FFFDF8;font:700 17px/1.1 "Alegreya Sans",sans-serif;cursor:pointer;box-shadow:inset 0 1px #fff7,0 5px 9px -6px #39271C;transition:background .16s,transform .16s,box-shadow .16s}',
'.mirada-copiar:hover:not(:disabled){background:#936744;box-shadow:inset 0 1px #fff7,0 8px 14px -6px #39271C}',
'.mirada-copiar:active:not(:disabled){transform:translateY(3px);border-bottom-width:1px;box-shadow:inset 0 1px #fff5}',
'.mirada-copiar:disabled{background:#B7AA98;border-color:#9D8F7B;color:#F6F1E6;cursor:not-allowed;opacity:.85;box-shadow:none}',
'.mirada-copiar:disabled:hover{background:#A99D8D;border-color:#8F826E;box-shadow:inset 0 1px #FFFFFF66}',
'.mirada-estado{grid-column:1/-1;min-height:0;margin:0;color:#52614F;font-size:15px;line-height:1.2}',
'.mirada-estado:empty{display:none}',
'.mirada-manual{grid-column:1/-1;display:block;width:100%;min-height:64px;padding:8px;border:1px solid #A58C6B;background:#FFFDF8;color:#29322E;font:16px/1.3 "Alegreya Sans",sans-serif;resize:vertical}',
'.mirada-cuidado{grid-column:1/-1;margin:0;padding-top:10px;border-top:1px solid #C6AD8D;color:#6B5A47;font-size:15px}',
'@media(max-width:760px){.especies{padding-block:50px!important}.mirada{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto auto;gap:12px;padding:13px}.mirada-cabecera{grid-column:1;display:block}.mirada-cabecera h2{font-size:clamp(32px,9vw,43px)}.mirada-sello{display:inline-block;margin-top:10px}.mirada-escena{grid-column:1;grid-row:2;width:100%;aspect-ratio:1000/560;max-height:none}.mirada-elecciones{grid-column:1;grid-row:3;gap:10px}.mirada-respuesta{min-height:0;padding:12px 0}.mirada-respuesta h3{font-size:23px}.mirada-copiar{width:100%}.mirada-cuidado{grid-column:1}.mirada-estado,.mirada-manual{grid-column:1}}',
'@media(max-width:380px){.mirada{padding:10px}.mirada-senal{max-width:68%;font-size:13px}.mirada-especies button{font-size:15px;padding-inline:5px}.mirada-respuesta p{font-size:15px}}',
'@media(prefers-reduced-motion:reduce){.mirada *{scroll-behavior:auto}.mirada-especies button,.mirada-copiar{transition:none}}',
'.mirada-escena:has(.mirada-dibujo[viewBox="0 0 900 470"]){aspect-ratio:900/470}',
'.mirada-zona-trasera-lejos,.mirada-zona-delantera-lejos{margin-left:-3%}',
'.mirada-zona-trasera-cerca,.mirada-zona-delantera-cerca{margin-left:3%}'
].join('\n');
