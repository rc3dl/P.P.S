// Piezas visuales compartidas por los cinco informes: banda de cabecera con la insignia,
// barra de navegación entre hojas, tarjetas de indicadores, lectura rápida, filtros y gráficos.
import { BRAND } from "./theme.js";
import { cellRef, colName } from "./xml.js";

export const NAV = "202B45"; // marino secundario de la identidad Seda nocturna
const CARD_COLUMNS = [[2, 4], [6, 8], [10, 12], [14, 16], [18, 20]];
const PANEL_WIDTHS = { 1: 2.3, 5: 1.8, 9: 1.8, 13: 1.8, 17: 1.8, 21: 2.3 };
export const PANEL_LAST_COL = 21;
const line = { style: "thin", color: BRAND.line };
const FONT_BASE = { color: BRAND.navy };
const rangeOf = (c1, r1, c2, r2) => `${cellRef(c1, r1)}:${cellRef(c2, r2)}`;

export function formatStamp(date) {
  return new Intl.DateTimeFormat("es-PA", { timeZone: "America/Panama", dateStyle: "long", timeStyle: "short" }).format(date);
}
export function dayKey(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" }).format(date);
}
export function dayLabel(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("es-PA", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(Date.UTC(y, m - 1, d))).replace(".", "");
}

// ---- Barra de navegación (pastillas con vínculo a cada hoja) ---------------------------------
function navBar(sheet, row, { items, current, fromCol, toCol, minWidth = 15 }) {
  sheet.row(row, 26);
  let col = fromCol;
  for (const item of items) {
    if (col > toCol) break;
    let end = col, width = sheet.columnWidth(col);
    while (width < minWidth && end < toCol) { end += 1; width += sheet.columnWidth(end); }
    const active = item.sheet === current;
    const style = {
      font: { size: 9, bold: true, color: active ? BRAND.navy : BRAND.white }, fill: active ? BRAND.gold : BRAND.blueStrong,
      align: { h: "center", v: "center" }, border: { left: { style: "thick", color: NAV }, right: { style: "thick", color: NAV } },
    };
    const range = rangeOf(col, row, end, row);
    sheet.merge(range, item.label, style);
    if (!active) sheet.jump(range, item.sheet);
    col = end + 1;
  }
}

// ---- Cabecera ----------------------------------------------------------------------------------
// Panel y hojas de análisis: banda marino, marca tipográfica 27, título, navegación y línea dorada.
export function banner(sheet, { title, subtitle, firstCol = 2, lastCol, logo, generatedAt, nav, current, right = false }) {
  sheet.row(1, 8).row(2, 30).row(3, 18).row(4, 18).row(5, 26).row(6, 4).row(7, 12);
  sheet.paint(rangeOf(firstCol, 2, lastCol, 4), { fill: BRAND.navy });
  sheet.paint(rangeOf(firstCol, 5, lastCol, 5), { fill: NAV });
  sheet.paint(rangeOf(firstCol, 6, lastCol, 6), { fill: BRAND.gold });
  const textEnd = right ? lastCol - 6 : lastCol;
  sheet.merge(rangeOf(firstCol + 1, 2, textEnd, 2), title, { font: { size: 20, bold: true, color: BRAND.white }, fill: BRAND.navy, align: { h: "left", v: "bottom" } });
  sheet.merge(rangeOf(firstCol + 1, 3, textEnd, 3), subtitle, { font: { size: 10, color: BRAND.blueSoft }, fill: BRAND.navy, align: { h: "left", v: "center" } });
  sheet.merge(rangeOf(firstCol + 1, 4, textEnd, 4), "Escuela Secundaria Pedro Pablo Sánchez · La Chorrera", { font: { size: 9, bold: true, color: BRAND.gold }, fill: BRAND.navy, align: { h: "left", v: "top" } });
  if (right) {
    sheet.merge(rangeOf(textEnd + 1, 2, lastCol, 2), "PROMOCIÓN 2027", { font: { size: 11, bold: true, color: BRAND.gold }, fill: BRAND.navy, align: { h: "right", v: "bottom", indent: 1 } });
    sheet.merge(rangeOf(textEnd + 1, 3, lastCol, 3), generatedAt ? "Generado el " + formatStamp(generatedAt) : "", { font: { size: 9, color: BRAND.blueSoft }, fill: BRAND.navy, align: { h: "right", v: "center", indent: 1 } });
    sheet.merge(rangeOf(textEnd + 1, 4, lastCol, 4), "Hora de Panamá", { font: { size: 8, italic: true, color: BRAND.blueSoft }, fill: BRAND.navy, align: { h: "right", v: "top", indent: 1 } });
  }
  if (logo) {
    sheet.addImage({ bytes: logo, extension: "png", description: "Insignia oficial de la Escuela Secundaria Pedro Pablo Sánchez", shape: "ellipse" }, cellRef(firstCol, 2), 62, 62, [9, 9]);
  } else {
    sheet.merge(rangeOf(firstCol, 2, firstCol, 4), "P.P.S.", {
      font: { size: 14, bold: true, color: BRAND.gold }, fill: BRAND.navy,
      align: { h: "center", v: "center" },
    });
  }
  if (nav) navBar(sheet, 5, { items: nav, current, fromCol: firstCol, toCol: lastCol });
  return 8; // primera fila libre
}

