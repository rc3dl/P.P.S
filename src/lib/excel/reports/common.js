import { analysisTable } from "../dashboard.js";
import { Workbook } from "../workbook.js";

export const pctText = (part, whole) => `${Math.round((whole ? part / whole : 0) * 100)}%`;
export const ratio = (part, whole) => (whole ? part / whole : 0);
export const countBy = (items, key) => items.reduce((map, item) => map.set(key(item), (map.get(key(item)) || 0) + 1), new Map());
export const plural = (n, one, many) => `${n.toLocaleString("es-PA")} ${n === 1 ? one : many}`;

export function newWorkbook(title, subject) {
  return new Workbook({ title, subject, footer: "P.P.S. · Promoción 2027 · " + title });
}

// Texto para el pie del panel: cómo usar el informe y aviso de confidencialidad.
export const HOW_TO = [
  "Cómo usar este informe: haz clic en los botones de “Filtros” (Ctrl + clic selecciona varios). Las tarjetas, los gráficos, los resúmenes y la hoja “Datos” se actualizan juntos.",
  "Para quitar un filtro, pulsa el icono del embudo tachado de su esquina superior derecha. Los segmentadores requieren Excel 2013 o superior para escritorio.",
];
export const CONFIDENTIAL = "Documento interno de P.P.S. con datos de estudiantes. Compártelo únicamente con el equipo autorizado.";

export const CATEGORIES = Object.freeze({ prenda: "Prenda", nombre: "Nombre", libre: "Libre" });
export const categoryLabel = (value) => CATEGORIES[value] || CATEGORIES.libre;

// Mismas etiquetas que muestra el panel administrativo.
export function statusLabel(status, expired = false) {
  if (status === "open" && expired) return "Vencida";
  return ({
    draft: "Borrador", pending_review: "Lista para habilitar", changes_requested: "Necesita ajustes",
    approved: "Habilitada", rejected: "Rechazada", open: "Abierta", closed: "Cerrada",
  })[status] || "Sin estado";
}

export const VOTE_STATUS = Object.freeze({ approved: "Aprobado", pending: "Pendiente", rejected: "Rechazado" });
export const voteStatusLabel = (status) => VOTE_STATUS[status] || VOTE_STATUS.pending;


export const short = (text, max = 44) => (text.length > max ? text.slice(0, max) + "…" : text);
export const dayOf = (iso) => iso;

// Valor de orden de una fila (mayor = primero; el desempate respeta el orden original).
export const orderValue = (value, n) => value + (100000 - n) / 1000000;
// Columna de tabla "Orden…": -1 si la fila no está visible o no cumple la condición extra.
export const orderFormula = (table, valueColumn, extra = "") =>
  `IF(AND(${table}[[#This Row],[Visible]]=1${extra}),N(${table}[[#This Row],[${valueColumn}]])+(100000-${table}[[#This Row],[N.º]])/1000000,-1)`;

// Ranking dinámico "Top N": se reordena solo cuando cambian los filtros.
// items: filas ya ordenadas (para los valores en caché); cada una: { label, extras:[...], value, share, n }
export function rankingTable(sheet, { top, left = 2, n, orderRange, columns, cell, items, total = null }) {
  const helper = String.fromCharCode(64 + left + columns.length);
  const rows = Array.from({ length: n }, (_, i) => {
    const at = top + 1 + i, item = items[i];
    return [...cell({ at, k: i + 1, helper: `$${helper}${at}`, item }),
      { f: `IFERROR(IF(LARGE(${orderRange},${i + 1})<0,0,MATCH(LARGE(${orderRange},${i + 1}),${orderRange},0)),0)`, v: item ? item.row : 0 }];
  });
  return analysisTable(sheet, { top, left, columns: [...columns, { header: "Fila (apoyo)", muted: true }], rows });
}

// Cuenta de elementos distintos entre las filas visibles (se actualiza con los segmentadores).
export const uniqueFormula = (table, key) =>
  `SUMPRODUCT(${table}[Visible]/(COUNTIFS(${table}[${key}],${table}[${key}],${table}[Visible],1)+(1-${table}[Visible])))`;
export const sameSheetRange = (col, first, last) => `$${col}$${first}:$${col}$${last}`;
