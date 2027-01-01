// Photo orders for investigate.mjs: search openly licensed stock through Openverse, show the owner's uploads, and turn
// a chosen photo into light, cropped files next to the page with its credit. Images are decoded only inside Chromium,
// which also drops their metadata (camera, GPS).
import fs from "node:fs";
import path from "node:path";

const API = "https://api.openverse.org/v1/images/";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const COMMONS = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^|?#]+$/;
const LABEL = /^[A-L]\d{1,2}$/;
const SHEET = "lamina-";
const MAX_BYTES = 30e6;
const SHAPES = { horizontal: "wide", vertical: "tall", cuadrada: "square", wide: "wide", tall: "tall", square: "square" };
export const LICENSES = { cc0: "CC0", pdm: "Dominio público", by: "CC BY", "by-sa": "CC BY-SA" };
// Stock searches skip BY-SA; a photo of one exact place often has nothing freer, and a page may show it with its credit.
const STOCK = ["cc0", "pdm", "by"];
const FOCUS = { centro: [0.5, 0.5], arriba: [0.5, 0], abajo: [0.5, 1], izquierda: [0, 0.5], derecha: [1, 0.5] };
const LOOKS = ["duotono", "trama", "lineas", "tramado"];
// Free for commercial pages but not for robots: the owner downloads with the site's own button and uploads the file.
const BANKS = { "unsplash.com": "Unsplash", "www.pexels.com": "Pexels", "pixabay.com": "Pixabay" };
const clean = (text, max) => String(text ?? "").replace(/<[^>]*>/g, " ").replace(/[\s`<>|[\]"]+/g, " ").trim().slice(0, max);

export function parseSearch(order) {
  const [query, shape = ""] = order.split("|").map(part => part.trim());
  if (!query) throw new Error("falta qué buscar");
  if (shape && !SHAPES[shape]) throw new Error("la forma debe ser horizontal, vertical o cuadrada");
  return { query: query.slice(0, 100), shape: SHAPES[shape] };
}

export function parseUse(order) {
  const [id, name, ratio = "", focus = "centro", ...extras] = order.split("|").map(part => part.trim());
  if (!id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name ?? "") || name.length > 40) throw new Error('escribe "ID | nombre-en-minusculas | 16:9 | centro"');
  let look = null, origin = null;
  for (const extra of extras.filter(Boolean)) {
    const style = extra.match(/^(\w+) (#[0-9a-f]{6}) (#[0-9a-f]{6})$/i);
    if (extra === "creada con IA") origin = { ai: true };
    else if (style && LOOKS.includes(style[1])) look = { kind: style[1], ink: style[2], paper: style[3] };
    else if (/^https:\/\//.test(extra) && URL.canParse(extra) && BANKS[new URL(extra).hostname] && new URL(extra).pathname.length > 8) origin = { bank: BANKS[new URL(extra).hostname], url: new URL(extra).href.split(/[?#]/)[0] };
    else throw new Error(`no entiendo "${clean(extra, 60)}": usa un tratamiento como "duotono #1b2a4a #f4ead7", "creada con IA" o el enlace de Unsplash, Pexels o Pixabay`);
  }
  const match = ratio.match(/^(\d{1,2}):(\d{1,2})$/);
  if (ratio && ratio !== "original" && (!match || !Number(match[1]) || !Number(match[2]))) throw new Error("la proporción debe ser como 16:9, 4:3, 1:1 o original");
  if (!FOCUS[focus]) throw new Error("el encuadre debe ser " + Object.keys(FOCUS).join(", "));
  if (!UUID.test(id) && !LABEL.test(id) && !COMMONS.test(id) && (path.basename(id) !== id || /[\\/\0]/.test(id))) throw new Error("usa el número de la lámina, como A2, o el nombre exacto de la foto subida");
  return { id, stock: UUID.test(id) || LABEL.test(id) || COMMONS.test(id), name, ratio: match ? match[1] / match[2] : null, focus: FOCUS[focus], look, origin };
}

export function ownPhotos(name) {
  return [path.join("investigacion", name), path.join("paginas", name)].filter(folder => fs.existsSync(folder))
    .flatMap(folder => fs.readdirSync(folder).filter(file => /\.(jpe?g|png|webp|avif|heic|heif)$/i.test(file) && !file.startsWith(SHEET)).sort().map(file => path.join(folder, file)));
}

// These origins only hand out a file of about 1000 px, whatever size the catalogue lists.
const SMALL = ["stocksnap", "rawpixel", "flickr"];
let patience = 120; // seconds this run may spend waiting for a busy photo bank
async function request(url, seconds) {
  for (;;) {
    const response = await fetch(url, { headers: { "user-agent": "page-photo-search" }, signal: AbortSignal.timeout(seconds * 1000) });
    const wait = Math.max(5, Number(response.headers.get("retry-after")) || 20);
    if (response.status !== 429 || wait > patience || !/^https:\/\/(api\.openverse|upload\.wikimedia)\.org\//.test(url)) return response;
    patience -= wait;
    await new Promise(resolve => setTimeout(resolve, wait * 1000));
  }
}
const getJson = async url => {
  const response = await request(url, 30);
  if (!response.ok) throw new Error(response.status === 429 ? "el banco de fotos pide esperar; repite más tarde" : "el banco de fotos respondió " + response.status);
  return response.json();
};
async function download(url) {
  if (new URL(url).protocol !== "https:") throw new Error("la foto no está en una dirección segura");
  const response = await request(url, 45);
  if (!response.ok) throw new Error(`${new URL(url).hostname} no entregó la foto (${response.status}); elige otra`);
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("la foto pesa demasiado");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error("la foto pesa demasiado");
  return bytes;
}
// Chromium sniffs the real format, so the declared type only has to be an image.
const dataUrl = bytes => "data:image/jpeg;base64," + bytes.toString("base64");
// Wikimedia publishes its own previews, which spares Openverse a slow resize of a huge original.
const preview = (url, width) => url.replace(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(\w\/\w\w\/([^/?#]+\.(?:jpe?g|png)))$/i, `$1/thumb/$2/${width}px-$3`);
export function thumbOf(item) {
  const own = preview(item.url, 500);
  return own !== item.url || SMALL.includes(item.source) ? own : `${API}${item.id}/thumb/`;
}
const withPage = async (browser, run) => {
  const page = await browser.newPage();
  try { return await run(page); } finally { await page.close(); }
};

// Runs inside the page: a numbered grid of the candidates plus the measured colours of each one.
async function drawSheet(items) {
  const W = 360, H = 270, LABEL = 34, COLS = 4, canvas = document.createElement("canvas");
  canvas.width = COLS * W; canvas.height = Math.ceil(items.length / COLS) * (H + LABEL);
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height);
  const info = [];
  for (const [i, item] of items.entries()) {
    const x = (i % COLS) * W, y = Math.floor(i / COLS) * (H + LABEL), img = new Image();
    img.src = item.src;
    const ok = await img.decode().then(() => true, () => false);
    g.fillStyle = "#111"; g.font = "bold 22px sans-serif"; g.fillText(item.label, x + 8, y + H + 25);
    if (!ok) { info.push(null); continue; }
    const scale = Math.min((W - 8) / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    g.drawImage(img, x + (W - w) / 2, y + (H - h) / 2, w, h);
    const small = document.createElement("canvas"); small.width = small.height = 32;
    const s = small.getContext("2d", { willReadFrequently: true }); s.drawImage(img, 0, 0, 32, 32);
    const data = s.getImageData(0, 0, 32, 32).data, bins = {};
    for (let p = 0; p < data.length; p += 4) { const key = [0, 1, 2].map(c => data[p + c] >> 6).join(); const bin = bins[key] ??= [0, 0, 0, 0]; bin[3]++; for (let c = 0; c < 3; c++) bin[c] += data[p + c]; }
    info.push({ width: img.naturalWidth, height: img.naturalHeight, colors: Object.values(bins).sort((a, b) => b[3] - a[3]).slice(0, 3)
      .map(bin => "#" + [0, 1, 2].map(c => Math.round(bin[c] / bin[3]).toString(16).padStart(2, "0")).join("")) });
  }
  return { info, sheet: canvas.toDataURL("image/jpeg", 0.8).split(",")[1] };
}

// Runs inside the page: crops, resizes and compresses; also finds the calmest third, where text would read best.
async function develop({ src, ratio, focus, look }) {
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  // Redraws the photo with two inks of the page's palette, so pictures from different places look like one series.
  const treat = (g, W, H) => {
    const image = g.getImageData(0, 0, W, H), d = image.data, tone = new Float32Array(W * H), ink = rgb(look.ink), paper = rgb(look.paper);
    for (let i = 0; i < tone.length; i++) tone[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    const sorted = tone.filter((_, i) => i % 97 === 0).sort(), low = sorted[Math.floor(sorted.length * 0.02)], high = Math.max(low + 20, sorted[Math.floor(sorted.length * 0.98)]);
    for (let i = 0; i < tone.length; i++) tone[i] = Math.min(1, Math.max(0, (tone[i] - low) / (high - low)));
    const cell = Math.max(5, Math.round(W / 190));
    if (look.kind === "trama" || look.kind === "lineas") {
      const area = (x, y) => { let sum = 0, n = 0; for (let v = Math.max(0, y | 0); v < Math.min(H, y + cell); v += 2) for (let u = Math.max(0, x | 0); u < Math.min(W, x + cell); u += 2) { sum += tone[v * W + u]; n++; } return n ? 1 - sum / n : 0; };
      g.fillStyle = look.paper; g.fillRect(0, 0, W, H); g.fillStyle = look.ink;
      if (look.kind === "trama") for (let row = 0, y = 0; y < H + cell; y += cell / 1.41, row++) for (let x = row % 2 ? cell / 1.41 : 0; x < W + cell; x += cell * 1.41) {
        const dark = area(x - cell / 2, y - cell / 2);
        if (dark > 0.04) { g.beginPath(); g.arc(x, y, Math.sqrt(dark) * cell * 0.72, 0, 7); g.fill(); }
      } else for (let y = 0; y < H; y += cell) { g.beginPath(); g.moveTo(0, y + cell / 2); const back = [];
        for (let x = 0; x <= W; x += 3) { const half = area(x, y) ** 1.2 * cell * 0.5; g.lineTo(x, y + cell / 2 - half); back.push([x, y + cell / 2 + half]); }
        for (const [x, v] of back.reverse()) g.lineTo(x, v); g.fill(); }
      return;
    }
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], dot = Math.max(2, Math.round(W / 500));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = Math.floor(x / dot), v = Math.floor(y / dot), t = look.kind === "duotono" ? tone[y * W + x] : tone[v * dot * W + u * dot] > (B[(v % 4) * 4 + u % 4] + 0.5) / 16 ? 1 : 0;
      for (let c = 0; c < 3; c++) d[(y * W + x) * 4 + c] = ink[c] + (paper[c] - ink[c]) * t;
    }
    g.putImageData(image, 0, 0);
  };
  const img = new Image();
  img.src = src;
  try { await img.decode(); } catch { return { error: "este formato no se puede abrir; guárdala como JPG y súbela otra vez" }; }
  let w = img.naturalWidth, h = img.naturalHeight;
  const full = { w, h };
  if (ratio) { if (w / h > ratio) w = Math.round(h * ratio); else h = Math.round(w / ratio); }
  const x = (full.w - w) * focus[0], y = (full.h - h) * focus[1], files = [];
  // Fine dots compress badly, so those two looks stay a little smaller.
  const widest = look && /^tra/.test(look.kind) ? 1200 : 1600;
  // Dots and lines are drawn, not photographed: they stay sharp at cover size even from a small picture.
  const redrawn = look && look.kind !== "duotono" && w >= 400;
  for (const target of [Math.max(redrawn ? 1200 : 0, Math.min(widest, w)), 800]) {
    if (files.length && target >= files[0].width) continue;
    const canvas = document.createElement("canvas");
    canvas.width = target; canvas.height = Math.round(target * h / w);
    const g = canvas.getContext("2d"); g.imageSmoothingQuality = "high";
    g.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
    if (look) treat(g, canvas.width, canvas.height);
    let data, quality = 0.82;
    do { data = canvas.toDataURL("image/webp", quality).split(",")[1]; quality -= 0.08; } while (data.length * 0.75 > (target > 800 ? 320000 : 110000) && quality > (look ? 0.2 : 0.45));
    files.push({ width: canvas.width, height: canvas.height, data });
  }
  const probe = document.createElement("canvas"); probe.width = 90; probe.height = 60;
  const p = probe.getContext("2d", { willReadFrequently: true }); p.drawImage(img, x, y, w, h, 0, 0, 90, 60);
  // Calm means few edges, not one flat tone: a soft gradient still reads well behind text.
  const d = p.getImageData(0, 0, 90, 60).data, light = (px, py) => { const k = (py * 90 + px) * 4; return 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]; };
  const zones = ["arriba", "abajo"].flatMap((row, j) => ["a la izquierda", "al centro", "a la derecha"].map((side, i) => {
    let edges = 0, sum = 0, n = 0;
    for (let py = j * 30; py < j * 30 + 29; py++) for (let px = i * 30; px < i * 30 + 29; px++) {
      const v = light(px, py); n++; sum += v; edges += Math.abs(v - light(px + 1, py)) + Math.abs(v - light(px, py + 1));
    }
    return { side: row + " " + side, mean: sum / n, edges: edges / n };
  })).sort((a, b) => a.edges - b.edges);
  return { files, full, calm: zones[0] };
}

const sheetFor = async (browser, items, target) => {
  const { info, sheet } = await withPage(browser, page => page.evaluate(drawSheet, items));
  fs.writeFileSync(target, Buffer.from(sheet, "base64"));
  return info;
};
const describe = (info, width, height) => `${width}x${height}, colores ${info.colors.join(" ")}`;

// Short names of the photos in the sheets, so nobody has to copy a long ID.
const labels = folder => { try { return JSON.parse(fs.readFileSync(path.join(folder, "laminas.json"), "utf8")); } catch { return {}; } };
export function findPhoto(id, folder) {
  if (!LABEL.test(id)) return id;
  const found = labels(folder)[id];
  if (!UUID.test(found ?? "") && !COMMONS.test(found ?? "")) throw new Error(`${id} no está en ninguna lámina de esta carpeta`);
  return found;
}

export async function searchPhotos(order, index, job, browser) {
  const { query, shape } = parseSearch(order), letter = "ABCDEF"[index], found = [];
  const ask = async extra => {
    const params = new URLSearchParams({ q: query, license: STOCK.join(","), page_size: "20", ...(shape && { aspect_ratio: shape }), ...extra });
    return (await getJson(API + "?" + params)).results ?? [];
  };
  // Half curated stock, half places that serve the full-size file; anything else only fills gaps. One photo per author.
  const groups = [await ask({ source: "stocksnap,rawpixel" }), await ask({ source: "wikimedia,wordpress", size: "large" })];
  const people = new Set();
  const choose = (group, max) => { for (const item of group) {
    const who = (item.source === "rawpixel" ? item.id : item.creator || item.id).toLowerCase();
    if (found.length >= max || !STOCK.includes(item.license) || found.some(other => other.id === item.id) || people.has(who)) continue;
    if (Math.min(item.width ?? 0, item.height ?? 0) < 700 || /\.(svg|gif|tiff?)$/i.test(item.url)) continue;
    people.add(who); found.push(item);
  } };
  choose(groups[0], 5); choose(groups[1], 10);
  if (found.length < 8) choose(await ask({ size: "large" }), 10);
  if (!found.length) return ["Sin fotos grandes con licencia abierta. Prueba con 1 o 2 palabras en inglés: el objeto, no la idea."];
  const sources = [];
  for (const item of found.splice(0)) {
    if (found.length === 8) break;
    const bytes = await download(thumbOf(item)).catch(() => download(`${API}${item.id}/thumb/`)).catch(error => { console.error(`${item.source}: ${error.message}`); return null; });
    if (bytes) { found.push(item); sources.push(dataUrl(bytes)); }
  }
  if (!found.length) throw new Error("el banco de fotos no entregó las miniaturas; repite más tarde");
  const file = path.join(job.folder, `${SHEET}${letter}.jpg`);
  const info = await sheetFor(browser, found.map((item, i) => ({ label: letter + (i + 1), src: sources[i] })), file);
  const kept = Object.entries(labels(job.folder)).filter(([label]) => label[0] !== letter);
  fs.writeFileSync(path.join(job.folder, "laminas.json"), JSON.stringify(Object.fromEntries([...kept, ...found.map((item, i) => [letter + (i + 1), item.id])]), null, 1) + "\n");
  return [`Lámina para mirar: \`${file.split(path.sep).join("/")}\``, ...found.flatMap((item, i) => info[i]
    ? [`- ${letter}${i + 1}: ${clean(item.title, 60) || "sin título"} (${LICENSES[item.license]}, ${describe(info[i], item.width, item.height)}${SMALL.includes(item.source) ? "; baja a unos 1000 px" : "; grande"})`] : [])];
}

