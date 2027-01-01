// Is the page finished like a professional one, or is it just correct? Eight things that can be measured in the browser.
// It never says a page is beautiful: it says what a simple page is missing, with its place, so the work goes on.
//   reviewCraft(page) -> { score, missing: [...], simple: bool, line }   page: a Playwright page already on the URL, 1280 x 800
const AREAS = {
  util: "Interacción útil", imagen: "Imagen a lo largo de la página", respuesta: "Los controles responden", ritmo: "Secciones con formas distintas",
  profundidad: "Profundidad y material", recorrido: "La página reacciona al bajar", letra: "Letra con carácter", detalle: "Acabados finos",
};
const MUST = ["util", "imagen"];

function measure() {
  const see = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && +s.opacity > .05; };
  const all = [...document.body.querySelectorAll("*")].filter(e => !e.closest("svg *") && see(e)), H = innerHeight, W = innerWidth, top = e => e.getBoundingClientRect().top + scrollY;
  const total = document.documentElement.scrollHeight, screens = Math.max(1, Math.round(total / H));
  // The shape of a section: how many columns, whether it carries a picture, a table, steps, controls, and how wide its content is.
  const inner = [...document.querySelectorAll("main section, main > article, main > div, body > section")].filter(see), sections = inner.filter(e => e.offsetHeight > 120 && !inner.some(o => o !== e && o.contains(e)));
  const shape = e => { const kids = [...e.querySelectorAll("*")].filter(k => !k.closest("svg *") && see(k)); const cols = Math.max(1, ...[e, ...kids].map(k => { const s = getComputedStyle(k); return s.display === "grid" ? s.gridTemplateColumns.split(" ").filter(v => parseFloat(v) > 60).length : s.display === "flex" && s.flexDirection === "row" ? [...k.children].filter(c => c.offsetWidth > 160).length : 1; }));
    return [Math.min(cols, 4), !!e.querySelector("svg,img,canvas,video") && "imagen", !!e.querySelector("table,dl") && "tabla", !!e.querySelector("ol") && "pasos", !!e.querySelector("input,select,[role=tab],[role=slider]") && "control", kids.some(k => k.offsetWidth >= W * .98 && k.offsetHeight > 200) && "borde a borde", kids.filter(k => k.tagName === "LI").length > 3 && "lista"].filter(Boolean).join("+"); };
  const shapes = sections.map(shape), same = shapes.map((s, i) => i && s === shapes[i - 1] ? i : 0).filter(Boolean);
  const css = []; for (const sheet of document.styleSheets) try { const walk = rules => { for (const r of rules) { css.push(r.cssText); } }; walk(sheet.cssRules); } catch { /* fonts from another site */ }
  const text = css.join("\n"), used = f => all.some(e => f(getComputedStyle(e), e));
  const depth = { "degradado o textura": used(s => /gradient|url\(/.test(s.backgroundImage)), "sombra en capas": used(s => (s.boxShadow.match(/rgba?\(/g) ?? []).length > 1), recorte: used(s => s.clipPath !== "none"), máscara: used(s => (s.maskImage ?? "none") !== "none"), mezcla: used(s => s.mixBlendMode !== "normal"), "filtro de grano": !!document.querySelector("feTurbulence"),
    "piezas que se superponen": sections.some(e => [...e.querySelectorAll("figure,svg,img,canvas,aside,blockquote,div")].some(k => { const a = k.getBoundingClientRect(), b = e.getBoundingClientRect(); return !k.closest("svg *") && a.height > 60 && a.width > 60 && (a.top < b.top - 20 || a.bottom > b.bottom + 20); })) };
  const words = all.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim().length > 1)), sizes = words.map(e => Math.round(parseFloat(getComputedStyle(e).fontSize))), body = sizes.slice().sort((a, b) => sizes.filter(v => v === b).length - sizes.filter(v => v === a).length)[0] || 16;
  const fine = { "::selection": /::selection/, "text-wrap": /text-wrap/, "cifras alineadas": /tabular-nums|font-feature|font-variant-numeric/, "foco propio": /:focus-visible/, "pulsado (:active)": /:active/, "acento de controles": /accent-color/, "subrayado cuidado": /text-underline-offset|text-decoration-thickness/, "ajuste óptico de la letra": /font-variation-settings|font-optical-sizing|font-stretch|hanging-punctuation|initial-letter/, "transición de vista": /view-transition|@property|@starting-style|linear\(/ };
  const details = Object.entries(fine).filter(([, r]) => r.test(text)).map(([n]) => n); if (document.querySelector("link[rel~=icon]")) details.push("icono propio"); if (document.querySelector('meta[property="og:image"]')) details.push("imagen al compartir");
  const photos = all.filter(e => e.tagName === "IMG" && !/\.svg|image\/svg/.test(e.currentSrc || e.src) && e.offsetWidth >= 140).length >= screens / 2;
  return { photos, screens, shapes, same, depth: Object.entries(depth).filter(([, v]) => v).map(([n]) => n), sticky: used((s, e) => s.position === "sticky" && e.offsetHeight > 60 && !e.closest("header,nav")), timeline: /animation-timeline|view-timeline|scroll-timeline/.test(text), big: Math.max(...sizes, 0), body, steps: new Set(sizes).size, details };
}

