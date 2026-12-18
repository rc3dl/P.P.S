export const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
export const NS = Object.freeze({
  main: "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
  rel: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  pkgRel: "http://schemas.openxmlformats.org/package/2006/relationships",
  a: "http://schemas.openxmlformats.org/drawingml/2006/main",
  c: "http://schemas.openxmlformats.org/drawingml/2006/chart",
  xdr: "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing",
  mc: "http://schemas.openxmlformats.org/markup-compatibility/2006",
  x14: "http://schemas.microsoft.com/office/spreadsheetml/2009/9/main",
  x15: "http://schemas.microsoft.com/office/spreadsheetml/2010/11/main",
  sle: "http://schemas.microsoft.com/office/drawing/2010/slicer",
  sle15: "http://schemas.microsoft.com/office/drawing/2012/slicer",
});

// Excel rechaza el archivo completo si hay caracteres no válidos en XML.
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
export const MAX_CELL_TEXT = 32767;

export function esc(value) {
  return String(value ?? "")
    .replace(INVALID_XML, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function cellText(value) {
  let text = String(value ?? "").replace(INVALID_XML, "").replace(/\r\n?/g, "\n");
  if (text.length > MAX_CELL_TEXT) text = text.slice(0, MAX_CELL_TEXT - 14) + "… (truncado)";
  // Excel interpreta "_x0041_" como un carácter escapado; se protege el texto literal.
  return text.replace(/_x([0-9A-Fa-f]{4})_/g, "_x005F_x$1_");
}

export function colName(index) {
  let name = "";
  for (let n = index; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export function colIndex(letters) {
  return [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
}

export function parseRef(ref) {
  const match = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!match) throw new Error("Referencia no válida: " + ref);
  return { col: colIndex(match[1]), row: Number(match[2]) };
}

export function parseRange(range) {
  const [first, last = first] = range.split(":");
  return { from: parseRef(first), to: parseRef(last) };
}

export const cellRef = (col, row) => colName(col) + row;
export const absRef = (col, row) => "$" + colName(col) + "$" + row;
export const sheetRange = (sheet, col, fromRow, toRow) =>
  "'" + sheet.replace(/'/g, "''") + "'!" + absRef(col, fromRow) + ":" + absRef(col, toRow);
