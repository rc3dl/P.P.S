import { BRAND } from "../theme.js";
import { sheetRange } from "../xml.js";
import { toSerial } from "../workbook.js";
import { createPanel, createAnalysis, analysisTable, dataSheet, miniTable, dayLabel, cellBase, wrapped, centered, DATE_TIME, DATE_ONLY, toneRules } from "../dashboard.js";
import { renderReportPdf, thousands } from "../pdf-report.js";
import { newWorkbook, pctText, HOW_TO, CONFIDENTIAL, short, uniqueFormula } from "./common.js";

const T = "Auditoria";
const NAV = ["Panel", "Actividad", "Datos"].map((s) => ({ label: s, sheet: s }));
const DAYS = 30, FIRST = 9, TOPN = 8, MAX_ACTORS = 12;
const ACTIONS = ["Creación", "Actualización", "Eliminación"];
const ACTION_LABEL = { INSERT: "Creación", UPDATE: "Actualización", DELETE: "Eliminación" };
const AREA_LABEL = {
  participants: "Participantes", voting_proposals: "Propuestas", voting_options: "Opciones de voto", votes: "Votos", vote_tallies: "Recuento de votos",
  admin_invites: "Invitaciones", user_roles: "Roles", staff_permission_overrides: "Permisos del equipo", app_settings: "Ajustes", admin_audit_log: "Auditoría",
};
const FIELD_LABEL = { first_name: "nombre", second_name: "segundo nombre", last_name: "apellido", second_last_name: "segundo apellido", email: "correo", group_name: "grupo", academic_year: "grado", is_active: "activo", status: "estado", title: "título", category: "categoría", role: "rol", permission: "permiso", results_published: "resultados públicos", starts_at: "inicio", ends_at: "cierre" };
const SKIP = new Set(["id", "user_id", "created_at", "updated_at", "proposal_id", "option_id", "participant_id", "created_by", "updated_by"]);
const keyToLabel = (serial) => dayLabel(new Date((serial - 25569) * 86400000).toISOString().slice(0, 10));
const humanize = (text) => String(text || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function summarizeChange(data) {
  let value = data;
  if (typeof value === "string") { try { value = JSON.parse(value); } catch { return short(value, 220); } }
  if (!value || typeof value !== "object") return "";
  const parts = Object.entries(value).filter(([key, v]) => !SKIP.has(key) && v !== null && v !== "" && typeof v !== "object")
    .map(([key, v]) => `${FIELD_LABEL[key] || key.replace(/_/g, " ")}: ${short(String(v === true ? "sí" : v === false ? "no" : v), 40)}`);
  return short(parts.join(" · "), 220);
}

function prepare({ audit }) {
  const rows = audit.map((a, i) => ({
    n: i + 1, createdAt: a.createdAt, action: ACTION_LABEL[a.action] || humanize(a.action), area: AREA_LABEL[a.table] || humanize(a.table), table: a.table || "", actor: a.actor || "Sistema",
    summary: summarizeChange(a.data), recordId: a.recordId || "", json: typeof a.data === "string" ? a.data : JSON.stringify(a.data ?? {}),
    day: a.createdAt ? Math.floor(toSerial(a.createdAt)) : null,
  }));
  const total = rows.length, count = (label) => rows.filter((r) => r.action === label).length;
  const created = count("Creación"), updated = count("Actualización"), deleted = count("Eliminación");
  const rank = (field) => {
    const map = new Map();
    rows.forEach((r) => map.set(r[field], (map.get(r[field]) || 0) + 1));
    return [...map.entries()].map(([name, n], order) => ({ name, n, order })).sort((a, b) => b.n - a.n || a.order - b.order);
  };
  const areas = rank("area").map((a, i) => ({ ...a, row: FIRST + i }));
  const actors = rank("actor").slice(0, MAX_ACTORS).map((a, i) => ({ ...a, key: `R${i + 1}`, row: FIRST + i }));
  const actorKey = new Map(rank("actor").map((a, i) => [a.name, `R${i + 1}`]));
  rows.forEach((r) => { r.key = actorKey.get(r.actor); });
  const dayKeys = rows.map((r) => r.day).filter((x) => x !== null);
  const maxDay = dayKeys.length ? Math.max(...dayKeys) : 0, minDay = dayKeys.length ? Math.max(Math.min(...dayKeys), maxDay - DAYS + 1) : 0;
  const days = [];
  for (let day = minDay; dayKeys.length && day <= maxDay; day += 1) {
    const set = rows.filter((r) => r.day === day), c = (l) => set.filter((r) => r.action === l).length;
    days.push({ day, label: keyToLabel(day), cre: c("Creación"), upd: c("Actualización"), del: c("Eliminación"), total: set.length });
  }
  const peak = days.reduce((m, x) => (x.total > m.total ? x : m), days[0] || { total: 0 });
  const top = actors[0];
  const insights = [
    !days.length || peak.total === 0 ? "Aún no hay actividad en el filtro actual." : `Día con más actividad: ${peak.label} (${peak.total} ${peak.total === 1 ? "evento" : "eventos"}).`,
    !top || top.n === 0 ? "Sin responsables en el filtro actual." : `Responsable más activo: ${top.name} (${top.n} ${top.n === 1 ? "evento" : "eventos"}).`,
    `Las actualizaciones son ${pctText(updated, total)} de los eventos; ${deleted} ${deleted === 1 ? "eliminación" : "eliminaciones"} en el período.`,
  ];
  return { rows, total, created, updated, deleted, areas, actors, days, insights, responsibles: new Set(rows.map((r) => r.actor)).size };
}

function charts(d) {
  const dl = FIRST + Math.max(d.days.length, 1) - 1, an = Math.min(TOPN, Math.max(d.areas.length, 1)), rn = Math.min(TOPN, Math.max(d.actors.length, 1));
  const ac = FIRST + Math.max(d.areas.length, 1) + 2;
  return [
    { spec: { type: "column", stacked: true, title: "Actividad por día (últimos 30 días)", gap: 35, labels: false, pdfLabels: true, categories: { ref: sheetRange("Actividad", 2, FIRST, dl), values: d.days.map((x) => x.label) },
      series: [
        { name: "Creaciones", ref: sheetRange("Actividad", 3, FIRST, dl), values: d.days.map((x) => x.cre), color: BRAND.green },
        { name: "Actualizaciones", ref: sheetRange("Actividad", 4, FIRST, dl), values: d.days.map((x) => x.upd), color: BRAND.blue },
        { name: "Eliminaciones", ref: sheetRange("Actividad", 5, FIRST, dl), values: d.days.map((x) => x.del), color: BRAND.red }] } },
    { spec: { type: "bar", title: "Áreas con más actividad", legend: false, gap: 35, categories: { ref: sheetRange("Actividad", 9, FIRST, FIRST + an - 1), values: d.areas.slice(0, an).map((a) => a.name) },
      series: [{ name: "Eventos", ref: sheetRange("Actividad", 10, FIRST, FIRST + an - 1), values: d.areas.slice(0, an).map((a) => a.n), color: BRAND.blue }] } },
    { spec: { type: "doughnut", title: "Tipos de acción", categories: { ref: sheetRange("Actividad", 9, ac + 1, ac + 3), values: ACTIONS },
      series: [{ name: "Acciones", ref: sheetRange("Actividad", 10, ac + 1, ac + 3), values: [d.created, d.updated, d.deleted], colors: [BRAND.green, BRAND.blue, BRAND.red] }] } },
    { spec: { type: "bar", title: "Responsables con más actividad", legend: false, gap: 35, categories: { ref: sheetRange("Actividad", 12, FIRST, FIRST + rn - 1), values: d.actors.slice(0, rn).map((a) => short(a.name, 30)) },
      series: [{ name: "Eventos", ref: sheetRange("Actividad", 13, FIRST, FIRST + rn - 1), values: d.actors.slice(0, rn).map((a) => a.n), color: BRAND.gold }] } },
  ];
}

export async function buildAuditWorkbook(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const d = prepare(input);
  const wb = newWorkbook("Auditoría administrativa", "Registro de cambios del panel administrativo");
  const { sheet: panel, flow } = createPanel(wb, { title: "Auditoría administrativa", subtitle: "Quién cambió qué, cuándo y en qué área del sistema", generatedAt, logo, nav: NAV });
  const dlist = d.days.length ? d.days : [{ day: 0, label: "—", cre: 0, upd: 0, del: 0, total: 0 }];
  const alist = d.areas.length ? d.areas : [{ name: "—", n: 0 }], rlist = d.actors.length ? d.actors : [{ name: "—", n: 0, key: "—" }];
  const dl = FIRST + dlist.length - 1, al = FIRST + alist.length - 1, rl = FIRST + rlist.length - 1, ac = al + 3;
  const act = createAnalysis(wb, "Actividad", { title: "Actividad del equipo", subtitle: "Se recalcula con los filtros del Panel · fórmulas sobre la tabla “Auditoria”", widths: [14, 13, 15, 13, 10, 12, 3, 26, 12, 3, 30, 12, 10], totalRows: Math.max(dl, rl, ac + 5) + 4, logo, nav: NAV });
  const data = dataSheet(wb, {
    tableName: T, title: "Auditoría administrativa · detalle", logo, nav: NAV, generatedAt,
    columns: [
      { header: "N.º", width: 7, style: centered }, { header: "Fecha", width: 22, style: { ...cellBase, numFmt: DATE_TIME } }, { header: "Acción", width: 16, style: centered }, { header: "Área", width: 20, style: cellBase },
      { header: "Responsable", width: 28, style: cellBase }, { header: "Resumen del cambio", width: 70, style: wrapped }, { header: "ID del registro", width: 38, style: cellBase },
      { header: "Tabla técnica", width: 24, style: cellBase }, { header: "Datos completos (JSON)", width: 50, style: cellBase },
      { header: "Día", hidden: true, style: { numFmt: DATE_ONLY } }, { header: "Clave responsable", hidden: true }, { header: "Visible", hidden: true, formula: `SUBTOTAL(103,${T}[[#This Row],[N.º]])` },
    ],
    rows: d.rows.map((r) => [r.n, r.createdAt ? new Date(r.createdAt) : null, r.action, r.area, r.actor, r.summary, r.recordId, r.table, r.json, r.day, r.key, 1]),
  });
  data.sheet.addConditional(`C${data.first}:C${data.last}`, toneRules({ "Creación": "good", "Actualización": "info", "Eliminación": "bad" }));

  const col = (name) => `${T}[${name}]`;
  const cnt = (field, ref, action) => `COUNTIFS(${col(field)},${ref}${action ? `,${col("Acción")},"${action}"` : ""},${col("Visible")},1)`;
  analysisTable(act, {
    top: FIRST - 1,
    columns: [{ header: "Día" }, { header: "Creaciones", numFmt: "#,##0" }, { header: "Actualizaciones", numFmt: "#,##0" }, { header: "Eliminaciones", numFmt: "#,##0" }, { header: "Total", numFmt: "#,##0" }, { header: "Clave (apoyo)", muted: true, numFmt: "0" }],
    rows: dlist.map((x, i) => { const r = FIRST + i; return [x.label, { f: cnt("Día", `$G${r}`, "Creación"), v: x.cre }, { f: cnt("Día", `$G${r}`, "Actualización"), v: x.upd }, { f: cnt("Día", `$G${r}`, "Eliminación"), v: x.del }, { f: `C${r}+D${r}+E${r}`, v: x.total }, x.day]; }),
  });
  analysisTable(act, {
    top: FIRST - 1, left: 9, columns: [{ header: "Área", h: "left" }, { header: "Eventos", numFmt: "#,##0" }],
    rows: alist.map((a, i) => [a.name, { f: cnt("Área", `$I${FIRST + i}`), v: a.n }]),
  });
  miniTable(act, { col: 9, top: ac, header: "Tipo de acción", valueHeader: "Eventos", items: ACTIONS.map((a) => [a, cnt("Acción", `"${a}"`), [d.created, d.updated, d.deleted][ACTIONS.indexOf(a)]]) });
  analysisTable(act, {
    top: FIRST - 1, left: 12, columns: [{ header: "Responsable", h: "left" }, { header: "Eventos", numFmt: "#,##0" }, { header: "Clave (apoyo)", muted: true }],
    rows: rlist.map((a, i) => [a.name, { f: cnt("Clave responsable", `$N${FIRST + i}`), v: a.n }, a.key]),
  });

  const K = [0, 1, 2, 3, 4].map((i) => flow.kpiRef(i));
  const fday = `Actividad!$F$${FIRST}:$F$${dl}`;
  const pct = (i) => ({ f: `TEXT(IF(${K[0]}=0,0,${K[i]}/${K[0]}),"0%")&" de los eventos"`, v: `${pctText([0, d.created, d.updated, d.deleted][i], d.total)} de los eventos` });
  flow.kpis([
    { label: "Eventos registrados", value: { f: `SUM(${col("Visible")})`, v: d.total }, numFmt: "#,##0", accent: BRAND.blue, jump: "Datos",
      note: { f: `COUNTIF(${fday},">0")&IF(COUNTIF(${fday},">0")=1," día con actividad"," días con actividad")`, v: `${d.days.filter((x) => x.total > 0).length} ${d.days.filter((x) => x.total > 0).length === 1 ? "día con actividad" : "días con actividad"}` } },
    { label: "Creaciones", value: { f: cnt("Acción", '"Creación"'), v: d.created }, numFmt: "#,##0", accent: BRAND.green, note: pct(1) },
    { label: "Actualizaciones", value: { f: cnt("Acción", '"Actualización"'), v: d.updated }, numFmt: "#,##0", accent: BRAND.lilac, note: pct(2) },
    { label: "Eliminaciones", value: { f: cnt("Acción", '"Eliminación"'), v: d.deleted }, numFmt: "#,##0", accent: BRAND.red, note: pct(3) },
    { label: "Responsables", value: { f: uniqueFormula(T, "Clave responsable"), v: d.responsibles }, numFmt: "#,##0", accent: BRAND.navy, note: "personas o procesos distintos" },
  ]);
  const I = d.insights, D = (c) => `Actividad!$${c}$${FIRST}:$${c}$${dl}`, Rr = (c) => `Actividad!$${c}$${FIRST}:$${c}$${rl}`;
  flow.insights([
    { f: `IF(MAX(${D("F")})=0,"Aún no hay actividad en el filtro actual.","Día con más actividad: "&INDEX(${D("B")},MATCH(MAX(${D("F")}),${D("F")},0))&" ("&MAX(${D("F")})&IF(MAX(${D("F")})=1," evento)."," eventos)."))`, v: I[0] },
    { f: `IF(MAX(${Rr("M")})=0,"Sin responsables en el filtro actual.","Responsable más activo: "&INDEX(${Rr("L")},MATCH(MAX(${Rr("M")}),${Rr("M")},0))&" ("&MAX(${Rr("M")})&IF(MAX(${Rr("M")})=1," evento)."," eventos)."))`, v: I[1] },
    { f: `"Las actualizaciones son "&TEXT(IF(${K[0]}=0,0,${K[2]}/${K[0]}),"0%")&" de los eventos; "&${K[3]}&IF(${K[3]}=1," eliminación"," eliminaciones")&" en el período."`, v: I[2] },
  ]);
  flow.filters([
    { table: T, column: "Acción", caption: "Acción", columns: 1, span: [2, 6] },
    { table: T, column: "Área", caption: "Área", columns: 2, span: [8, 14] },
    { table: T, column: "Responsable", caption: "Responsable", columns: 1, span: [16, 20] },
  ]);
  flow.charts(charts(d), "Los gráficos leen la hoja “Actividad” y reaccionan a los filtros.");
  flow.guide([...HOW_TO, `La hoja “Actividad” lista los ${MAX_ACTORS} responsables con más eventos; la hoja “Datos” incluye todos. “Resumen del cambio” es una lectura simplificada de los datos guardados.`, CONFIDENTIAL]);
  return wb.toBytes();
}

export async function buildAuditPdf(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const d = prepare(input), n = thousands, stamp = (x) => (x ? new Intl.DateTimeFormat("es-PA", { timeZone: "America/Panama", dateStyle: "medium", timeStyle: "short" }).format(new Date(x)) : "—");
  const dayCount = d.days.filter((x) => x.total > 0).length;
  return renderReportPdf({
    title: "Auditoría administrativa", subtitle: "Quién cambió qué, cuándo y en qué área del sistema", generatedAt,
    kpis: [
      { label: "Eventos registrados", value: n(d.total), note: `${dayCount} ${dayCount === 1 ? "día con actividad" : "días con actividad"}`, accent: BRAND.blue },
      { label: "Creaciones", value: n(d.created), note: `${pctText(d.created, d.total)} de los eventos`, accent: BRAND.green },
      { label: "Actualizaciones", value: n(d.updated), note: `${pctText(d.updated, d.total)} de los eventos`, accent: BRAND.lilac },
      { label: "Eliminaciones", value: n(d.deleted), note: `${pctText(d.deleted, d.total)} de los eventos`, accent: BRAND.red },
      { label: "Responsables", value: n(d.responsibles), note: "personas o procesos distintos", accent: BRAND.navy }],
    insights: d.insights, charts: charts(d),
    tables: [{ title: "Actividad por responsable", widthRatio: 0.7, columns: [{ header: "Responsable", weight: 3 }, { header: "Eventos", align: "center" }], rows: d.actors.map((a) => [a.name, n(a.n)]) }],
    detail: { title: "Registro de actividad", maxRows: 1500,
      columns: [{ header: "N.º", align: "center", weight: 0.5 }, { header: "Fecha", weight: 1.6 }, { header: "Acción", align: "center", weight: 1.1 }, { header: "Área", weight: 1.3 }, { header: "Responsable", weight: 1.8 }, { header: "Resumen del cambio", weight: 4.2 }],
      rows: d.rows.map((r) => [String(r.n), stamp(r.createdAt), r.action, r.area, r.actor, r.summary]) },
    guide: [CONFIDENTIAL],
  }, { logo });
}
