// Measures signs of a generic design on a rendered page. These are warnings for the designer to judge, never CI failures.
import { missingPaint, reviewDrawing } from "./review-drawing.mjs";

// Runs in the browser.
function inspect() {
  const warnings = [];
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden"; };
  const short = e => '"' + (e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 50) + '"';
  const rgb = value => (value.match(/[\d.]+/g) || []).map(Number);
  const all = [...document.body.querySelectorAll("*")].filter(visible);
  const heads = all.filter(e => /^H[12]$/.test(e.tagName));

  const purple = all.find(e => (getComputedStyle(e).backgroundImage.match(/rgba?\([^)]+\)/g) || []).filter(c => { const [r, g, b] = rgb(c); return b > 150 && b - g > 70 && r > 60; }).length);
  if (purple) warnings.push("Hay un degradado morado o índigo, la señal más típica de página hecha con IA.");
  if (all.some(e => getComputedStyle(e).webkitBackgroundClip === "text" && getComputedStyle(e).backgroundImage !== "none")) warnings.push("Hay letras rellenas con degradado.");

  for (const h of heads) {
    const label = h.previousElementSibling;
    if (label && visible(label) && !label.children.length && label.innerText.trim().length < 45 && parseFloat(getComputedStyle(label).fontSize) < parseFloat(getComputedStyle(h).fontSize) / 2) { warnings.push("Rótulo pequeño encima de un título: " + short(label) + "."); break; }
  }
  const painted = heads.find(h => [...h.querySelectorAll("span,em,strong,mark")].some(s => s.innerText.trim() && s.innerText.trim() !== h.innerText.trim() && getComputedStyle(s).color !== getComputedStyle(h).color));
  if (painted) warnings.push("Una parte del título va en otro color: " + short(painted) + ".");
  if (heads.length > 3 && heads.filter(h => getComputedStyle(h).textAlign === "center").length / heads.length > .7) warnings.push("Casi todos los títulos están centrados.");

  const rows = new Set();
  for (const parent of all) {
    const cards = [...parent.children].filter(c => { const s = getComputedStyle(c); return visible(c) && parseFloat(s.borderTopLeftRadius) > 3 && (s.boxShadow !== "none" || parseFloat(s.borderTopWidth) > 0 || rgb(s.backgroundColor)[3] !== 0) && c.querySelector("h2,h3,h4") && c.querySelector("p"); });
    if (cards.length < 3) continue;
    const [first] = cards, a = first.getBoundingClientRect();
    if (cards.every(c => { const r = c.getBoundingClientRect(); return Math.abs(r.width - a.width) < 3 && Math.abs(r.top - a.top) < 3; })) rows.add(cards.length);
  }
  for (const count of rows) warnings.push("Fila de " + count + " tarjetas iguales.");

  const drawings = all.filter(e => e.tagName === "svg" && e.getBoundingClientRect().width > 140);
  const shape = svg => { const count = {}; svg.querySelectorAll("*").forEach(n => { const k = n.tagName + (n.getAttribute("fill") || ""); count[k] = (count[k] || 0) + 1; }); return count; };
  for (let i = 0; i < drawings.length; i++) for (let j = i + 1; j < drawings.length; j++) {
    const a = shape(drawings[i]), b = shape(drawings[j]), keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    let same = 0, total = 0;
    for (const k of keys) { same += Math.min(a[k] || 0, b[k] || 0); total += Math.max(a[k] || 0, b[k] || 0); }
    if (total > 5 && same / total > .6) { warnings.push("Dos dibujos grandes son casi iguales; enseña algo distinto en cada uno."); i = j = drawings.length; }
  }
  const words = all.filter(e => e.tagName === "text" && e.textContent.trim());
  const name = e => '"' + e.textContent.trim().slice(0, 30) + '"';
  const tiny = words.filter(e => parseFloat(getComputedStyle(e).fontSize) * (e.getScreenCTM()?.d ?? 1) < 11.5);
  if (tiny.length) warnings.push("Palabras ilegibles dentro de un dibujo a " + innerWidth + " px: " + tiny.slice(0, 4).map(name).join(", ") + ". Sácalas del SVG o agrándalas.");
  // A thick line or edge that crosses the middle of a word.
  const crossed = words.filter(e => {
    const r = e.getBoundingClientRect(), dx = r.width * .05, dy = r.height * .25;
    return [...e.ownerSVGElement.querySelectorAll("path,line,polyline,polygon,rect,circle")].some(shape => {
      const s = getComputedStyle(shape), m = shape.getScreenCTM();
      if (s.stroke === "none" || s.visibility === "hidden" || !shape.getClientRects().length || !m || parseFloat(s.strokeWidth) * m.a < 1.5 || parseFloat(s.opacity) < .4) return false;
      const length = shape.getTotalLength(), steps = Math.min(400, Math.ceil(length * m.a / 2));
      for (let i = 0; i <= steps; i++) { const q = shape.getPointAtLength(length * i / steps).matrixTransform(m); if (q.x > r.left + dx && q.x < r.right - dx && q.y > r.top + dy && q.y < r.bottom - dy) return true; }
      return false;
    });
  });
  if (crossed.length) warnings.push("Una línea del dibujo tacha estas palabras: " + [...new Set(crossed.map(name))].join(", ") + ".");
  const family = heads[0] && getComputedStyle(heads[0]).fontFamily.split(",")[0].replace(/["']/g, "").trim();
  if (/^(Inter|Poppins|Montserrat|Roboto|Space Grotesk|Playfair Display|Fraunces|Cormorant.*|Instrument Serif|Arial|system-ui|sans-serif|serif)$/i.test(family || "")) warnings.push("Los títulos usan " + family + ", una letra que sale por costumbre. Di qué tiene que ver con el negocio o cámbiala.");
  if (all.filter(e => (getComputedStyle(e).backdropFilter || "none") !== "none").length > 1) warnings.push("Hay varios paneles de vidrio esmerilado.");
  if (all.some(e => /blur\((\d\d|\d{3})/.test(getComputedStyle(e).filter) && e.getBoundingClientRect().width > 120)) warnings.push("Hay manchas de color borrosas de fondo.");
  const glow = all.filter(e => { const s = getComputedStyle(e).boxShadow, c = rgb(s.match(/rgba?\([^)]+\)/)?.[0] || ""); return c.length > 2 && Math.max(...c.slice(0, 3)) > 120 && Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3)) > 80; });
  if (glow.length > 1) warnings.push("Hay brillos de color alrededor de botones o tarjetas.");
  const edged = all.filter(e => { const s = getComputedStyle(e), side = parseFloat(s.borderLeftWidth); return side >= 3 && parseFloat(s.borderRightWidth) < 1 && parseFloat(s.borderTopWidth) < 1 && e.innerText?.trim().length > 20 && e.tagName !== "BLOCKQUOTE"; });
  if (edged.length > 2) warnings.push("Hay " + edged.length + " bloques con raya de color a un lado.");
  const metrics = all.filter(e => !e.children.length && parseFloat(getComputedStyle(e).fontSize) >= 28 && /^(\+\s?)?\d[\d.,]*\s?(\+|%|k|años|mil)\s?\+?$/i.test((e.innerText || "").trim()));
  if (metrics.length > 1) warnings.push("Fila de cifras grandes (" + metrics.slice(0, 3).map(e => e.innerText.trim()).join(", ") + "). ¿Las dio el dueño?");
  for (const parent of all) {
    const trio = [...parent.children].filter(c => visible(c) && c.querySelector("h2,h3,h4") && c.querySelector("p") && [...c.querySelectorAll("svg,img,i")].some(i => { const w = i.getBoundingClientRect().width; return w > 12 && w < 80; }));
    if (trio.length > 2) { warnings.push("Icono, título y texto repetido " + trio.length + " veces."); break; }
  }
  const pictures = all.filter(e => /^(svg|IMG|CANVAS|VIDEO)$/.test(e.tagName)).map(e => e.getBoundingClientRect()).filter(r => r.width > 180 && r.height > 140 && r.width < innerWidth * .95);
  const sticker = all.find(e => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), said = e.innerText?.trim() ?? "";
    return s.position === "absolute" && rgb(s.backgroundColor)[3] !== 0 && said.length > 3 && said.length < 90 && !e.matches("a,button,figcaption") && !e.querySelector("a,button,input") && pictures.some(p => r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top && r.width < p.width);
  });
  if (sticker) warnings.push("Etiqueta de adorno encima de un dibujo: " + short(sticker) + ".");
  const text = document.body.innerText;
  const lines = text.split("\n").map(l => l.trim().toLowerCase()).filter(l => /[a-záéíóúñ]{4}/.test(l) && l.length < 60), twice = [...new Set(lines.filter((l, i) => lines.indexOf(l) !== i))];
  if (twice.length > 3) warnings.push("La misma lista aparece dos veces (" + twice.slice(0, 3).join(", ") + "…). Únela: que se elija en el mismo sitio donde se lee.");
  const cliche = text.match(/calidad y compromiso|descubre (la|el|nuestr)|eleva tu|transforma tu|vive la experiencia|a tu medida|pasi[oó]n por|tu mejor opci[oó]n|experiencia [uú]nica|siguiente nivel|soluciones integrales|bienvenid[oa]s? a|hecho con (amor|pasi[oó]n)|en buenas manos|cada detalle (cuenta|importa)|momentos? (dulces|especiales|inolvidables)/gi);
  if (cliche) warnings.push("Frases que sirven para cualquier negocio: " + [...new Set(cliche.map(c => c.toLowerCase()))].join(", ") + ".");
  const formula = text.match(/\bno (es|se trata de|vendemos|hacemos) (solo |sólo )?[^.\n]{3,50}[,.;:] (es|son|sino|vendemos|hacemos|creamos) /i);
  if (formula) warnings.push('Frase con molde de IA ("no es X, es Y"): "' + formula[0].trim().slice(0, 60) + '…".');
  if ((text.match(/ — /g) || []).length > 2) warnings.push("Hay muchas rayas largas ( — ) en los textos; usa puntos y comas.");
  if ((text.match(/(^|\n)\s*0[1-9]\s*(\n|$)/g) || []).length > 2) warnings.push("Hay una lista numerada 01, 02, 03; déjala solo si son pasos.");

  const area = {};
  for (const e of all) { const c = getComputedStyle(e).backgroundColor, [, , , alpha] = rgb(c); if (alpha === 0) continue; const r = e.getBoundingClientRect(); area[c] = (area[c] || 0) + r.width * r.height; }
  const title = heads[0] && getComputedStyle(heads[0]).fontFamily.split(",")[0].replace(/["']/g, "").trim();
  // Where the biggest picture of the first screen sits relative to the title.
  const h1 = heads.find(h => h.tagName === "H1")?.getBoundingClientRect();
  const picture = all.filter(e => /^(svg|IMG|CANVAS|VIDEO|PICTURE)$/.test(e.tagName)).map(e => e.getBoundingClientRect()).filter(r => r.width > 240 && r.height > 160 && r.top < innerHeight * .8).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  const split = h1 && picture && (picture.left > h1.left + h1.width * .6 ? "el titular a la izquierda y el dibujo a la derecha" : picture.right < h1.right - h1.width * .6 ? "el dibujo a la izquierda y el titular a la derecha" : null);
  return { warnings, look: { split, title, colors: Object.entries(area).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([c]) => rgb(c).slice(0, 3)) } };
}