export function createPanel(workbook, { name = "Panel", title, subtitle, generatedAt, logo, nav, totalRows = 80 }) {
  const sheet = workbook.addSheet(name, { gridLines: false, zoom: 90, tabColor: BRAND.blue, fitHeight: 1 });
  for (let col = 1; col <= PANEL_LAST_COL; col += 1) sheet.column(col, PANEL_WIDTHS[col] ?? 10.2);
  sheet.paint(rangeOf(1, 1, PANEL_LAST_COL, totalRows), { fill: BRAND.bg, font: FONT_BASE });
  const next = banner(sheet, { title, subtitle, lastCol: 20, logo, generatedAt, nav, current: name, right: true });
  return { sheet, flow: panelFlow(sheet, next) };
}

function box(sheet, c1, r1, c2, r2, { accent, fill = BRAND.white }) {
  for (let row = r1; row <= r2; row += 1) {
    for (let col = c1; col <= c2; col += 1) {
      const border = {};
      if (col === c1) border.left = accent && row > r1 ? line : line;
      if (col === c2) border.right = line;
      if (row === r1) border.top = accent ? { style: "thick", color: accent } : line;
      if (row === r2) border.bottom = line;
      sheet.setAt(col, row, undefined, { fill, border });
    }
  }
}

export function section(sheet, row, title, hint) {
  sheet.row(row, 26);
  sheet.merge(rangeOf(2, row, 20, row), title, { font: { size: 13, bold: true, color: BRAND.navy }, align: { h: "left", v: "bottom" }, border: { bottom: { style: "medium", color: BRAND.gold } } });
  if (hint) {
    sheet.row(row + 1, 20);
    sheet.merge(rangeOf(2, row + 1, 20, row + 1), hint, { font: { size: 9, italic: true, color: BRAND.muted }, align: { h: "left", v: "center", wrap: true } });
  }
}

// Secuencia vertical del panel: cada bloque avanza el cursor y devuelve referencias útiles.
function panelFlow(sheet, start) {
  let row = start;
  const flow = {
    get row() { return row; },
    // Celda donde quedará el valor de la tarjeta i (se puede consultar antes de llamar a kpis).
    kpiRef(index) { return cellRef(CARD_COLUMNS[index][0], row + 1); },
    kpis(cards) {
      sheet.row(row, 20).row(row + 1, 40).row(row + 2, 20);
      cards.forEach((card, index) => {
        const [c1, c2] = CARD_COLUMNS[index];
        box(sheet, c1, row, c2, row + 2, { accent: card.accent || BRAND.blue });
        sheet.merge(rangeOf(c1, row, c2, row), card.label.toUpperCase(), { font: { size: 8, bold: true, color: BRAND.muted }, align: { h: "left", v: "bottom", indent: 1 } });
        sheet.merge(rangeOf(c1, row + 1, c2, row + 1), card.value, { font: { size: card.small ? 13 : 26, bold: true, color: card.color || BRAND.navy }, numFmt: card.numFmt, align: { h: "left", v: "center", indent: 1, wrap: Boolean(card.small) } });
        sheet.merge(rangeOf(c1, row + 2, c2, row + 2), card.note ?? "", { font: { size: 9, color: BRAND.muted }, align: { h: "left", v: "top", indent: 1 } });
        if (card.jump) sheet.jump(rangeOf(c1, row, c2, row + 2), card.jump, "Ver el detalle en " + card.jump);
      });
      const valueRow = row + 1;
      row += 4;
      return (index) => cellRef(CARD_COLUMNS[index][0], valueRow);
    },
    // “Lectura rápida”: frases calculadas con los datos (fórmulas en Excel, texto en PDF).
    insights(lines) {
      sheet.row(row, 24);
      sheet.merge(rangeOf(2, row, 20, row), "LECTURA RÁPIDA", { font: { size: 9, bold: true, color: BRAND.amber }, fill: BRAND.goldPale, align: { h: "left", v: "center", indent: 1 }, border: { top: { style: "thick", color: BRAND.gold }, left: line, right: line } });
      lines.forEach((text, i) => {
        sheet.row(row + 1 + i, 22);
        sheet.merge(rangeOf(2, row + 1 + i, 20, row + 1 + i), text, { font: { size: 11, color: BRAND.navy }, fill: BRAND.white, align: { h: "left", v: "center", indent: 1, wrap: true }, border: { left: line, right: line, ...(i === lines.length - 1 ? { bottom: line } : {}) } });
      });
      row += lines.length + 2;
    },
    filters(defs) {
      section(sheet, row, "Filtros", "Elige una o varias opciones: tarjetas, lectura rápida, gráficos y la hoja de datos se ajustan juntos.");
      const top = row + 2, bottom = top + 4;
      for (let r = top; r <= bottom; r += 1) sheet.row(r, 22);
      defs.forEach(({ span, ...def }) => sheet.addSlicer({ ...def, anchor: rangeOf(span[0], top, span[1], bottom) }));
      row = bottom + 2;
    },
    // Cuadrícula de gráficos de 2 columnas (mitad izquierda B–J, mitad derecha L–T) o ancho completo.
    charts(items, hint = "Los gráficos leen las hojas de resumen y reaccionan a los filtros.") {
      section(sheet, row, "Gráficos", hint);
      let top = row + 2, side = 0;
      const height = 15;
      for (const item of items) {
        const full = item.size === "full";
        if (full && side === 1) { top += height + 1; side = 0; }
        const [c1, c2] = full ? [2, 20] : side === 0 ? [2, 10] : [12, 20];
        for (let r = top; r < top + height; r += 1) sheet.row(r, 19);
        sheet.addChart(item.spec, rangeOf(c1, top, c2, top + height - 1));
        if (full || side === 1) { top += height + 1; side = 0; } else side = 1;
      }
      if (side === 1) top += height + 1;
      row = top;
    },
    guide(lines) {
      section(sheet, row, "Guía rápida");
      lines.forEach((text, i) => {
        sheet.row(row + 2 + i, 20);
        sheet.merge(rangeOf(2, row + 2 + i, 20, row + 2 + i), text, { font: { size: 9, color: BRAND.muted }, align: { h: "left", v: "center", wrap: true } });
      });
      row += lines.length + 3;
    },
  };
  return flow;
}

