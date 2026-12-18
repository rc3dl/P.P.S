// Motor PDF mínimo: páginas, texto (Helvetica estándar), vectores e imagen JPEG. Sin dependencias.
import { HELVETICA, HELVETICA_BOLD } from "./pdf-metrics.js";

const encoder = new TextEncoder();
const CP1252_HIGH = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };

// Convierte a WinAnsi (Windows-1252); lo que no exista se aproxima sin tilde o pasa a "?".
export function winAnsi(text) {
  let out = "";
  for (const ch of String(text ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").replace(/[\n\r\t]/g, " ")) {
    const code = ch.codePointAt(0);
    // 0x80–0x9F ya son bytes de Windows-1252 (salida previa de winAnsi): se conservan para que la función sea idempotente.
    if ((code >= 32 && code < 127) || (code >= 128 && code <= 255)) out += ch;
    else if (CP1252_HIGH[code]) out += String.fromCharCode(CP1252_HIGH[code]);
    else {
      const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      out += base.length === 1 && base.charCodeAt(0) < 127 ? base : "?";
    }
  }
  return out;
}

function charWidth(code, bold) {
  const table = bold ? HELVETICA_BOLD : HELVETICA;
  return (table[code - 32] ?? 556) / 1000;
}
export function textWidth(text, size, bold = false) {
  let total = 0;
  for (const ch of winAnsi(text)) total += charWidth(ch.charCodeAt(0), bold);
  return total * size;
}
export function fit(text, maxWidth, size, bold = false) {
  let cut = String(text ?? "").replace(/\s+/g, " ");
  if (textWidth(cut, size, bold) <= maxWidth) return cut;
  while (cut.length > 1 && textWidth(cut + "…", size, bold) > maxWidth) cut = cut.slice(0, -1);
  return cut.trimEnd() + "…";
}
export function wrap(text, maxWidth, size, bold = false) {
  const lines = [];
  let line = "";
  for (const word of String(text ?? "").split(/\s+/).filter(Boolean)) {
    const test = line ? line + " " + word : word;
    if (line && textWidth(test, size, bold) > maxWidth) { lines.push(line); line = word; } else line = test;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

const n = (v) => (Math.round(v * 100) / 100).toString();
const rgb = (hex) => [0, 2, 4].map((i) => n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(" ");
const pdfString = (text) => {
  let out = "";
  for (const ch of winAnsi(text)) {
    const code = ch.charCodeAt(0);
    out += code === 40 || code === 41 || code === 92 ? "\\" + ch : code > 126 || code < 32 ? "\\" + code.toString(8).padStart(3, "0") : ch;
  }
  return out;
};

class Page {
  constructor(doc, width, height) { this.doc = doc; this.width = width; this.height = height; this.ops = []; this.images = new Set(); }
  y(top) { return this.height - top; }

  rect(x, y, w, h, { fill, stroke, lw = 0.75 } = {}) {
    if (fill) this.ops.push(`${rgb(fill)} rg`);
    if (stroke) this.ops.push(`${rgb(stroke)} RG ${n(lw)} w`);
    this.ops.push(`${n(x)} ${n(this.y(y + h))} ${n(w)} ${n(h)} re ${fill && stroke ? "B" : fill ? "f" : "S"}`);
  }
  line(x1, y1, x2, y2, { color = "D5D4CF", lw = 0.75, dash } = {}) {
    this.ops.push(`${rgb(color)} RG ${n(lw)} w ${dash ? `[${dash}] 0 d` : "[] 0 d"} ${n(x1)} ${n(this.y(y1))} m ${n(x2)} ${n(this.y(y2))} l S`);
  }
  polygon(points, { fill }) {
    this.ops.push(`${rgb(fill)} rg ` + points.map(([px, py], i) => `${n(px)} ${n(this.y(py))} ${i ? "l" : "m"}`).join(" ") + " h f");
  }
  circlePath(cx, cy, r) {
    const k = 0.5523 * r, Y = this.y(cy);
    return `${n(cx + r)} ${n(Y)} m ${n(cx + r)} ${n(Y + k)} ${n(cx + k)} ${n(Y + r)} ${n(cx)} ${n(Y + r)} c ${n(cx - k)} ${n(Y + r)} ${n(cx - r)} ${n(Y + k)} ${n(cx - r)} ${n(Y)} c ${n(cx - r)} ${n(Y - k)} ${n(cx - k)} ${n(Y - r)} ${n(cx)} ${n(Y - r)} c ${n(cx + k)} ${n(Y - r)} ${n(cx + r)} ${n(Y - k)} ${n(cx + r)} ${n(Y)} c h`;
  }
  circle(cx, cy, r, { fill }) { this.ops.push(`${rgb(fill)} rg ${this.circlePath(cx, cy, r)} f`); }
  // Anillo (gráfico de dona): ángulos en grados desde las 12 en punto, en sentido horario.
  ringSlice(cx, cy, outer, inner, from, to, fill) {
    const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 3));
    const at = (r, deg) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
    const pts = [];
    for (let i = 0; i <= steps; i += 1) pts.push(at(outer, from + ((to - from) * i) / steps));
    for (let i = steps; i >= 0; i -= 1) pts.push(at(inner, from + ((to - from) * i) / steps));
    this.polygon(pts, { fill });
  }
  text(str, x, y, { size = 10, bold = false, italic = false, color = "11172F", align = "left" } = {}) {
    const clean = winAnsi(str);
    const w = textWidth(clean, size, bold);
    const left = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
    const font = bold ? "F2" : italic ? "F3" : "F1";
    this.ops.push(`BT ${rgb(color)} rg /${font} ${n(size)} Tf ${n(left)} ${n(this.y(y))} Td (${pdfString(clean)}) Tj ET`);
  }
  image(name, x, y, w, h, { circle = false } = {}) {
    this.images.add(name);
    const draw = `${n(w)} 0 0 ${n(h)} ${n(x)} ${n(this.y(y + h))} cm /${name} Do`;
    this.ops.push(circle ? `q ${this.circlePath(x + w / 2, y + h / 2, w / 2)} W n ${draw} Q` : `q ${draw} Q`);
  }
}

// Lee tamaño y canales de un JPEG (para incrustarlo sin recodificar). Devuelve null si no es válido.
export function inspectJpeg(bytes) {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) { i += 1; continue; }
    const marker = bytes[i + 1];
    if (marker === 0xff) { i += 1; continue; }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8], components: bytes[i + 9] };
    }
    i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
  }
  return null;
}