// Real photographs of one exact place, animal or dish by its name: what stock banks do not have.
export async function searchPlaces(order, index, job, browser) {
  const { query, shape } = parseSearch(order), letter = "GHIJKL"[index];
  const data = await getJson("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", generator: "search", gsrnamespace: "6", gsrlimit: "40", gsrsearch: query + " filetype:bitmap", prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "500" }));
  const fits = ({ width, height }) => Math.min(width, height) >= 900 && (!shape || (shape === "wide" ? width > height * 1.2 : shape === "tall" ? height > width * 1.2 : Math.abs(width / height - 1) < .15));
  const people = {}, found = []; let refused = null;
  for (const page of (data.query?.pages ?? []).sort((a, b) => a.index - b.index)) {
    const info = page.imageinfo?.[0], who = clean(info?.extmetadata?.Artist?.value, 60), license = clean(info?.extmetadata?.LicenseShortName?.value, 40);
    if (!info || found.length >= 12 || !fits(info) || !/^(CC0|CC BY(-SA)? \d\.\d$|public domain$)/i.test(license) || (people[who] = (people[who] ?? 0) + 1) > 4) continue;
    const bytes = await download(info.thumburl).catch(error => { refused = error; return null; });
    if (bytes) found.push({ id: info.descriptionurl.replace(/\?/g, "%3F"), title: page.title.slice(5), license, info, src: dataUrl(bytes) });
  }
  if (!found.length && refused) throw new Error("hay fotos, pero Wikimedia no las entregó ahora (" + refused.message + "); repite el pedido en unos minutos");
  if (!found.length) return ["Sin fotos grandes y libres de ese sitio. Prueba el nombre en otro idioma o el del pueblo, el valle o la montaña."];
  const file = path.join(job.folder, `${SHEET}${letter}.jpg`), seen = await sheetFor(browser, found.map((item, i) => ({ label: letter + (i + 1), src: item.src })), file);
  const kept = Object.entries(labels(job.folder)).filter(([label]) => label[0] !== letter);
  fs.writeFileSync(path.join(job.folder, "laminas.json"), JSON.stringify(Object.fromEntries([...kept, ...found.map((item, i) => [letter + (i + 1), item.id])]), null, 1) + "\n");
  return [`Lámina para mirar: \`${file.split(path.sep).join("/")}\``, ...found.flatMap((item, i) => seen[i] ? [`- ${letter}${i + 1}: ${clean(item.title, 80)} (${item.license}, ${describe(seen[i], item.info.width, item.info.height)})`] : [])];
}