// ---- Hojas de análisis -------------------------------------------------------------------------
export function createAnalysis(workbook, name, { title, subtitle, widths, totalRows = 40, tabColor = BRAND.lilac, logo, nav }) {
  const sheet = workbook.addSheet(name, { gridLines: false, zoom: 100, tabColor, fitHeight: 1 });
  sheet.column(1, 2.3);
  widths.forEach((width, index) => sheet.column(index + 2, width));
  const last = widths.length + 2;
  sheet.column(last, 2.3);
  sheet.paint(rangeOf(1, 1, last, totalRows), { fill: BRAND.bg, font: FONT_BASE });
  banner(sheet, { title, subtitle, lastCol: last - 1, logo, nav, current: name });
  return sheet;
}

// Tabla de análisis (primera fila de contenido = top). Devuelve filas inicial y final.
export function analysisTable(sheet, { top, columns, rows, totals, label, left = 2 }) {
  if (label) {
    sheet.row(top - 1, 20);
    sheet.setAt(left, top - 1, label, { font: { size: 11, bold: true, color: BRAND.navy }, align: { h: "left", v: "bottom" } });
  }
  sheet.row(top, 24);
  columns.forEach((column, index) => {
    sheet.setAt(left + index, top, column.header, {
      font: { size: 9, bold: true, color: BRAND.white }, fill: BRAND.blue,
      align: { h: index === 0 ? "left" : column.h || "center", indent: index === 0 ? 1 : 0, wrap: true },
    });
  });
  const body = (values, rowIndex, bold = false, fill = BRAND.white) => {
    const row = top + 1 + rowIndex;
    sheet.row(row, 21);
    columns.forEach((column, index) => {
      sheet.setAt(left + index, row, values[index], {
        font: { size: column.muted ? 8 : 10, bold, color: column.muted ? BRAND.muted : BRAND.navy }, fill, numFmt: column.numFmt,
        align: { h: index === 0 ? "left" : column.h || "center", indent: index === 0 ? 1 : 0 },
        border: { bottom: line, ...(bold ? { top: { style: "medium", color: BRAND.gold } } : {}) },
      });
    });
  };
  rows.forEach((values, index) => body(values, index));
  if (totals) body(totals, rows.length, true, BRAND.bluePale);
  return { first: top + 1, last: top + Math.max(rows.length, 1) };
}

