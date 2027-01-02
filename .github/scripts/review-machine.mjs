// Does it look made by an AI? Habits that the pages made here repeat and that professional sites, measured with this same
// function, do not. One or two can be a decision; from three on the page is recognised as generated.
// Measured on 2027-01-01: six professional sites gave 0 to 2; six pages made by ChatGPT or Claude gave 5 to 9.
//   reviewMachine(page) -> { tells: [...], machine: bool, line, numbers }
export const LIMIT = 3;

export function tells() {
  const W = innerWidth, H = innerHeight, T = document.documentElement.scrollHeight, screens = Math.max(1, T / H), px = e => parseFloat(getComputedStyle(e).fontSize);
  const see = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden"; };
  const all = [...document.body.querySelectorAll("*")].filter(e => !e.closest("svg *") && see(e)), text = e => e.innerText?.trim() ?? "";
  const photos = all.filter(e => e.offsetWidth >= 140 && e.offsetHeight >= 100 && ((e.tagName === "IMG" && !/\.svg|image\/svg/.test(e.currentSrc || e.src)) || e.tagName === "VIDEO" || /url\("?(?!"?data:)[^)]*\.(jpe?g|webp|png|avif)/i.test(getComputedStyle(e).backgroundImage)));
  const rgb = e => (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) ?? []).map(Number), solid = c => c.length && c[3] !== 0;
  const wide = all.filter(e => e.offsetWidth >= W * .96 && e.offsetHeight > 200 && e.offsetHeight < T * .7 && solid(rgb(e)));
  const white = ([r, g, b]) => Math.min(r, g, b) > 243, bands = new Set(wide.map(rgb).filter(c => !white(c)).map(c => c.slice(0, 3).map(v => Math.round(v / 6)).join()));
  // Cream, sand, beige: light, warm and faintly coloured.
  const cream = ([r, g, b]) => r > 205 && r > g && g > b && r - b > 12 && r - b < 90, base = rgb(document.body), creamArea = Math.min(1, (solid(base) && cream(base) ? T - wide.filter(e => !cream(rgb(e))).reduce((n, e) => n + e.offsetHeight, 0) : wide.filter(e => cream(rgb(e))).reduce((n, e) => n + e.offsetHeight, 0)) / T);
  const heads = [...document.querySelectorAll("h1,h2,h3")].filter(e => see(e) && text(e)), h2 = heads.filter(e => e.tagName === "H2").map(px).sort((a, b) => a - b), middle = h2[h2.length >> 1] ?? 0;
  const body = [...document.querySelectorAll("p,li,dd,td")].filter(see).map(px).sort((a, b) => a - b), read = body[body.length >> 1] ?? 16;
  const stops = heads.filter(e => /[.»]$/.test(text(e))).length, words = document.body.innerText.split(/\s+/).length / screens;
  const inside = new Set([...document.links].filter(a => a.pathname !== location.pathname && (a.protocol === "file:" || a.hostname === location.hostname)).map(a => a.pathname)).size;
  const groups = [...new Set(all.map(e => e.parentElement))].filter(p => p && [...p.children].filter(c => { const i = c.querySelector(":scope > svg, :scope > * > svg"); return i && see(i) && i.getBoundingClientRect().width <= 72 && !/^(A|BUTTON)$/.test(c.tagName) && !c.querySelector("a,button,input") && text(c) && text(c).split(/\s+/).length < 28; }).length >= 3 && !p.closest("footer,header,nav"));
  const tilted = all.filter(e => { const m = getComputedStyle(e).transform.match(/matrix\(([^)]+)\)/)?.[1].split(",").map(Number), r = getComputedStyle(e).rotate; const a = m ? Math.abs(Math.atan2(m[1], m[0]) * 57.3) : Math.abs(parseFloat(r) || 0); return a > .4 && a < 12 && e.offsetWidth > 120 && text(e); }).length;
  const grain = !!document.querySelector("feTurbulence") || all.some(e => /data:image\/svg[^)]*feTurbulence/i.test(getComputedStyle(e).backgroundImage));
  const labels = heads.filter(h => { const b = h.previousElementSibling; return b && see(b) && !/^(IMG|PICTURE|A|NAV|OL|UL|FIGURE)$/.test(b.tagName) && text(b) && text(b).split(/\s+/).length <= 5 && px(b) <= read && px(b) < px(h) * .6; }).length;
  const numbers = { pantallas: +screens.toFixed(1), fotos: photos.length, "palabras por pantalla": Math.round(words), "colores de franja": bands.size, "subtítulo": Math.round(middle), texto: Math.round(read), "títulos con punto": stops + " de " + heads.length, "otras páginas enlazadas": inside };
  const out = [], say = (is, what, fix) => is && out.push(what + ". " + fix);
  say(photos.length < screens / 2, `casi no hay fotos: ${photos.length} en ${numbers.pantallas} pantallas`, "Una web real enseña el lugar, el producto o el trabajo con 1 a 5 fotos por pantalla (FOTOS.md)");
  say(words < 90 && photos.length < screens * 2, `está vacía: ${Math.round(words)} palabras por pantalla y pocas fotos`, "Las reales dan de 100 a 300: datos, precios, duración, condiciones. Añade información, no frases");
  say(bands.size > 3, `va por franjas: ${bands.size} fondos de color distintos`, "Casi todo sobre blanco o un solo fondo; un color de franja, dos como mucho");
  say(middle > 44 || middle > read * 2.7, `todos los títulos gritan: subtítulos de ${Math.round(middle)} px con texto de ${Math.round(read)}`, "Subtítulos de 26 a 36 px. Grande solo el de la portada");
  say(stops >= 3 && stops > heads.length * .25, `${stops} de ${heads.length} títulos son frases cortas con punto final`, "Un título nombra lo que hay debajo: \"Qué incluye el precio\", sin punto");
  say(inside < 3, `solo lleva a ${inside} páginas más`, "Cada servicio, ruta o producto importante tiene su propia página");
  say(creamArea > .35, `el ${Math.round(creamArea * 100)} % es crema, arena o beige`, "Es la paleta que toda IA cree \"artesanal\". Blanco de verdad, y el color lo ponen las fotos y la marca");
  say(groups.length > 0, "hay una fila de dibujitos con un título corto", "Di el dato en una lista o tabla, o enseña la foto");
  say(tilted > 0 || grain, tilted ? "hay papeles o tarjetas torcidas" : "hay textura de papel o de pared hecha con ruido", "Es un decorado. Quítalo");
  say(labels > 2, `${labels} títulos llevan un rótulo pequeño encima`, "El título va solo");
  return { tells: out, numbers };
}