export class Pdf {
  constructor({ title = "", author = "P.P.S. · Promoción 2027" } = {}) { this.meta = { title, author }; this.pages = []; this.imageData = new Map(); }
  addPage(width = 792, height = 612) { const page = new Page(this, width, height); this.pages.push(page); return page; }
  addJpeg(name, bytes, width, height, components = 3) { this.imageData.set(name, { bytes, width, height, components }); }

  async toBytes() {
    const objects = [];
    const add = (body) => objects.push(body) && objects.length;
    const compress = async (text) => {
      const raw = encoder.encode(text);
      if (typeof CompressionStream !== "function") return { bytes: raw, filter: "" };
      try {
        const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
        return { bytes: new Uint8Array(await new Response(stream).arrayBuffer()), filter: "/Filter /FlateDecode " };
      } catch { return { bytes: raw, filter: "" }; }
    };
    add("<< /Type /Catalog /Pages 2 0 R >>");
    add("PAGES");
    const fonts = ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique"].map((name) => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`));
    const imageIds = new Map();
    const streams = [];
    for (const [name, image] of this.imageData) {
      imageIds.set(name, add("IMAGE"));
      streams.push({ id: imageIds.size + 5, head: `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /${image.components === 1 ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>`, bytes: image.bytes, index: objects.length - 1 });
    }
    const pageIds = [];
    for (const page of this.pages) {
      const { bytes, filter } = await compress(page.ops.join("\n"));
      const contentId = add("CONTENT");
      streams.push({ index: contentId - 1, head: `<< ${filter}/Length ${bytes.length} >>`, bytes });
      const xobjects = [...page.images].map((name) => `/${name} ${imageIds.get(name)} 0 R`).join(" ");
      pageIds.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fonts[0]} 0 R /F2 ${fonts[1]} 0 R /F3 ${fonts[2]} 0 R >>${xobjects ? ` /XObject << ${xobjects} >>` : ""} >> >>`));
    }
    objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => id + " 0 R").join(" ")}] /Count ${pageIds.length} >>`;
    const info = add(`<< /Title (${pdfString(this.meta.title)}) /Author (${pdfString(this.meta.author)}) /Producer (P.P.S.) >>`);

    const chunks = [];
    let offset = 0;
    const push = (data) => { const bytes = typeof data === "string" ? encoder.encode(data) : data; chunks.push(bytes); offset += bytes.length; };
    push("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
    const offsets = [];
    const byIndex = new Map(streams.map((s) => [s.index, s]));
    objects.forEach((body, i) => {
      offsets.push(offset);
      push(`${i + 1} 0 obj\n`);
      const stream = byIndex.get(i);
      if (stream) { push(stream.head + "\nstream\n"); push(stream.bytes); push("\nendstream"); } else push(body);
      push("\nendobj\n");
    });
    const xref = offset;
    push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join(""));
    push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(offset);
    let at = 0;
    for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
    return out;
  }
}
