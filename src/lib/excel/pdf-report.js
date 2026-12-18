// Convierte el "modelo de informe" en un PDF profesional (Carta horizontal) con la misma
// identidad visual del Excel: cabecera azul con insignia, tarjetas, lectura rápida y gráficos.
import { Pdf, textWidth, fit, wrap, inspectJpeg } from "./pdf.js";
import { BRAND } from "./theme.js";
import { formatStamp } from "./dashboard.js";

const W = 792, H = 612, M = 36, CW = W - 2 * M;
const NAVY = BRAND.navy, MUTED = BRAND.muted, LINE = BRAND.line;
export const thousands = (value) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const fmt = (spec, value) => (spec.valueFormat === "pct" ? `${Math.round(value * 100)}%` : thousands(value));
const num = (v) => (Number.isFinite(v) ? v : 0);

function niceMax(max) {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 2, 2.5, 5, 10]) if (max <= step * pow) return step * pow;
  return 10 * pow;
}

function legend(page, items, x, y, w) {
  const widths = items.map(([name]) => textWidth(name, 7.5) + 20);
  let cursor = x + (w - widths.reduce((a, b) => a + b, 0)) / 2;
  items.forEach(([name, color], i) => {
    page.rect(cursor, y - 6, 7, 7, { fill: color });
    page.text(name, cursor + 11, y, { size: 7.5, color: NAVY });
    cursor += widths[i];
  });
}

