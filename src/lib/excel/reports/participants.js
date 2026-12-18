import { BRAND } from "../theme.js";
import { sheetRange } from "../xml.js";
import {
  createPanel, createAnalysis, analysisTable, dataSheet, miniTable, cellBase, centered, DATE_TIME, toneRules,
} from "../dashboard.js";
import { renderReportPdf, thousands } from "../pdf-report.js";
import { newWorkbook, pctText, ratio, HOW_TO, CONFIDENTIAL, rankingTable } from "./common.js";

const T = "Participantes";
const SHEETS = ["Panel", "Por grupo", "Datos"];
const NAV = SHEETS.map((s) => ({ label: s, sheet: s }));
const nameOf = (p) => [p.firstName, p.secondName, p.lastName, p.secondLastName].filter(Boolean).join(" ");
const TOP = 8;

// Cálculos compartidos por el Excel y el PDF.
function prepare({ participants, groupOrder = [] }) {
  const total = participants.length;
  const active = participants.filter((p) => p.active).length;
  const linked = participants.filter((p) => p.linked).length;
  const names = [...new Set(participants.map((p) => p.group || "Sin grupo"))];
  const groups = [...groupOrder.filter((g) => names.includes(g)), ...names.filter((g) => !groupOrder.includes(g))].map((group) => {
    const set = participants.filter((p) => (p.group || "Sin grupo") === group);
    const l = set.filter((p) => p.linked).length;
    return { group, total: set.length, active: set.filter((p) => p.active).length, linked: l, pending: set.length - l };
  });
  if (!groups.length) groups.push({ group: "—", total: 0, active: 0, linked: 0, pending: 0 });
  const first = 9, last = first + groups.length - 1;
  groups.forEach((g, i) => { g.row = first + i; g.pct = ratio(g.linked, g.total); g.order = g.pending > 0 ? g.pending + (1000 - g.row) / 100000 : -1; });
  const ranked = [...groups].filter((g) => g.pending > 0).sort((a, b) => b.order - a.order).slice(0, TOP);
  const pending = total - linked;
  const worst = [...groups].sort((a, b) => b.pending - a.pending || a.row - b.row)[0];
  const withData = groups.filter((g) => g.total > 0);
  const best = withData.reduce((m, g) => (g.pct > m.pct ? g : m), withData[0] || { pct: 0 });
  const low = withData.reduce((m, g) => (g.pct < m.pct ? g : m), withData[0] || { pct: 0 });
  const insights = [
    `Cobertura: ${pctText(linked, total)} de los participantes ya tiene cuenta vinculada y puede votar (${thousands(linked)} de ${thousands(total)}).`,
    pending === 0 ? "Todos los participantes del filtro ya vincularon su cuenta." : `El grupo con más cuentas pendientes es ${worst.group} (${worst.pending} personas); en total faltan ${thousands(pending)}.`,
    withData.length < 2 ? `Filtro actual: ${withData.length} ${withData.length === 1 ? "grupo" : "grupos"} con participantes.` : best.pct === low.pct ? `Todos los grupos con participantes tienen la misma cobertura (${pctText(best.linked, best.total)}).` : `Mejor cobertura: grupo ${best.group} (${pctText(best.linked, best.total)}); menor cobertura: grupo ${low.group} (${pctText(low.linked, low.total)}).`,
  ];
  return { total, active, linked, pending, groups, first, last, ranked, worst, insights, groupCount: withData.length, plan: groupOrder.length || groups.length };
}

function charts(d) {
  const cat = sheetRange("Por grupo", 2, d.first, d.last), labels = d.groups.map((g) => g.group);
  const rankTop = 18;
  return [
    { spec: { type: "column", title: "Cobertura de cuentas por grupo", valueFormat: "pct", legend: false, gap: 40, labels: false, categories: { ref: cat, values: labels },
      series: [{ name: "% con cuenta", ref: sheetRange("Por grupo", 8, d.first, d.last), values: d.groups.map((g) => (g.total ? g.pct : NaN)), color: BRAND.blue }] } },
    { spec: { type: "bar", title: `Grupos con más cuentas pendientes (top ${TOP})`, legend: false, gap: 35,
      categories: { ref: sheetRange("Por grupo", 11, rankTop + 1, rankTop + TOP), values: Array.from({ length: TOP }, (_, i) => (d.ranked[i] ? `Grupo ${d.ranked[i].group}` : "")) },
      series: [{ name: "Sin cuenta", ref: sheetRange("Por grupo", 12, rankTop + 1, rankTop + TOP), values: Array.from({ length: TOP }, (_, i) => (d.ranked[i] ? d.ranked[i].pending : NaN)), color: BRAND.gold }] } },
    { spec: { type: "doughnut", title: "¿Quién ya puede votar?", categories: { ref: sheetRange("Por grupo", 11, 9, 10), values: ["Con cuenta", "Sin cuenta"] },
      series: [{ name: "Cuenta vinculada", ref: sheetRange("Por grupo", 12, 9, 10), values: [d.linked, d.pending], colors: [BRAND.blue, BRAND.gold] }] } },
    { spec: { type: "column", stacked: true, title: "Participantes por grupo", gap: 40, labels: false, pdfLabels: true, categories: { ref: cat, values: labels },
      series: [
        { name: "Con cuenta", ref: sheetRange("Por grupo", 6, d.first, d.last), values: d.groups.map((g) => g.linked), color: BRAND.blue },
        { name: "Sin cuenta", ref: sheetRange("Por grupo", 7, d.first, d.last), values: d.groups.map((g) => g.pending), color: BRAND.gold, labelColor: BRAND.navy },
      ] } },
  ];
}