export async function reviewCraft(page) {
  const context = await page.context().browser().newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const view = await context.newPage(); await view.goto(page.url()); await view.waitForTimeout(800);
    const m = await view.evaluate(measure), missing = {}; m.empty = [];
    // Seen as a visitor does, screen by screen, so a drawing that stays fixed while the text passes counts in every one.
    for (let i = 0; i < m.screens; i++) {
      await view.evaluate(n => scrollTo({ top: n * innerHeight, behavior: "instant" }), i); await view.waitForTimeout(60);
      if (!await view.evaluate(() => { const W = innerWidth, H = innerHeight; return [...document.body.querySelectorAll("*")].filter(e => !e.closest("svg *") && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && (/^(svg|IMG|CANVAS|VIDEO)$/.test(e.tagName) || /url\(/.test(getComputedStyle(e).backgroundImage))).reduce((n, e) => { const r = e.getBoundingClientRect(); return n + Math.max(0, Math.min(W, r.right) - Math.max(0, r.left)) * Math.max(0, Math.min(H, r.bottom) - Math.max(0, r.top)); }, 0) >= W * H * .1; })) m.empty.push(i + 1);
    }
    await view.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    // Scroll: something in the page, outside plain entrances, looks different depending on where you are.
    const pose = () => view.evaluate(() => [...document.querySelectorAll("main *")].slice(0, 900).map(e => { const s = getComputedStyle(e); return s.transform + s.opacity + s.clipPath + s.strokeDashoffset + s.getPropertyValue("--avance"); }));
    let moved = m.sticky || m.timeline;
    if (!moved) { const a = await pose(); await view.evaluate(() => scrollTo({ top: innerHeight * 1.2, behavior: "instant" })); await view.waitForTimeout(500); const b = await pose(); await view.evaluate(() => scrollTo({ top: innerHeight * 2.2, behavior: "instant" })); await view.waitForTimeout(500); const c = await pose(); moved = a.some((v, i) => v !== b[i]) && b.some((v, i) => v !== c[i]); await view.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); }
    // Controls: does using them tell the visitor something new? Do they answer the pointer?
    const controls = await view.$$("main button, main select, main input:not([type=hidden]), main summary, main [role=tab], main [role=slider], main a[href]"); let useful = "", tested = 0, alive = 0;
    const read = () => view.evaluate(() => document.querySelector("main")?.innerText.replace(/\s+/g, " ") ?? "");
    for (const c of controls.slice(0, 24)) {
      if (!await c.isVisible().catch(() => false)) continue; const info = await c.evaluate(e => ({ tag: e.tagName, type: e.type, off: e.disabled, name: (e.innerText || e.getAttribute("aria-label") || e.name || e.tagName).trim().slice(0, 30) })); if (info.off) continue;
      if (tested < 6 && /^(BUTTON|A|SUMMARY)$/.test(info.tag)) { const look = () => c.evaluate(e => { const parts = [e, ...e.querySelectorAll("*")].slice(0, 6); return parts.map(p => { const s = getComputedStyle(p); return [s.backgroundColor, s.color, s.transform, s.translate, s.scale, s.boxShadow, s.textDecoration, s.textUnderlineOffset, s.backgroundSize, s.backgroundPosition, s.backgroundImage, s.filter, s.borderRadius, s.clipPath, s.borderColor, s.letterSpacing].join(); }).join("|"); }); await view.mouse.move(0, 0); await view.waitForTimeout(250); const before = await look(); await c.hover({ timeout: 1500 }).catch(() => {}); await view.waitForTimeout(350); tested++; if (before !== await look()) alive++; }
      if (useful || info.tag === "A" || /copiar|otra vez|repetir|reproducir|pausa|men[uú]/i.test(info.name)) continue; // replaying a drawing or copying a text answers nothing
      const before = await read();
      try {
        if (info.tag === "SELECT") await c.selectOption({ index: 1 }); else if (info.type === "range") { await c.focus(); await view.keyboard.press("End"); await view.waitForTimeout(150); if (await read() === before) await view.keyboard.press("Home"); } else if (/^(text|search|number|tel|email)$/.test(info.type) && info.tag === "INPUT") await c.fill(info.type === "number" ? "3" : "a"); else await c.click({ timeout: 1500 });
      } catch { continue; }
      await view.waitForTimeout(350); const after = await read(), old = new Set(before.split(" ")), fresh = after.split(" ").filter(w => !old.has(w)).join(" ");
      if (fresh.length >= 15 || after.length - before.length >= 40) useful = info.name;
    }
    if (!useful) missing.util = "ningún control da a la visita una respuesta nueva. Añade una pieza que conteste su duda principal con lo que elige o escribe (calculadora, guía paso a paso, comparador, turno, buscador)";
    if (m.empty.length > m.screens / 2) missing.imagen = "las pantallas " + m.empty.slice(0, 6).join(", ") + " de " + m.screens + " son solo texto sobre color. Lleva el dibujo principal, sus piezas, una foto o un detalle grande a la mitad de ellas";
    if (tested && alive < tested * .8) missing.respuesta = "solo " + alive + " de " + tested + " botones y enlaces cambian al pasar el puntero. Dales estados de puntero, pulsado y foco con transición corta";
    if (new Set(m.shapes).size < Math.min(4, m.shapes.length) || m.same.length > 1) missing.ritmo = "las secciones se repiten: " + m.shapes.join(" | ") + ". Cambia composición según el contenido: borde a borde, asimétrica, tabla, pasos, pieza fija con texto que avanza";
    if (m.depth.length < 2 && !m.photos) missing.profundidad = "fuera del dibujo solo hay colores planos" + (m.depth.length ? " y " + m.depth[0] : "") + ". Lleva el material del negocio a la página: textura, luz, recorte con su forma, piezas que cruzan de una sección a otra";
    if (!moved) missing.recorrido = "nada cambia al bajar. Haz que una escena avance con la página o que una pieza quede fija mientras su explicación pasa";
    if (m.big < m.body * 2.2 || m.steps < 4) missing.letra = "la letra más grande mide " + m.big + " px y el texto " + m.body + " (" + m.steps + " tamaños). Da un tamaño a cada función y trata cifras, citas y títulos de forma distinta";
    if (m.details.length < 4) missing.detalle = "solo tiene " + (m.details.join(", ") || "ninguno") + ". Faltan acabados: color de selección, cortes de línea cuidados, cifras alineadas, estado pulsado, icono propio, subrayado a medida";
    const score = 8 - Object.keys(missing).length, simple = score < 6 || MUST.some(k => missing[k]);
    return { score, simple, useful, missing: Object.entries(missing).map(([k, why]) => AREAS[k] + ": " + why + "."), line: "Acabado profesional: " + score + " de 8" + (simple ? ". SIMPLE: todavía no se entrega." : ".") };
  } finally { await context.close(); }
}