export async function inspectPage(page) { return page.evaluate(inspect); }

// Two different texts printed on the same spot, at any of these widths.
export async function collidingText(page) {
  const view = await page.context().browser().newPage(), found = new Map();
  try {
    await view.goto(page.url());
    for (const width of [360, 768, 1024, 1200, 1280, 1440]) {
      await view.setViewportSize({ width, height: 800 }); await view.waitForTimeout(250);
      for (const pair of await view.evaluate(() => {
        const words = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = [];
        for (let node; (node = walk.nextNode());) {
          const e = node.parentElement, text = node.data.trim(); if (!text || e.closest("script,style,noscript,template,[aria-hidden=true]") || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
          const range = document.createRange(); range.selectNodeContents(node); const size = parseFloat(getComputedStyle(e).fontSize);
          let box = e; while (box && box !== document.body && !(rgba => rgba[3] !== 0 && rgba.length)((getComputedStyle(box).backgroundColor.match(/[\d.]+/g) ?? []).map(Number))) box = box.parentElement;
          const edge = box && box !== document.body ? box.getBoundingClientRect() : null;
          for (const r of range.getClientRects()) { if (edge && r.width > 4 && edge.right > 0 && (r.right > edge.right + 4 || r.left < edge.left - 4) && getComputedStyle(box).overflow === "visible") out.push('"' + text.slice(0, 30) + '" y el borde de su caja'); const trim = Math.max(0, (r.height - size * .8) / 2); if (r.width > 4) words.push({ node, text: text.slice(0, 30), l: r.left, r: r.right, t: r.top + trim, b: r.bottom - trim }); }
        }
        for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i], b = words[j]; if (a.node === b.node) continue; const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (w > 3 && h > 3 && w * h > .12 * Math.min((a.r - a.l) * (a.b - a.t), (b.r - b.l) * (b.b - b.t))) out.push('"' + a.text + '" y "' + b.text + '"'); }
        return out;
      })) if (!found.has(pair)) found.set(pair, width);
    }
  } finally { await view.close(); }
  return found.size ? ["Estos textos se pisan o se salen: " + [...found].slice(0, 4).map(([pair, width]) => pair + " a " + width + " px").join("; ") + ". Dales sitio propio o baja el tamaño."] : [];
}