export async function buildParticipantsWorkbook(input) {
  const { participants, generatedAt = new Date(), logo = null } = input;
  const d = prepare(input);
  const wb = newWorkbook("Directorio de participantes", "Participantes de la Promoción 2027");
  const { sheet: panel, flow } = createPanel(wb, { title: "Directorio de participantes", subtitle: "Estudiantes registrados, estado de su cuenta y distribución por grupo", generatedAt, logo, nav: NAV });
  const analysis = createAnalysis(wb, "Por grupo", {
    title: "Resumen por grupo", subtitle: "Se recalcula con los filtros del Panel · fórmulas sobre la tabla “Participantes”",
    widths: [14, 12, 12, 12, 14, 14, 16, 12, 3, 24, 12, 14, 10], totalRows: Math.max(d.groups.length + 16, 30), logo, nav: NAV,
  });
  const data = dataSheet(wb, {
    tableName: T, title: "Directorio de participantes · detalle", logo, nav: NAV, generatedAt,
    columns: [
      { header: "N.º", width: 7, style: centered },
      { header: "Primer nombre", width: 17, style: cellBase }, { header: "Segundo nombre", width: 17, style: cellBase },
      { header: "Primer apellido", width: 17, style: cellBase }, { header: "Segundo apellido", width: 17, style: cellBase },
      { header: "Nombre completo", width: 36, style: cellBase,
        formula: `TRIM(${T}[[#This Row],[Primer nombre]]&" "&${T}[[#This Row],[Segundo nombre]]&" "&${T}[[#This Row],[Primer apellido]]&" "&${T}[[#This Row],[Segundo apellido]])` },
      { header: "Correo", width: 36, style: cellBase }, { header: "Grado/año", width: 12, style: centered },
      { header: "Grupo", width: 10, style: centered }, { header: "Estado", width: 13, style: centered },
      { header: "Cuenta vinculada", width: 18, style: centered }, { header: "Fecha de alta", width: 22, style: { ...cellBase, numFmt: DATE_TIME } },
      { header: "Visible", hidden: true, formula: `SUBTOTAL(103,${T}[[#This Row],[N.º]])` },
    ],
    rows: participants.map((p, i) => [i + 1, p.firstName, p.secondName || "", p.lastName, p.secondLastName || "", nameOf(p), p.email,
      p.academicYear || "", p.group || "", p.active ? "Activo" : "Inactivo", p.linked ? "Sí" : "No", p.createdAt ? new Date(p.createdAt) : null, 1]),
  });
  data.sheet.addConditional(`J${data.first}:J${data.last}`, toneRules({ Activo: "good", Inactivo: "mute" }));
  data.sheet.addConditional(`K${data.first}:K${data.last}`, toneRules({ "Sí": "good", No: "warn" }));

  // ---- Hoja "Por grupo" ----
  const col = (name) => `${T}[${name}]`;
  const { first, last } = d;
  const hRange = `$H$${first}:$H$${last}`, gRange = `$G$${first}:$G$${last}`, bRange = `$B$${first}:$B$${last}`, cRange = `$C$${first}:$C$${last}`;
  analysisTable(analysis, {
    top: first - 1,
    columns: [{ header: "Grupo" }, { header: "Total", numFmt: "#,##0" }, { header: "Activos", numFmt: "#,##0" }, { header: "Inactivos", numFmt: "#,##0" },
      { header: "Con cuenta", numFmt: "#,##0" }, { header: "Sin cuenta", numFmt: "#,##0" }, { header: "% con cuenta", numFmt: "0%" }, { header: "Orden (apoyo)", muted: true }],
    rows: d.groups.map((g) => {
      const r = g.row;
      return [g.group,
        { f: `COUNTIFS(${col("Grupo")},$B${r},${col("Visible")},1)`, v: g.total },
        { f: `COUNTIFS(${col("Grupo")},$B${r},${col("Estado")},"Activo",${col("Visible")},1)`, v: g.active },
        { f: `C${r}-D${r}`, v: g.total - g.active },
        { f: `COUNTIFS(${col("Grupo")},$B${r},${col("Cuenta vinculada")},"Sí",${col("Visible")},1)`, v: g.linked },
        { f: `C${r}-F${r}`, v: g.pending },
        { f: `IF(C${r}=0,"",F${r}/C${r})`, v: g.total ? g.pct : "" },
        { f: `IF(G${r}>0,G${r}+(1000-ROW())/100000,-1)`, v: g.order }];
    }),
    totals: ["Total", ...["C", "D", "E", "F", "G"].map((l, i) => ({ f: `SUM(${l}${first}:${l}${last})`, v: [d.total, d.active, d.total - d.active, d.linked, d.pending][i] })),
      { f: `IF(C${last + 1}=0,0,F${last + 1}/C${last + 1})`, v: ratio(d.linked, d.total) }, ""],
  });
  analysis.addConditional(`H${first}:H${last}`, [{ type: "dataBar", color: BRAND.gold, max: 1 }]);
  const tr = last + 1;
  miniTable(analysis, { col: 11, top: 8, header: "Cuenta vinculada", valueHeader: "Personas", items: [["Con cuenta", `F${tr}`, d.linked], ["Sin cuenta", `G${tr}`, d.pending]] });
  miniTable(analysis, { col: 11, top: 12, header: "Estado", valueHeader: "Personas", items: [["Activos", `D${tr}`, d.active], ["Inactivos", `E${tr}`, d.total - d.active]] });
  const orderRange = `$I$${first}:$I$${last}`;
  rankingTable(analysis, {
    top: 17, left: 11, n: TOP, orderRange, items: d.ranked.map((g) => ({ ...g, row: g.row - first + 1 })),
    columns: [{ header: "Grupos con más pendientes", h: "left" }, { header: "Sin cuenta", numFmt: "#,##0" }, { header: "% con cuenta", numFmt: "0%" }],
    cell: ({ helper, item }) => [
      { f: `IF(${helper}=0,"","Grupo "&INDEX(${bRange},${helper}))`, v: item ? `Grupo ${item.group}` : "" },
      { f: `IF(${helper}=0,"",INDEX(${gRange},${helper}))`, v: item ? item.pending : "" },
      { f: `IF(${helper}=0,"",INDEX(${hRange},${helper}))`, v: item ? item.pct : "" }],
  });

  // ---- Panel ----
  const K = [0, 1, 2, 3, 4].map((i) => flow.kpiRef(i));
  const sc = (range) => `'Por grupo'!${range}`;
  const plural = `COUNTIF(${sc(cRange)},">0")`;
  flow.kpis([
    { label: "Participantes", value: { f: `SUM(${col("Visible")})`, v: d.total }, numFmt: "#,##0", accent: BRAND.blue, jump: "Datos",
      note: { f: `"en "&${plural}&IF(${plural}=1," grupo"," grupos")`, v: `en ${d.groupCount} ${d.groupCount === 1 ? "grupo" : "grupos"}` } },
    { label: "Activos", value: { f: `COUNTIFS(${col("Estado")},"Activo",${col("Visible")},1)`, v: d.active }, numFmt: "#,##0", accent: BRAND.green,
      note: { f: `TEXT(IF(${K[0]}=0,0,${K[1]}/${K[0]}),"0%")&" del total"`, v: `${pctText(d.active, d.total)} del total` } },
    { label: "Con cuenta vinculada", value: { f: `COUNTIFS(${col("Cuenta vinculada")},"Sí",${col("Visible")},1)`, v: d.linked }, numFmt: "#,##0", accent: BRAND.lilac,
      note: { f: `TEXT(IF(${K[0]}=0,0,${K[2]}/${K[0]}),"0%")&" ya puede votar"`, v: `${pctText(d.linked, d.total)} ya puede votar` } },
    { label: "Sin cuenta", value: { f: `${K[0]}-${K[2]}`, v: d.pending }, numFmt: "#,##0", note: "Pendientes de vincular su cuenta", accent: BRAND.gold, jump: "Datos" },
    { label: "Grupos con estudiantes", value: { f: plural, v: d.groupCount }, numFmt: "#,##0", note: `de ${d.plan} grupos del plantel`, accent: BRAND.navy, jump: "Por grupo" },
  ]);
  const I = d.insights;
  const gB = sc(bRange), gG = sc(gRange), gH = sc(hRange);
  flow.insights([
    { f: `"Cobertura: "&TEXT(IF(${K[0]}=0,0,${K[2]}/${K[0]}),"0%")&" de los participantes ya tiene cuenta vinculada y puede votar ("&${K[2]}&" de "&${K[0]}&")."`, v: I[0] },
    { f: `IF(${K[3]}=0,"Todos los participantes del filtro ya vincularon su cuenta.","El grupo con más cuentas pendientes es "&INDEX(${gB},MATCH(MAX(${gG}),${gG},0))&" ("&MAX(${gG})&" personas); en total faltan "&${K[3]}&".")`, v: I[1] },
    { f: `IF(COUNT(${gH})<2,"Filtro actual: "&COUNT(${gH})&IF(COUNT(${gH})=1," grupo"," grupos")&" con participantes.",IF(MAX(${gH})=MIN(${gH}),"Todos los grupos con participantes tienen la misma cobertura ("&TEXT(MAX(${gH}),"0%")&").","Mejor cobertura: grupo "&INDEX(${gB},MATCH(MAX(${gH}),${gH},0))&" ("&TEXT(MAX(${gH}),"0%")&"); menor cobertura: grupo "&INDEX(${gB},MATCH(MIN(${gH}),${gH},0))&" ("&TEXT(MIN(${gH}),"0%")&")."))`, v: I[2] },
  ]);
  flow.filters([
    { table: T, column: "Grupo", caption: "Grupo", columns: 13, span: [2, 12] },
    { table: T, column: "Estado", caption: "Estado", columns: 1, span: [14, 16] },
    { table: T, column: "Cuenta vinculada", caption: "Cuenta vinculada", columns: 1, span: [18, 20] },
  ]);
  flow.charts(charts(d), "Los gráficos leen la hoja “Por grupo” y reaccionan a los filtros.");
  flow.guide([...HOW_TO, "Hojas del libro: Panel (este resumen) · Por grupo (tabla de apoyo y ranking) · Datos (lista completa). Usa la barra azul de arriba para moverte entre hojas.", CONFIDENTIAL]);
  return wb.toBytes();
}

