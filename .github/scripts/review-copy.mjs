// Reads a rendered page as a customer would and reports wording that does not help to buy. Warnings to judge, never CI failures.

const VAGUE = /^(ver|leer|saber|conocer?|conoce|descubre|descubrir) m[aá]s$|^(m[aá]s informaci[oó]n|cont[aá]ctanos|contacto|empezar|empieza|comenzar|comienza)( (ahora|ya|hoy))?$|^(haz |haga )?clic(k)? aqu[ií]$|^(aqu[ií]|enviar|explorar|descubrir)$/i;
const SELF = /\b(aqu[ií] (ver[aá]s|encontrar[aá]s|puedes ver)|en esta (p[aá]gina|secci[oó]n|web)|est[aá]n? expresad[oa]s en|pendientes? de confirmaci[oó]n|cuando el n[uú]mero est[eé] habilitado)\b/gi;
const EMPTY = /\b(atenci[oó]n personalizada|amplia experiencia|(la )?m[aá]xima calidad|calidad (garantizada|premium)|comprometid[oa]s con|nos apasiona|adaptad[oa]s? a tus necesidades|soluciones? (a medida|innovadoras?)|(todav[ií]a|a[uú]n) m[aá]s especial(es)?|cada (pieza|momento|celebraci[oó]n|cliente) (cuenta|importa|es [uú]nic[oa]|tiene su propi[oa] \w+)|funcionando correctamente|dej[ae] (todo )?en nuestras manos|inolvidables?|experiencias? [uú]nicas?)(?!\p{L})/giu;
const BOAST = /\b(l[ií]der(es)? (en|del)|n[uú]mero (1|uno) en|l[oa]s mejores|el mejor|la mejor|100 ?% (garantizado|satisfacci[oó]n|segur[oa])|(miles|cientos) de (clientes|personas|familias)|clientes (satisfechos|felices))(?!\p{L})/giu;
const MONEY = /(S\/|US\$|\$|€)\s?\[?\d|\d\s?(€|soles|pesos|euros|d[oó]lares)\b|\[[^\]]*(PRECIO|COSTO|TARIFA)[^\]]*\]|\b(gratis|gratuit[oa]|sin costo|entrada libre)\b/i;
const SMALL = new Set("a al ante aun aunque como con cual cuando de del desde donde el ella en entre es esta este esto hasta la las le lo los mas me mi muy no nos o para pero por que se ser si sin sobre son su sus te tu tus un una uno y ya".split(" "));

const plain = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const unique = (text, pattern) => [...new Set((text.match(pattern) || []).map(found => found.toLowerCase()))];
const quote = list => list.slice(0, 4).map(text => '"' + text + '"').join(", ") + (list.length > 4 ? " y " + (list.length - 4) + " más" : "");

// Longest wording of four or more words, with at least two that mean something, used in three or more different places.
function repeated(blocks) {
  const places = new Map();
  blocks.forEach((block, index) => {
    const shown = block.replace(/\[[^\]]*\]/g, " 0 ").toLowerCase().match(/[\p{L}\d]+/gu) || [], words = shown.map(plain);
    for (let size = 4; size <= 8; size++) for (let i = 0; i + size <= words.length; i++) {
      const run = words.slice(i, i + size);
      if (SMALL.has(run[0]) || SMALL.has(run[size - 1]) || run.filter(word => !SMALL.has(word) && /[a-zñ]{2}/.test(word)).length < 2) continue;
      const key = run.join(" ");
      if (!places.has(key)) places.set(key, { text: shown.slice(i, i + size).join(" "), where: new Set() });
      places.get(key).where.add(index);
    }
  });
  const often = [...places].filter(([, { where }]) => where.size > 2).sort((a, b) => b[0].length - a[0].length);
  return often.filter(([key], i) => !often.slice(0, i).some(([longer]) => longer.includes(key))).map(([, { text, where }]) => text + " (" + where.size + " veces)");
}

export function copyWarnings({ headings, buttons, blocks }) {
  const warnings = [], all = [...headings, ...blocks], text = all.join("\n");
  const vague = [...new Set(buttons.filter(label => VAGUE.test(label)))];
  if (vague.length) warnings.push("Botones que no dicen qué pasa al pulsar: " + quote(vague) + ".");
  const self = unique(text, SELF);
  if (self.length) warnings.push("La página habla de sí misma o del encargo, no del cliente: " + quote(self) + ".");
  const empty = unique(text, EMPTY);
  if (empty.length) warnings.push("Relleno que no se puede comprobar: " + quote(empty) + ". Pon un dato o borra la frase.");
  const boast = unique(text, BOAST);
  if (boast.length) warnings.push("Elogios que necesitan prueba en la ficha: " + quote(boast) + ".");
  const again = repeated(all);
  if (again.length) warnings.push("Dices lo mismo en tres sitios o más: " + quote(again) + ". Dilo una vez, donde haga falta.");
  const long = blocks.filter(block => block.split(/\s+/).length > 60);
  if (long.length) warnings.push("Párrafos de más de 60 palabras: " + quote(long.map(block => block.slice(0, 40) + "…")) + ".");
  if (blocks.length > 4 && !MONEY.test(text)) warnings.push("No aparece ningún precio, ni [PRECIO]. Es de lo primero que se pregunta: pídelo al dueño o explica de qué depende.");
  return warnings;
}

export async function readCopy(page) {
  return page.evaluate(() => {
    const seen = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden"; };
    const said = e => (e.innerText || "").trim().replace(/\s+/g, " ");
    const list = selector => [...document.body.querySelectorAll(selector)].filter(e => seen(e) && said(e));
    const action = e => e.matches("button,[role=button],input[type=submit]") || /wa\.me|whatsapp|^(tel|mailto):/i.test(e.getAttribute("href") || "") || parseFloat(getComputedStyle(e).paddingLeft) >= 8 && !e.closest("nav");
    return {
      headings: list("h1,h2,h3").map(said),
      buttons: [...new Set(list("a[href],button,[role=button]").filter(action).map(said).filter(label => /\p{L}{2}/u.test(label)))],
      blocks: list("p,li,dd,blockquote,figcaption").filter(e => !e.querySelector("p,li,h1,h2,h3") && !e.closest("nav") && !(e.children.length === 1 && e.firstElementChild.matches("a,button") && said(e) === said(e.firstElementChild))).map(said)
    };
  });
}

// What someone in a hurry reads. Printed so ChatGPT can judge it without the design around it.
export const skim = ({ headings, buttons }) => ["Solo títulos y botones. ¿Se entiende qué venden, cuánto cuesta y qué hacer?", ...headings.map(text => "- " + text), "Botones: " + (buttons.join(" · ") || "ninguno")];