// Words placed on top of a drawing or a photo: the real pixels behind them are compared with their colour. First screen only.
export async function lostText(page) {
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  const words = await page.evaluate(() => {
    const pictures = [...document.querySelectorAll("svg,img,canvas")].map(e => e.getBoundingClientRect()).filter(r => r.width > 200 && r.height > 120), found = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode());) {
      const e = node.parentElement, text = node.data.trim(); if (text.length < 2 || e.closest("svg,script,style,noscript")) continue;
      const style = getComputedStyle(e); if (style.visibility === "hidden" || +style.opacity < .1) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      for (const r of range.getClientRects()) if (r.width > 8 && r.height > 6 && r.bottom < innerHeight && r.top > 0 && r.left >= 0 && r.right <= innerWidth && pictures.some(p => r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top)) found.push({ text: text.slice(0, 40), color: style.color.match(/[\d.]+/g).slice(0, 3).map(Number), box: [r.left, r.top, r.width, r.height].map(Math.round) });
    }
    return found;
  });
  if (!words.length) return [];
  const hide = await page.addStyleTag({ content: "body :not(svg):not(svg *){color:transparent!important;text-shadow:none!important;transition:none!important}" });
  const image = (await page.screenshot()).toString("base64"); await hide.evaluate(e => e.remove());
  const view = await page.context().browser().newPage();
  try {
    return await view.evaluate(async ([data, words]) => {
      const img = new Image(); img.src = "data:image/png;base64," + data; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      const light = rgb => { const [r, green, b] = rgb.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * green + .0722 * b; }, lost = new Set();
      for (const { text, color, box: [x, y, w, h] } of words) {
        const px = g.getImageData(x, y, Math.max(1, w), Math.max(1, h)).data, own = light(color); let bad = 0, n = 0;
        for (let i = 0; i < px.length; i += 12) { const behind = light([px[i], px[i + 1], px[i + 2]]); n++; if ((Math.max(own, behind) + .05) / (Math.min(own, behind) + .05) < 2.2) bad++; }
        if (bad / n > .2) lost.add(text);
      }
      return lost.size ? ["No se leen encima del dibujo o de la foto: " + [...lost].slice(0, 5).map(t => '"' + t + '"').join(", ") + ". Sácalos fuera o pon debajo una zona lisa."] : [];
    }, [image, words]);
  } finally { await view.close(); }
}