export async function buildParticipantsPdf(input) {
  const { generatedAt = new Date(), logo = null, participants } = input;
  const d = prepare(input);
  const n = (v) => thousands(v);
  return renderReportPdf({
    title: "Directorio de participantes", subtitle: "Estudiantes registrados, estado de su cuenta y distribución por grupo", generatedAt,
    kpis: [
      { label: "Participantes", value: n(d.total), note: `en ${d.groupCount} ${d.groupCount === 1 ? "grupo" : "grupos"}`, accent: BRAND.blue },
      { label: "Activos", value: n(d.active), note: `${pctText(d.active, d.total)} del total`, accent: BRAND.green },
      { label: "Con cuenta vinculada", value: n(d.linked), note: `${pctText(d.linked, d.total)} ya puede votar`, accent: BRAND.lilac },
      { label: "Sin cuenta", value: n(d.pending), note: "Pendientes de vincular su cuenta", accent: BRAND.gold },
      { label: "Grupos con estudiantes", value: n(d.groupCount), note: `de ${d.plan} grupos del plantel`, accent: BRAND.navy },
    ],
    insights: d.insights, charts: charts(d),
    tables: [{
      title: "Resumen por grupo", widthRatio: 0.8,
      columns: ["Grupo", "Total", "Activos", "Inactivos", "Con cuenta", "Sin cuenta", "% con cuenta"].map((header, i) => ({ header, align: i ? "center" : "left" })),
      rows: d.groups.map((g) => [g.group, n(g.total), n(g.active), n(g.total - g.active), n(g.linked), n(g.pending), g.total ? pctText(g.linked, g.total) : "—"]),
      totals: ["Total", n(d.total), n(d.active), n(d.total - d.active), n(d.linked), n(d.pending), pctText(d.linked, d.total)],
    }],
    detail: {
      title: "Detalle de participantes", maxRows: 1500,
      columns: [{ header: "N.º", align: "center", weight: 0.5 }, { header: "Nombre completo", weight: 3 }, { header: "Correo", weight: 3.2 }, { header: "Grado", align: "center", weight: 0.7 }, { header: "Grupo", align: "center", weight: 0.7 },
        { header: "Estado", align: "center", weight: 0.9 }, { header: "Cuenta", align: "center", weight: 0.8 }],
      rows: participants.map((p, i) => [String(i + 1), nameOf(p), p.email, p.academicYear || "", p.group || "", p.active ? "Activo" : "Inactivo", p.linked ? "Sí" : "No"]),
    },
    guide: [CONFIDENTIAL],
  }, { logo });
}