export async function showOwn(job, browser) {
  const files = ownPhotos(job.name);
  if (!files.length) return [`Todavía no hay fotos en investigacion/${job.name}/.`];
  const chosen = files.slice(0, 16), sheet = path.join(job.folder, SHEET + "propias.jpg");
  const readable = file => fs.statSync(file).size <= MAX_BYTES && !/\.hei[cf]$/i.test(file);
  const info = await sheetFor(browser, chosen.map((file, i) => ({ label: "P" + (i + 1), src: readable(file) ? dataUrl(fs.readFileSync(file)) : "" })), sheet);
  return [`Lámina para mirar: \`${sheet.split(path.sep).join("/")}\``, ...chosen.map((file, i) => {
    const name = path.basename(file);
    if (!info[i]) return `- P${i + 1}: ${name}: NO se puede abrir. Debe ser JPG, PNG o WebP de menos de 30 MB.`;
    return `- P${i + 1}: ${name} (${describe(info[i], info[i].width, info[i].height)})${Math.max(info[i].width, info[i].height) < 1000 ? ". Pequeña: de portada solo con trama, lineas o tramado" : ""}`;
  }), ...(files.length > 16 ? [`Hay ${files.length - 16} más sin mostrar.`] : [])];
}

// A photo page from Wikimedia Commons, with the licence its own API declares.
async function fromCommons(link) {
  const title = decodeURIComponent(link.slice(link.indexOf("File:")));
  const data = await getJson("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "imageinfo", iiprop: "url|size|extmetadata", titles: title }));
  const info = data.query?.pages?.[0]?.imageinfo?.[0];
  if (!info) throw new Error("esa foto no existe en Wikimedia Commons");
  const name = clean(info.extmetadata.LicenseShortName?.value, 40), by = name.match(/^CC BY(-SA)? (\d\.\d)$/);
  return { license: /^CC0/.test(name) ? "cc0" : /^public domain$/i.test(name) ? "pdm" : by ? (by[1] ? "by-sa" : "by") : name, license_version: by?.[2], url: info.url, width: info.width,
    title: title.slice(5), creator: clean(info.extmetadata.Artist?.value, 60), foreign_landing_url: link };
}

export async function usePhoto(order, job, browser) {
  const wanted = parseUse(order);
  wanted.id = findPhoto(wanted.id, job.folder);
  let bytes, credit, visible = "";
  if (wanted.stock) {
    const item = UUID.test(wanted.id) ? await getJson(`${API}${wanted.id}/`) : await fromCommons(wanted.id);
    if (!LICENSES[item.license]) return [`NO usada: su licencia (${clean(item.license, 20)}) pone condiciones para recortarla o usarla en un negocio. Busca una CC0, de dominio público o CC BY.`];
    const source = new URL(item.foreign_landing_url);
    if (!/^https?:$/.test(source.protocol)) throw new Error("la foto no tiene una página de origen válida");
    const license = LICENSES[item.license] + (item.license.startsWith("by") ? " " + clean(item.license_version, 5) : ""), author = clean(item.creator, 60) || "autor sin indicar";
    // Some origins refuse scripts; Openverse can serve the same file in full size.
    bytes = await download(item.width > 1920 ? preview(item.url, 1920) : item.url).catch(error => !UUID.test(wanted.id) ? Promise.reject(error) : download(`${API}${wanted.id}/thumb/?full_size=true&compressed=false`).catch(() => { throw error; }));
    credit = `Foto "${clean(item.title, 80) || "sin título"}" de ${author} | ${license} | ${source.href}`;
    if (item.license.startsWith("by")) visible = `<small>Foto: <a href="${source.href.replace(/&/g, "&amp;").replace(/"/g, "%22")}">${author}</a>, <a href="https://creativecommons.org/licenses/${item.license}/${clean(item.license_version, 5)}/">${license}</a>, recortada${item.license === "by-sa" ? " con la misma licencia" : ""}</small>`;
  } else {
    const file = ownPhotos(job.name).find(name => path.basename(name) === wanted.id);
    if (!file) return [`NO usada: no encuentro "${clean(wanted.id, 60)}" en investigacion/${job.name}/.`];
    if (fs.statSync(file).size > MAX_BYTES) return ["NO usada: pesa más de 30 MB."];
    bytes = fs.readFileSync(file);
    credit = wanted.origin?.ai ? "Imagen creada con IA" : wanted.origin ? `Foto de ${wanted.origin.bank}, elegida por el propietario | Licencia de ${wanted.origin.bank} | ${wanted.origin.url}` : "Foto del propietario";
  }
  const made = await withPage(browser, page => page.evaluate(develop, { src: dataUrl(bytes), ratio: wanted.ratio, focus: wanted.focus, look: wanted.look }));
  if (made.error) return ["NO usada: " + made.error + "."];
  const folder = path.join("paginas", job.name, "fotos");
  fs.mkdirSync(folder, { recursive: true });
  const [big, small] = made.files, src = `fotos/${wanted.name}.webp`;
  fs.writeFileSync(path.join(folder, wanted.name + ".webp"), Buffer.from(big.data, "base64"));
  fs.rmSync(path.join(folder, wanted.name + "-800.webp"), { force: true });
  if (small) fs.writeFileSync(path.join(folder, wanted.name + "-800.webp"), Buffer.from(small.data, "base64"));
  const notes = path.join(folder, "CREDITOS.md"), head = "# Fotos de esta página";
  const lines = (fs.existsSync(notes) ? fs.readFileSync(notes, "utf8") : "").split("\n").filter(line => line.startsWith("- ") && !line.startsWith(`- ${wanted.name}.webp |`));
  lines.push(`- ${wanted.name}.webp | ${credit} | Cambios: recortada${wanted.look ? ", " + wanted.look.kind : ""} y comprimida`);
  fs.writeFileSync(notes, [head, "", ...lines.sort(), ""].join("\n"));
  const srcset = small ? ` srcset="fotos/${wanted.name}-800.webp ${small.width}w, ${src} ${big.width}w" sizes="[ANCHO EN PANTALLA, por ejemplo 100vw]"` : "";
  return [`Guardada en \`paginas/${job.name}/${src}\` (${big.width}x${big.height}, ${Math.round(big.data.length * 0.75 / 1000)} KB). Crédito anotado.`,
    ...(big.width < 1000 ? ["AVISO: es pequeña; no la uses a pantalla completa."] : []),
    made.calm.edges > 12 ? "Sin zona tranquila: pon el texto fuera de la foto." : `Zona más tranquila para poner texto: ${made.calm.side}, ${made.calm.mean < 110 ? "oscura, letra clara" : made.calm.mean > 150 ? "clara, letra oscura" : "de tono medio, mejor con el texto fuera"}.`,
    `Código: \`<img src="${src}"${srcset} width="${big.width}" height="${big.height}" alt="[QUÉ SE VE]">\``,
    ...(visible ? [`Crédito visible obligatorio, junto a la foto o en el pie: \`${visible}\``] : [])];
}