function drawChart(page, spec, x, y, w, h) {
  page.rect(x, y, w, h, { fill: BRAND.white, stroke: LINE });
  page.text(fit(spec.title, w - 24, 10.5, true), x + 12, y + 20, { size: 10.5, bold: true });
  const cats = spec.categories.values.map((v, i) => ({ label: String(v ?? ""), i })).filter((c) => c.label !== "");
  const series = spec.series;
  const finite = (s, c) => Number.isFinite(s.values[c.i]);
  const hasData = cats.length > 0 && (spec.type === "doughnut" ? series.some((s) => cats.some((c) => num(s.values[c.i]) > 0)) : series.some((s) => cats.some((c) => finite(s, c))));
  if (!hasData) { page.text("Sin datos para mostrar", x + w / 2, y + h / 2 + 4, { size: 9, italic: true, color: MUTED, align: "center" }); return; }

  if (spec.type === "doughnut") {
    const values = series[0].values, colors = series[0].colors;
    const total = cats.reduce((s, c) => s + num(values[c.i]), 0);
    const R = Math.min(w * 0.27, (h - 52) / 2), cx = x + 20 + R + 8, cy = y + 34 + (h - 44) / 2;
    let angle = 0;
    for (const c of cats) {
      const sweep = (num(values[c.i]) / total) * 360;
      if (sweep > 0.05) page.ringSlice(cx, cy, R, R * 0.62, angle, Math.min(angle + sweep, angle + 359.9), colors[c.i]);
      angle += sweep;
    }
    page.text(thousands(total), cx, cy + 4, { size: 15, bold: true, align: "center" });
    page.text("total", cx, cy + 14, { size: 7, color: MUTED, align: "center" });
    const lx = cx + R + 26;
    cats.forEach((c, row) => {
      const ly = cy - (cats.length * 17) / 2 + row * 17 + 10;
      page.rect(lx, ly - 7, 8, 8, { fill: colors[c.i] });
      page.text(fit(c.label, x + w - lx - 70, 8.5), lx + 14, ly, { size: 8.5 });
      page.text(`${thousands(num(values[c.i]))} · ${Math.round((num(values[c.i]) / total) * 100)}%`, x + w - 12, ly, { size: 8.5, bold: true, align: "right" });
    });
    return;
  }

  const multi = series.length > 1;
  const bottom = multi ? 28 : 12;
  if (spec.type === "bar") {
    const labelW = Math.min(w * 0.42, Math.max(...cats.map((c) => textWidth(c.label, 7.5))) + 8);
    const px = x + 12 + labelW, pw = w - 24 - labelW - 34, top = y + 34, ph = h - 34 - bottom;
    const max = Math.max(...cats.map((c) => series.reduce((s, ser) => s + num(ser.values[c.i]), 0)), 1);
    const rowH = ph / cats.length;
    cats.forEach((c, row) => {
      const cy = top + row * rowH;
      page.text(fit(c.label, labelW - 6, 7.5), px - 6, cy + rowH / 2 + 2.6, { size: 7.5, align: "right" });
      let cursor = px;
      series.forEach((ser) => {
        const bw = (num(ser.values[c.i]) / max) * pw;
        if (bw > 0) page.rect(cursor, cy + rowH * 0.2, bw, rowH * 0.6, { fill: ser.color });
        cursor += bw;
      });
      const totalValue = series.reduce((s, ser) => s + num(ser.values[c.i]), 0);
      page.text(fmt(spec, totalValue), cursor + 4, cy + rowH / 2 + 2.6, { size: 7.5, bold: true });
    });
    page.line(px, top, px, top + ph, { color: "D5D4CF" });
    if (multi) legend(page, series.map((s) => [s.name, s.color]), x, y + h - 10, w);
    return;
  }

  // Columnas (agrupadas o apiladas)
  const px = x + 36, pw = w - 36 - 14, top = y + 36, ph = h - 36 - bottom - 14;
  const totals = cats.map((c) => (spec.stacked ? series.reduce((s, ser) => s + num(ser.values[c.i]), 0) : Math.max(...series.map((ser) => num(ser.values[c.i])))));
  const ticks = 4;
  // Los recuentos usan marcas enteras: con pocos datos el eje no repite «1, 1, 1».
  const axisMax = spec.valueFormat === "pct" ? 1 : Math.max(ticks, Math.ceil(niceMax(Math.max(...totals)) / ticks) * ticks);
  for (let t = 0; t <= ticks; t += 1) {
    const ty = top + ph - (ph * t) / ticks;
    page.line(px, ty, px + pw, ty, { color: t === 0 ? "D5D4CF" : LINE });
    page.text(fmt(spec, (axisMax * t) / ticks), px - 5, ty + 2.6, { size: 7, color: MUTED, align: "right" });
  }
  const group = pw / cats.length;
  // Con muchas columnas se muestra una etiqueta de cada k para que ninguna se corte.
  const step = Math.max(1, Math.ceil((Math.max(...cats.map((c) => textWidth(c.label, 7))) + 3) / group));
  const barW = spec.stacked ? group * 0.68 : (group * 0.74) / series.length;
  cats.forEach((c, col) => {
    const gx = px + col * group + (group - (spec.stacked ? barW : barW * series.length)) / 2;
    let stack = 0;
    series.forEach((ser, k) => {
      const value = num(ser.values[c.i]);
      const bh = (value / axisMax) * ph;
      const bx = spec.stacked ? gx : gx + k * barW;
      const by = top + ph - (spec.stacked ? ((stack + value) / axisMax) * ph : bh);
      if (bh > 0) page.rect(bx, by, barW, bh, { fill: ser.color });
      const label = fmt(spec, value);
      if (value > 0 && spec.pdfLabels !== false) {
        if (spec.stacked && bh >= 11 && barW >= textWidth(label, 6.5) + 0.5) page.text(label, bx + barW / 2, by + bh / 2 + 2.4, { size: 6.5, bold: true, color: ser.labelColor || BRAND.white, align: "center" });
        else if (!spec.stacked && barW >= textWidth(label, 6.5) + 1) page.text(label, bx + barW / 2, by - 3, { size: 6.5, bold: true, align: "center" });
      }
      stack += value;
    });
    if (col % step === 0) page.text(step > 1 ? c.label : fit(c.label, group - 1, 7), px + col * group + group / 2, top + ph + 11, { size: 7, align: "center" });
  });
  if (multi) legend(page, series.map((s) => [s.name, s.color]), x, y + h - 10, w);
}

