/**
 * Shared Unicode normalization and conservative Spanish/English token matching
 * for task-to-Skill routing. Matching is alias-based, not unrestricted substring
 * matching; ambiguous requests remain needs-review in the task planner.
 */
export function normalizeSkillText(value) {
  return String(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, " ");
}

const TOKEN_FAMILIES = [
  ["audit","auditoria","auditorias","auditar","audita","auditan","auditen","audite","revisar","revisa","revisan","revisando","revisado","revision","inspeccionar","inspecciona","inspeccionan","inspeccion","examinar","examina","review","critique","criticar","critica"],
  ["optimize","optimization","optimisation","optimizar","optimiza","optimizan","optimizando","optimizado","optimizadas","optimizados","optimizacion","optmizar","optmiza","optmizaar","rendimiento","performance","acelerar","agilizar"],
  ["fix","corregir","corrige","corrigen","corrigiendo","corregido","corregida","correccion","correcciones","repair","reparar","repara","reparacion","arreglar","arregla","ajustar","ajusta","solucionar","soluciona"],
  ["polish","pulir","pule","puliendo","pulido","pulidos","refinar","refina","refinando","perfeccionar","acabado"],
  ["test","testing","probar","prueba","pruebas","probando","verificar","verifica","verificacion","comprobar","comprueba","validar","valida"],
  ["animation","animacion","animaciones","motion","movimiento","movimientos","transicion","transiciones","canvas"],
  ["mobile","movil","moviles","celular","celulares","telefono","telefonos","phone","responsive","responsivo","responsiva"],
  ["visual","visualmente","diseno","disenar","interfaz","interfaces","ui","ux","frontend"],
  ["page","pagina","paginas","pantalla","pantallas","screen","screens"],
  ["module","modulo","modulos","seccion","secciones","section","sections","area","areas"],
  ["button","boton","botones","button","buttons"],
  ["application","aplicacion","aplicaciones","app","apps","website","web"],
  ["admin","admin","administracion","administrativo","administrativa","administrador","administradora","dashboard","panel"],
  ["security","seguridad","login","password","contrasena","contrasenas","autenticacion","auth","authorization","autorizacion","rls","permisos","permission","permissions","acceso","access"],
  ["interaction","interaccion","interacciones","interactuar","interactivo","interactiva","microinteraccion","microinteracciones"],
  ["navigation","navegacion","menu","menus","navigation"],
  ["results","resultado","resultados","voto","votos","votacion","votaciones","vote","votes"],
  ["documentation","documentacion","documentar","document","docs"],
  ["desktop","escritorio","desktop"],
  ["ios","ios","iphone"],
  ["android","android"],
  ["database","base","datos","database","postgres","supabase"],
  ["all","all","todos","todas","todo","toda","complete","completa","completo","completas","completos","integral","integrales","entire","global","globales"],
];
const TOKEN_LOOKUP = new Map();
for (const [canonical,...aliases] of TOKEN_FAMILIES) {
  for (const alias of [canonical,...aliases]) TOKEN_LOOKUP.set(alias,canonical);
}
const STOPWORDS = new Set([
  "a","al","de","del","el","la","las","lo","los","un","una","unos","unas","y","e","en","por","para","con","sin","sobre",
  "the","an","and","or","of","to","in","on","for","with","from","your","my"
]);

function editDistanceAtMostOne(left,right) {
  if (Math.abs(left.length-right.length)>1) return false;
  let i=0,j=0,edits=0;
  while(i<left.length&&j<right.length) {
    if(left[i]===right[j]) { i++; j++; continue; }
    if(++edits>1) return false;
    if(left.length>right.length) i++;
    else if(right.length>left.length) j++;
    else { i++; j++; }
  }
  if(i<left.length||j<right.length) edits++;
  return edits<=1;
}

export function canonicalizeSkillToken(value) {
  // Collapse accidental elongated letters ("optmizaaaar" -> "optmizar")
  // before applying the explicit typo/inflection dictionary.
  const token=normalizeSkillText(value).replace(/(.)\1{2,}/gu,"$1");
  if(TOKEN_LOOKUP.has(token)) return TOKEN_LOOKUP.get(token);
  const singularCandidates=[];
  if(token.length>5&&token.endsWith("es")) singularCandidates.push(token.slice(0,-2),token.slice(0,-1));
  if(token.length>4&&token.endsWith("s")) singularCandidates.push(token.slice(0,-1));
  for(const candidate of singularCandidates) if(TOKEN_LOOKUP.has(candidate)) return TOKEN_LOOKUP.get(candidate);
  // Permit a single typo only for long dictionary entries; short UI/security terms
  // always require exact canonical matches.
  if(token.length>=7) {
    for(const [alias,canonical] of TOKEN_LOOKUP) {
      if(alias.length>=7&&editDistanceAtMostOne(token,alias)) return canonical;
    }
  }
  return token;
}

export function canonicalSkillWords(words) {
  return new Set([...words].map(canonicalizeSkillToken));
}

export function skillTriggerMatches(normalizedTask, words, trigger) {
  const value=normalizeSkillText(trigger);
  // Multi-word phrases can match contiguously; one-word triggers must match
  // complete normalized tokens so "build" cannot satisfy the short trigger "ui".
  if(value.includes(" ")&&normalizedTask.includes(value)) return true;
  const tokens=value.split(/[^a-z0-9]+/u).filter(token=>token&&!STOPWORDS.has(token));
  if(!tokens.length) return false;
  const canonicalWords=canonicalSkillWords(words);
  return tokens.every(token=>canonicalWords.has(canonicalizeSkillToken(token)));
}

export function canonicalWordsContain(words,...terms) {
  const canonicalWords=canonicalSkillWords(words);
  return terms.some(term=>canonicalWords.has(canonicalizeSkillToken(term)));
}