// The three first screens a person chooses from, side by side: computer above, phone below.
export async function captureCovers(browser, urls, file) {
  const rows = [], seen = [];
  for (const [width, height, shown] of [[1280, 800, 480], [360, 740, 220]]) for (const url of urls) {
    const page = await browser.newPage({ viewport: { width, height } });
    try { await page.goto(url); await page.waitForTimeout(1500); rows.push([shown, (await page.screenshot()).toString("base64")]); if (width === 1280) seen.push({ lost: await lostText(page),  ...await page.evaluate(readCover), drawing: [...await missingPaint(page), ...await reviewDrawing(page)] }); } finally { await page.close(); }
  }
  const view = await browser.newPage({ viewport: { width: 1500, height: 400 } });
  try {
    await view.setContent("<body style='margin:0;padding:12px;background:#777;display:grid;grid-template-columns:repeat(" + urls.length + ",480px);gap:12px;justify-items:center;width:max-content;font:700 22px sans-serif;color:#fff'>" + urls.map((_, i) => "<div>" + "ABC"[i] + "</div>").join("") + rows.map(([shown, data]) => "<img style='width:" + shown + "px' src='data:image/png;base64," + data + "'>").join(""));
    await view.locator("body").screenshot({ path: file });
    const colors = await view.evaluate(count => [...document.images].slice(0, count).map(img => {
      const c = document.createElement("canvas"); c.width = 160; c.height = 100;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, 160, 100);
      const px = g.getImageData(0, 0, 160, 100).data, groups = new Map();
      for (let i = 0; i < px.length; i += 4) { const key = [px[i], px[i + 1], px[i + 2]].map(v => v >> 4).join(); const group = groups.get(key) || [0, 0, 0, 0]; group[0]++; for (const k of [0, 1, 2]) group[k + 1] += px[i + k]; groups.set(key, group); }
      const [n, r, green, b] = [...groups.values()].sort((a, b) => b[0] - a[0])[0]; return [r / n, green / n, b / n];
    }), urls.length);
    return coverProblems(seen.map((cover, i) => ({ ...cover, color: colors[i], name: "ABC"[i] })));
  } finally { await view.close(); }
}
// The person approved one first screen; the finished page has to open with that same colour and that same lettering.
export async function brokenPromise(browser, chosen, built) {
  const looks = [];
  for (const url of [chosen, built]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await page.goto(url); await page.waitForTimeout(1000); const { font } = await page.evaluate(readCover), shown = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll("svg,img,canvas")].filter(e => !e.parentElement.closest("svg")).map(e => { const r = e.getBoundingClientRect(); return Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / (innerWidth * innerHeight); }))), image = (await page.screenshot()).toString("base64");
      await page.goto("about:blank");
      looks.push({ font, shown, color: await page.evaluate(async data => {
        const img = new Image(); img.src = "data:image/png;base64," + data; await img.decode(); const c = document.createElement("canvas"); c.width = 160; c.height = 100; const g = c.getContext("2d"); g.drawImage(img, 0, 0, 160, 100);
        const px = g.getImageData(0, 0, 160, 100).data, groups = new Map(); for (let i = 0; i < px.length; i += 4) { const k = [px[i], px[i + 1], px[i + 2]].map(v => v >> 4).join(), q = groups.get(k) || [0, 0, 0, 0]; q[0]++; for (const j of [0, 1, 2]) q[j + 1] += px[i + j]; groups.set(k, q); }
        const [n, r, green, b] = [...groups.values()].sort((x, y) => y[0] - x[0])[0]; return [r, green, b].map(v => Math.round(v / n));
      }, image) });
    } finally { await page.close(); }
  }
  const [a, b] = looks, hex = c => "#" + c.map(v => v.toString(16).padStart(2, "0")).join(""), out = [];
  if (Math.hypot(...a.color.map((v, i) => v - b.color[i])) > 60) out.push("La persona eligió una portada donde manda " + hex(a.color) + " y la página abre con " + hex(b.color) + ". Vuelve al color que aprobó.");
  if (a.font && a.font !== b.font) out.push("La portada que eligió lleva el título en " + a.font + " y la página en " + b.font + ". Vuelve a la letra que aprobó.");
  if (a.shown > .15 && b.shown < a.shown * .6) out.push("En la portada que eligió el dibujo ocupaba el " + Math.round(a.shown * 100) + " % de la primera pantalla y en la página solo se ve el " + Math.round(b.shown * 100) + " % sin bajar. Súbelo: es lo que la convenció.");
  return out;
}
function readCover() {
  let title = null, size = 0;
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("svg") || ![...el.childNodes].some(n => n.nodeType === 3 && n.data.trim().length > 2)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize), box = el.getBoundingClientRect();
    if (px > size && box.width && box.top < innerHeight) { size = px; title = el; }
  }
  if (!title) return { font: "", covered: false };
  const range = document.createRange(); range.selectNodeContents(title);
  const a = range.getBoundingClientRect();
  const covered = [...document.querySelectorAll("svg, img, canvas")].some(el => {
    const b = el.getBoundingClientRect(), area = b.width * b.height;
    if (!area || area > innerWidth * innerHeight * .7) return false;
    return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) / area > .2;
  });
  return { font: getComputedStyle(title).fontFamily.split(",")[0].replace(/["']/g, "").trim().toLowerCase(), covered };
}
// The person chooses between three covers, so they must be three ideas, not one repainted.
export function coverProblems(covers) {
  const problems = [], pairs = covers.flatMap((a, i) => covers.slice(i + 1).map(b => [a, b]));
  const names = list => list.map(([a, b]) => a.name + " y " + b.name).join(", ");
  const font = pairs.filter(([a, b]) => a.font && a.font === b.font), color = pairs.filter(([a, b]) => Math.hypot(...a.color.map((v, i) => v - b.color[i])) < 45);
  if (font.length) problems.push("Misma letra de títulos en " + names(font) + ". Cada portada tira su propio dado y usa otra letra.");
  if (color.length) problems.push("Casi el mismo color dominante en " + names(color) + ". Cambia el color, no solo el dibujo.");
  for (const cover of covers) if (cover.covered) problems.push("En " + cover.name + " el titular tapa el dibujo y ninguno se lee bien. Dale a cada uno su sitio.");
  for (const cover of covers) for (const note of cover.lost ?? []) problems.push("En " + cover.name + ": " + note);
  for (const cover of covers) for (const note of cover.drawing ?? []) if (/no existe|pegatina|icono agrandado|no tiene lado de luz|alambres/.test(note)) problems.push("En " + cover.name + ": " + note);
  return problems;
}

// The page promises its dominant colour in <meta name="direccion" content="dominante:#123B43">. Returns the share of the
// first screen that really has it, or null when the page promises nothing. Small text and drawings count as what they are.
export async function dominantShare(page) {
  const promised = await page.evaluate(() => document.querySelector("meta[name=direccion]")?.content.match(/dominante:\s*#([0-9a-f]{6})/i)?.[1]);
  if (!promised) return null;
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  const image = (await page.screenshot()).toString("base64");
  const view = await page.context().browser().newPage();
  try {
    return await view.evaluate(async ([data, hex]) => {
      const img = new Image(); img.src = "data:image/png;base64," + data; await img.decode();
      const c = document.createElement("canvas"); c.width = 160; c.height = Math.round(160 * img.height / img.width);
      const g = c.getContext("2d"); g.drawImage(img, 0, 0, c.width, c.height);
      const want = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)), px = g.getImageData(0, 0, c.width, c.height).data; let hit = 0;
      for (let i = 0; i < px.length; i += 4) if (Math.hypot(px[i] - want[0], px[i + 1] - want[1], px[i + 2] - want[2]) < 45) hit++;
      return hit / (px.length / 4);
    }, [image, promised]);
  } finally { await view.close(); }
}

// A first screen divided the same way as two or more other pages.
export function repeatedOpenings(looks) {
  const result = new Map();
  for (const [name, { split }] of looks) {
    const others = [...looks].filter(([other, look]) => other !== name && split && look.split === split).map(([other]) => other);
    if (others.length > 1) result.set(name, split);
  }
  return result;
}

// Crops for judging with the eyes: the page screen by screen.
export async function captureDetails(page, base) {
  const { width, height } = page.viewportSize(), total = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), height * 12);
  const sheet = async (images, file, size) => {
    const view = await page.context().browser().newPage();
    try {
      await view.setViewportSize({ width: 1500, height: 400 });
      await view.setContent("<body style='margin:0;padding:12px;background:#777;display:flex;flex-wrap:wrap;gap:12px;width:max-content;max-width:1476px'>" + images.map(data => "<img style='" + size + "' src='data:image/png;base64," + data.toString("base64") + "'>").join(""));
      await view.locator("body").screenshot({ path: file });
    } finally { await view.close(); }
  };
  const screens = [];
  for (let y = 0; y < total; y += height) { await page.evaluate(top => scrollTo({ top, behavior: "instant" }), y); await page.waitForTimeout(120); screens.push(await page.screenshot()); }
  const perSheet = width < 600 ? 4 : 2;
  for (let i = 0; i < screens.length; i += perSheet) await sheet(screens.slice(i, i + perSheet), base + "-vista" + (i / perSheet + 1) + ".png", width < 600 ? "width:354px" : "width:1470px");
}

// Two pages look alike when they share the title typeface and most of their main background colours.
export function lookAlikes(looks) {
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 28;
  const result = new Map();
  for (const [name, one] of looks) for (const [other, two] of looks) {
    if (name === other || !one.title || one.title !== two.title || one.colors.length < 2) continue;
    const shared = one.colors.filter(c => two.colors.some(d => near(c, d))).length;
    if (shared / one.colors.length >= .6) result.set(name, [...(result.get(name) || []), other]);
  }
  return result;
}