function drawTable(flow, { title, columns, rows, totals, rowH = 15, size = 7.5, maxRows, note, widthRatio = 1, topGap = 14 }) {
  const width = CW * widthRatio;
  const weights = columns.map((c) => c.weight || 1);
  const sum = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((wt) => (wt / sum) * width);
  const shown = maxRows ? rows.slice(0, maxRows) : rows;
  const header = () => {
    flow.page.rect(M, flow.y, width, 18, { fill: BRAND.blue });
    let cx = M;
    columns.forEach((c, i) => {
      const pad = 6;
      const tx = c.align === "right" ? cx + widths[i] - pad : c.align === "center" ? cx + widths[i] / 2 : cx + pad;
      flow.page.text(fit(c.header, widths[i] - 2 * pad, size, true), tx, flow.y + 12, { size, bold: true, color: BRAND.white, align: c.align || "left" });
      cx += widths[i];
    });
    flow.page.rect(M, flow.y + 18, width, 1.6, { fill: BRAND.gold });
    flow.y += 19.6;
  };
  const row = (values, index, bold = false) => {
    flow.page.rect(M, flow.y, width, rowH, { fill: bold ? BRAND.bluePale : index % 2 ? "F6F5F1" : BRAND.white });
    let cx = M;
    columns.forEach((c, i) => {
      const pad = 6;
      const tx = c.align === "right" ? cx + widths[i] - pad : c.align === "center" ? cx + widths[i] / 2 : cx + pad;
      const cell = values[i];
      flow.page.text(fit(cell ?? "", widths[i] - 2 * pad, size, bold), tx, flow.y + rowH / 2 + size * 0.34, { size, bold, align: c.align || "left", color: c.color?.(cell) || NAVY });
      cx += widths[i];
    });
    flow.page.line(M, flow.y + rowH, M + width, flow.y + rowH, { color: LINE, lw: 0.5 });
    flow.y += rowH;
  };
  flow.ensure((title ? 34 : 20) + rowH * 3 + topGap);
  flow.y += topGap;
  if (title) { flow.page.text(title, M, flow.y + 8, { size: 11, bold: true }); flow.y += 16; }
  header();
  shown.forEach((values, index) => {
    if (flow.y + rowH > H - 44) { flow.newPage(); header(); }
    row(values, index);
  });
  if (totals) { if (flow.y + rowH > H - 44) { flow.newPage(); header(); } row(totals, 0, true); }
  if (note) { flow.page.text(note, M, flow.y + 12, { size: 7.5, italic: true, color: MUTED }); flow.y += 16; }
  if (maxRows && rows.length > maxRows) {
    flow.page.text(`Se muestran las primeras ${thousands(maxRows)} de ${thousands(rows.length)} filas. El detalle completo está en el archivo de Excel.`, M, flow.y + 12, { size: 7.5, italic: true, color: MUTED });
    flow.y += 16;
  }
}

/**
 * model: { title, subtitle, generatedAt, kpis[{label,value,note,accent}], insights[], charts[{spec,size}],
 *          tables[{title,columns,rows,totals}], detail{title,columns,rows,maxRows}, guide[] }
 */