export function miniTable(sheet, { col, top, header, valueHeader = "Cantidad", items }) {
  sheet.row(top, 24);
  sheet.setAt(col, top, header, { font: { size: 9, bold: true, color: BRAND.white }, fill: BRAND.blue, align: { h: "left", indent: 1 } });
  sheet.setAt(col + 1, top, valueHeader, { font: { size: 9, bold: true, color: BRAND.white }, fill: BRAND.blue, align: { h: "center" } });
  items.forEach(([label, f, v], i) => {
    const row = top + 1 + i;
    sheet.row(row, 21);
    const border = { bottom: line };
    sheet.setAt(col, row, label, { font: { size: 10, color: BRAND.navy }, fill: BRAND.white, align: { h: "left", indent: 1 }, border });
    sheet.setAt(col + 1, row, { f, v }, { font: { size: 10, bold: true, color: BRAND.navy }, fill: BRAND.white, numFmt: "#,##0", align: { h: "center" }, border });
  });
  return { first: top + 1, last: top + items.length };
}

// ---- Hoja de datos: cabecera compacta + tabla de Excel ------------------------------------------
export const HEADER_STYLE = {
  font: { size: 10, bold: true, color: BRAND.white }, fill: BRAND.blue,
  align: { h: "left", v: "center", indent: 1 }, border: { bottom: { style: "medium", color: BRAND.gold } },
};
const headerFor = (column) => {
  const center = column.style?.align?.h === "center";
  return { ...HEADER_STYLE, align: { h: center ? "center" : "left", v: "center", indent: center ? 0 : 1, wrap: true } };
};
export const HEADER_ROW = 6;

export function dataSheet(workbook, { name = "Datos", tableName, title, columns, rows, logo, nav, generatedAt }) {
  const sheet = workbook.addSheet(name, { gridLines: true, zoom: 100, tabColor: BRAND.gold, freeze: { rows: HEADER_ROW, cols: 0 }, printTitleRows: [HEADER_ROW, HEADER_ROW] });
  const visible = columns.map((c, i) => (c.hidden ? 0 : i + 1)).filter(Boolean);
  const lastCol = Math.max(...visible);
  sheet.row(1, 5).row(2, 28).row(3, 24).row(4, 3).row(5, 6);
  const wide = lastCol >= 8;
  const textEnd = wide ? lastCol - 3 : lastCol;
  sheet.paint(rangeOf(1, 2, lastCol, 2), { fill: BRAND.navy });
  sheet.paint(rangeOf(1, 3, lastCol, 3), { fill: NAV });
  sheet.paint(rangeOf(1, 4, lastCol, 4), { fill: BRAND.gold });
  sheet.merge(rangeOf(2, 2, textEnd, 2), title, { font: { size: 15, bold: true, color: BRAND.white }, fill: BRAND.navy, align: { h: "left", v: "center" } });
  if (wide) sheet.merge(rangeOf(textEnd + 1, 2, lastCol, 2), "PROMOCIÓN 2027 · " + (generatedAt ? new Intl.DateTimeFormat("es-PA", { timeZone: "America/Panama", dateStyle: "medium" }).format(generatedAt) : ""), { font: { size: 9, bold: true, color: BRAND.gold }, fill: BRAND.navy, align: { h: "right", v: "center", indent: 1 } });
  if (logo) sheet.addImage({ bytes: logo, extension: "png", description: "Insignia oficial de la Escuela Secundaria Pedro Pablo Sánchez", shape: "ellipse" }, "A2", 44, 44, [6, 5]);
  if (nav) navBar(sheet, 3, { items: nav, current: name, fromCol: 2, toCol: lastCol, minWidth: 16 });
  const table = sheet.addTable({ name: tableName, at: cellRef(1, HEADER_ROW), columns, rows, headerStyle: headerFor });
  const total = Math.max(rows.length, 1);
  return { sheet, table, first: HEADER_ROW + 1, last: HEADER_ROW + total, rowOf: (i) => HEADER_ROW + 1 + i };
}

export const cellBase = { font: { size: 10, color: BRAND.navy }, align: { v: "center" } };
export const wrapped = { ...cellBase, align: { v: "center", wrap: true } };
export const centered = { ...cellBase, align: { v: "center", h: "center" } };
export const DATE_TIME = "d mmm yyyy, h:mm AM/PM";
export const DATE_ONLY = "d mmm yyyy";

export const TONE = {
  good: { color: BRAND.green, fill: BRAND.greenPale, bold: true },
  warn: { color: BRAND.amber, fill: BRAND.amberPale, bold: true },
  bad: { color: BRAND.red, fill: BRAND.redPale, bold: true },
  info: { color: BRAND.blue, fill: BRAND.bluePale, bold: true },
  mute: { color: BRAND.muted, fill: "F0F0ED", bold: true },
};
export const toneRules = (map) => Object.entries(map).map(([value, tone]) => ({ value, ...TONE[tone] }));
export { colName };