// Careless finishing that nobody decided: the browser's own margin around photographs, titles off the column, links glued together.
export function edges() {
  const W = innerWidth, out = [], see = e => e.offsetWidth > 1 && e.offsetHeight > 1 && !e.closest("header,nav") && getComputedStyle(e).visibility !== "hidden", text = e => e.innerText?.trim().slice(0, 40) ?? "", left = e => Math.round(e.getBoundingClientRect().left);
  const loose = [...document.querySelectorAll("main figure")].filter(e => see(e) && getComputedStyle(e).marginLeft === "40px" && getComputedStyle(e).marginRight === "40px");
  if (loose.length) out.push(`${loose.length} fotos están metidas 40 px hacia dentro y no cuadran con el texto: es el margen que el navegador pone a <figure>. Añade figure{margin:0}.`);
  const column = new Map(); for (const e of document.querySelectorAll("main h2")) if (see(e) && !e.closest("article,li,a") && left(e) < W * .2 && !/center/.test(getComputedStyle(e).textAlign)) column.set(left(e), (column.get(left(e)) ?? 0) + 1);
  const [most, times] = [...column].sort((a, b) => b[1] - a[1])[0] ?? [], h1 = document.querySelector("main h1");
  if (times >= 2 && W > 1000 && h1 && see(h1) && !/center/.test(getComputedStyle(h1).textAlign) && left(h1) < W * .3 && Math.abs(left(h1) - most) > 8) out.push(`El título principal empieza en ${left(h1)} px y los demás en ${most} px: todo sale de la misma línea.`);
  const links = [...document.querySelectorAll("a")].filter(e => e.offsetWidth > 1 && text(e));
  for (const [i, a] of links.entries()) { const b = links[i + 1]; if (!b || a.parentElement !== b.parentElement || a.querySelector("img") || b.querySelector("img")) continue;
    const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(), pad = parseFloat(getComputedStyle(a).paddingRight) + parseFloat(getComputedStyle(b).paddingLeft);
    if (Math.abs(r.top - q.top) < 4 && q.left - r.right < 3 && q.left >= r.left && pad < 4) { out.push(`Dos enlaces están pegados: "${text(a)}${text(b)}".`); break; } }
  return out;
}

export async function reviewMachine(page) {
  // Lazy photographs only take their size once they have been on screen.
  await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo({ top: y, behavior: "instant" }); await new Promise(next => setTimeout(next, 40)); } scrollTo({ top: 0, behavior: "instant" }); });
  const seen = await page.evaluate(tells), machine = seen.tells.length >= LIMIT;
  return { ...seen, machine, line: `Señales de página hecha por IA: ${seen.tells.length} de 10${machine ? ". SE NOTA: no se entrega" : ""}. (${Object.entries(seen.numbers).map(([name, value]) => name + " " + value).join(", ")})` };
}