export async function renderReportPdf(model, { logo: logoBytes } = {}) {
  const pdf = new Pdf({ title: model.title });
  const meta = inspectJpeg(logoBytes);
  const logo = meta && (meta.components === 1 || meta.components === 3) ? logoBytes : null;
  if (logo) pdf.addJpeg("Logo", logo, meta.width, meta.height, meta.components);
  const flow = { page: null, y: 0 };
  flow.ensure = (height) => { if (flow.y + height > H - 44) flow.newPage(); };
  flow.newPage = () => {
    flow.page = pdf.addPage(W, H);
    flow.page.rect(0, 0, W, 30, { fill: NAVY });
    flow.page.rect(0, 30, W, 3, { fill: BRAND.gold });
    if (logo) flow.page.image("Logo", M, 5, 20, 20, { circle: true });
    const wordmarkX = M + (logo ? 24 : 0);
    flow.page.text("P.P.S.", wordmarkX, 20, { size: 11, bold: true, color: BRAND.gold });
    const titleX = M + (logo ? 62 : 38);
    flow.page.text(fit(model.title, W - M - titleX - 105, 10.5, true), titleX, 20, { size: 10.5, bold: true, color: BRAND.white });
    flow.page.text("PROMOCIÓN 2027", W - M, 20, { size: 8, bold: true, color: BRAND.gold, align: "right" });
    flow.y = 50;
  };

  // ---- Portada: insignia oficial y marca institucional P.P.S. ----
  const first = pdf.addPage(W, H);
  flow.page = first;
  first.rect(0, 0, W, 88, { fill: NAVY });
  first.rect(0, 88, W, 4, { fill: BRAND.gold });
  if (logo) first.image("Logo", M, 13, 62, 62, { circle: true });
  const tx = M + (logo ? 76 : 68);
  if (!logo) first.line(M + 58, 20, M + 58, 69, { color: BRAND.gold, lw: 1.2 });
  first.text("P.P.S.", tx, 27, { size: 11, bold: true, color: BRAND.gold });
  first.text(fit(model.title, W - tx - 190, 20, true), tx, 48, { size: 20, bold: true, color: BRAND.white });
  first.text(fit(model.subtitle, W - tx - 190, 9.5), tx, 65, { size: 9.5, color: BRAND.blueSoft });
  first.text("Escuela Secundaria Pedro Pablo Sánchez · La Chorrera", tx, 79, { size: 8, bold: true, color: BRAND.gold });
  first.text("PROMOCIÓN 2027", W - M, 40, { size: 12, bold: true, color: BRAND.gold, align: "right" });
  first.text("Generado el " + formatStamp(model.generatedAt), W - M, 56, { size: 8.5, color: BRAND.blueSoft, align: "right" });
  first.text("Hora de Panamá", W - M, 68, { size: 7.5, italic: true, color: BRAND.blueSoft, align: "right" });

  // ---- Tarjetas de indicadores ----
  const gap = 10, cardW = (CW - gap * 4) / 5;
  model.kpis.forEach((k, i) => {
    const cx = M + i * (cardW + gap), cy = 108;
    first.rect(cx, cy, cardW, 66, { fill: BRAND.white, stroke: LINE });
    first.rect(cx, cy, cardW, 3.5, { fill: k.accent || BRAND.blue });
    first.text(fit(k.label.toUpperCase(), cardW - 20, 6.8, true), cx + 10, cy + 19, { size: 6.8, bold: true, color: MUTED });
    first.text(fit(String(k.value), cardW - 20, k.small ? 11 : 22, true), cx + 10, cy + (k.small ? 40 : 44), { size: k.small ? 11 : 22, bold: true });
    first.text(fit(k.note || "", cardW - 20, 7.2), cx + 10, cy + 58, { size: 7.2, color: MUTED });
  });
  flow.y = 192;

  // ---- Lectura rápida ----
  if (model.insights?.length) {
    const lines = model.insights.flatMap((text) => wrap(text, CW - 40, 9.5).map((line, i) => ({ line, bullet: i === 0 })));
    const boxH = 22 + lines.length * 13.5 + 6;
    first.rect(M, flow.y, CW, boxH, { fill: BRAND.white, stroke: LINE });
    first.rect(M, flow.y, 4, boxH, { fill: BRAND.gold });
    first.rect(M + 4, flow.y, CW - 4, 18, { fill: BRAND.goldPale });
    first.text("LECTURA RÁPIDA", M + 16, flow.y + 12.5, { size: 7.5, bold: true, color: BRAND.amber });
    lines.forEach(({ line, bullet }, i) => {
      const ly = flow.y + 34 + i * 13.5;
      if (bullet) first.circle(M + 19, ly - 3, 2, { fill: BRAND.gold });
      first.text(line, M + 28, ly, { size: 9.5 });
    });
    flow.y += boxH + 14;
  }

  // ---- Gráficos (dos por fila) ----
  const chartH = 214, chartW = (CW - 12) / 2;
  const items = model.charts || [];
  for (let i = 0; i < items.length; ) {
    const full = items[i].size === "full";
    const take = full ? 1 : items[i + 1] && items[i + 1].size !== "full" ? 2 : 1;
    flow.ensure(chartH + 8);
    for (let k = 0; k < take; k += 1) {
      const wide = full || take === 1 && items[i].size === "full";
      drawChart(flow.page, items[i + k].spec, M + k * (chartW + 12), flow.y, wide ? CW : chartW, chartH);
    }
    flow.y += chartH + 12;
    i += take;
  }

  // ---- Tablas resumen y detalle ----
  for (const table of model.tables || []) drawTable(flow, table);
  if (model.detail?.rows.length) {
    flow.newPage();
    drawTable(flow, { ...model.detail, topGap: 0, rowH: 15 });
  }
  if (model.guide?.length) {
    flow.ensure(20 + model.guide.length * 12);
    flow.y += 14;
    model.guide.forEach((text, i) => flow.page.text(fit(text, CW, 7.5), M, flow.y + 10 + i * 11, { size: 7.5, italic: true, color: MUTED }));
  }

  // ---- Pie de página con numeración ----
  pdf.pages.forEach((page, i) => {
    page.line(M, H - 28, W - M, H - 28, { color: LINE });
    page.text(`P.P.S. · Promoción 2027 · ${model.title}`, M, H - 16, { size: 7, color: MUTED });
    page.text(`Página ${i + 1} de ${pdf.pages.length}`, W - M, H - 16, { size: 7, color: MUTED, align: "right" });
  });
  return pdf.toBytes();
}
