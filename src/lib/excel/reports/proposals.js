import { BRAND } from "../theme.js";
import { sheetRange } from "../xml.js";
import {
  createPanel, createAnalysis, analysisTable, dataSheet, miniTable, cellBase, wrapped, centered, DATE_TIME, toneRules,
} from "../dashboard.js";
import { renderReportPdf, thousands } from "../pdf-report.js";
import { newWorkbook, pctText, ratio, categoryLabel, statusLabel, HOW_TO, short, rankingTable, orderValue, orderFormula } from "./common.js";

const T = "Propuestas";
const NAV = ["Panel", "Resumen", "Ranking", "Datos"].map((s) => ({ label: s, sheet: s }));
const TOP = 10;
const CATS = ["Prenda", "Nombre", "Libre"];

function prepare({ proposals }) {
  const rows = proposals.map((p, i) => ({
    n: i + 1, category: categoryLabel(p.category), title: p.title || "", description: p.description || "", imageUrl: p.imageUrl || "",
    state: statusLabel(p.status, p.expired), votes: Number.isFinite(p.votes) ? p.votes : null, startsAt: p.startsAt, endsAt: p.endsAt, published: p.resultsPublished ? "Sí" : "No",
  }));
  const total = rows.length, count = (fn) => rows.filter(fn).length;
  const votesOf = (r) => r.votes ?? 0;
  const open = count((r) => r.state === "Abierta"), expired = count((r) => r.state === "Vencida"), closed = count((r) => r.state === "Cerrada");
  const other = total - open - expired - closed;
  const totalVotes = rows.reduce((s, r) => s + votesOf(r), 0);
  const published = count((r) => r.published === "Sí");
  const topN = Math.max(1, Math.min(TOP, total));
  const sorted = [...rows].sort((a, b) => votesOf(b) - votesOf(a) || a.n - b.n);
  const ranked = Array.from({ length: topN }, (_, i) => sorted[i] && { ...sorted[i], row: sorted[i].n });
  const cats = CATS.map((cat) => {
    const set = rows.filter((r) => r.category === cat), n = (s) => set.filter((r) => r.state === s).length;
    return { cat, total: set.length, open: n("Abierta"), expired: n("Vencida"), closed: n("Cerrada"), other: set.length - n("Abierta") - n("Vencida") - n("Cerrada"), votes: set.reduce((s, r) => s + votesOf(r), 0), published: set.filter((r) => r.published === "Sí").length };
  });
  const noVotes = count((r) => r.votes === 0);
  const lead = ranked[0];
  const insights = [
    totalVotes === 0 ? "Aún no hay votos aprobados en el filtro actual." : `La propuesta más votada es “${short(lead.title)}” (${lead.category}) con ${votesOf(lead)} votos aprobados (${pctText(votesOf(lead), totalVotes)} del total).`,
    `${noVotes} de ${total} ${total === 1 ? "propuesta" : "propuestas"} aún ${noVotes === 1 ? "no tiene" : "no tienen"} votos aprobados.`,
    `Estado actual: ${open} abiertas · ${expired} vencidas por cerrar · ${closed} cerradas · ${other} en otras etapas.`,
  ];
  return { rows, total, open, expired, closed, other, totalVotes, published, topN, ranked, cats, insights, hiddenVotes: rows.some((r) => r.votes === null), noVotes };
}

const R_FIRST = 9; // primera fila de datos en Resumen y Ranking
function charts(d) {
  const cf = R_FIRST, cl = R_FIRST + 2, rl = R_FIRST + d.topN - 1;
  return [
    { spec: { type: "bar", title: "Propuestas con más votos aprobados", legend: false, gap: 35,
      categories: { ref: sheetRange("Ranking", 2, R_FIRST, rl), values: d.ranked.map((r) => (r ? short(r.title) : "")) },
      series: [{ name: "Votos aprobados", ref: sheetRange("Ranking", 4, R_FIRST, rl), values: d.ranked.map((r) => (r ? (r.votes ?? 0) : NaN)), color: BRAND.blue }] } },
    { spec: { type: "column", stacked: true, title: "Propuestas por categoría y estado", gap: 45, categories: { ref: sheetRange("Resumen", 2, cf, cl), values: CATS },
      series: [
        { name: "Abiertas", ref: sheetRange("Resumen", 4, cf, cl), values: d.cats.map((c) => c.open), color: BRAND.green },
        { name: "Vencidas", ref: sheetRange("Resumen", 5, cf, cl), values: d.cats.map((c) => c.expired), color: BRAND.gold, labelColor: BRAND.navy },
        { name: "Cerradas", ref: sheetRange("Resumen", 6, cf, cl), values: d.cats.map((c) => c.closed), color: BRAND.blue },
        { name: "Otras", ref: sheetRange("Resumen", 7, cf, cl), values: d.cats.map((c) => c.other), color: BRAND.blueSoft, labelColor: BRAND.navy }] } },
    { spec: { type: "doughnut", title: "Estado de las propuestas", categories: { ref: sheetRange("Resumen", 11, 9, 12), values: ["Abiertas", "Vencidas", "Cerradas", "Otras"] },
      series: [{ name: "Estado", ref: sheetRange("Resumen", 12, 9, 12), values: [d.open, d.expired, d.closed, d.other], colors: [BRAND.green, BRAND.gold, BRAND.blue, BRAND.blueSoft] }] } },
    { spec: { type: "doughnut", title: "Reparto de votos aprobados por categoría", categories: { ref: sheetRange("Resumen", 2, cf, cl), values: CATS },
      series: [{ name: "Votos", ref: sheetRange("Resumen", 8, cf, cl), values: d.cats.map((c) => c.votes), colors: [BRAND.blue, BRAND.green, BRAND.gold] }] } },
  ];
}

export async function buildProposalsWorkbook(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const d = prepare(input);
  const wb = newWorkbook("Catálogo de propuestas", "Propuestas de la Promoción 2027");
  const { sheet: panel, flow } = createPanel(wb, { title: "Catálogo de propuestas", subtitle: "Estado, votos aprobados y alcance de cada propuesta individual", generatedAt, logo, nav: NAV });
  const summary = createAnalysis(wb, "Resumen", { title: "Resumen por categoría y estado", subtitle: "Se recalcula con los filtros del Panel · fórmulas sobre la tabla “Propuestas”", widths: [16, 13, 12, 12, 12, 12, 16, 18, 3, 18, 12], totalRows: 20, logo, nav: NAV });
  const ranking = createAnalysis(wb, "Ranking", { title: "Propuestas más votadas", subtitle: "Orden dinámico: cambia cuando filtras el Panel · muestra las 10 primeras", widths: [52, 14, 16, 14, 10], totalRows: d.topN + 14, logo, nav: NAV });
  const data = dataSheet(wb, {
    tableName: T, title: "Catálogo de propuestas · detalle", logo, nav: NAV, generatedAt,
    columns: [
      { header: "N.º", width: 7, style: centered }, { header: "Categoría", width: 13, style: centered }, { header: "Propuesta individual", width: 40, style: wrapped },
      { header: "Descripción", width: 64, style: wrapped }, { header: "Imagen", width: 14, style: centered }, { header: "Estado", width: 22, style: centered },
      { header: "Votos aprobados", width: 17, style: { ...centered, numFmt: "#,##0" } }, { header: "Inicio", width: 22, style: { ...cellBase, numFmt: DATE_TIME } },
      { header: "Cierre", width: 22, style: { ...cellBase, numFmt: DATE_TIME } }, { header: "Resultados públicos", width: 20, style: centered },
      { header: "Orden", hidden: true, formula: orderFormula(T, "Votos aprobados") },
      { header: "Visible", hidden: true, formula: `SUBTOTAL(103,${T}[[#This Row],[N.º]])` },
    ],
    rows: d.rows.map((r) => [r.n, r.category, r.title, r.description, r.imageUrl ? "Ver imagen" : "", r.state, r.votes, r.startsAt ? new Date(r.startsAt) : null, r.endsAt ? new Date(r.endsAt) : null, r.published, orderValue(r.votes ?? 0, r.n), 1]),
  });
  d.rows.forEach((r, i) => data.sheet.hyperlink(`E${data.rowOf(i)}`, r.imageUrl, "Abrir la imagen de la propuesta"));
  if (d.rows.some((r) => r.imageUrl)) data.sheet.paint(`E${data.first}:E${data.last}`, { font: { size: 10, color: BRAND.blue, underline: true } });
  data.sheet.addConditional(`F${data.first}:F${data.last}`, toneRules({ Abierta: "good", Vencida: "warn", Cerrada: "mute", Rechazada: "bad", Borrador: "info", "Lista para habilitar": "info", "Necesita ajustes": "warn", Habilitada: "good" }));
  data.sheet.addConditional(`J${data.first}:J${data.last}`, toneRules({ "Sí": "good", No: "mute" }));
  data.sheet.addConditional(`G${data.first}:G${data.last}`, [{ type: "dataBar", color: BRAND.gold }]);

  // ---- Resumen ----
  const col = (name) => `${T}[${name}]`;
  const f0 = R_FIRST, f1 = R_FIRST + 2, tr = f1 + 1;
  const stateCount = (r, label) => `COUNTIFS(${col("Categoría")},$B${r},${col("Estado")},"${label}",${col("Visible")},1)`;
  analysisTable(summary, {
    top: R_FIRST - 1,
    columns: [{ header: "Categoría" }, { header: "Propuestas", numFmt: "#,##0" }, { header: "Abiertas", numFmt: "#,##0" }, { header: "Vencidas", numFmt: "#,##0" }, { header: "Cerradas", numFmt: "#,##0" }, { header: "Otras", numFmt: "#,##0" }, { header: "Votos aprobados", numFmt: "#,##0" }, { header: "Resultados públicos", numFmt: "#,##0" }],
    rows: d.cats.map((c, i) => { const r = f0 + i; return [c.cat,
      { f: `COUNTIFS(${col("Categoría")},$B${r},${col("Visible")},1)`, v: c.total }, { f: stateCount(r, "Abierta"), v: c.open }, { f: stateCount(r, "Vencida"), v: c.expired }, { f: stateCount(r, "Cerrada"), v: c.closed },
      { f: `C${r}-D${r}-E${r}-F${r}`, v: c.other }, { f: `SUMIFS(${col("Votos aprobados")},${col("Categoría")},$B${r},${col("Visible")},1)`, v: c.votes },
      { f: `COUNTIFS(${col("Categoría")},$B${r},${col("Resultados públicos")},"Sí",${col("Visible")},1)`, v: c.published }]; }),
    totals: ["Total", ...["C", "D", "E", "F", "G", "H", "I"].map((l, i) => ({ f: `SUM(${l}${f0}:${l}${f1})`, v: [d.total, d.open, d.expired, d.closed, d.other, d.totalVotes, d.published][i] }))],
  });
  miniTable(summary, { col: 11, top: R_FIRST - 1, header: "Estado", valueHeader: "Propuestas", items: [["Abiertas", `D${tr}`, d.open], ["Vencidas", `E${tr}`, d.expired], ["Cerradas", `F${tr}`, d.closed], ["Otras", `G${tr}`, d.other]] });

  // ---- Ranking ----
  const rl = R_FIRST + d.topN - 1, totalCell = `$D$${rl + 2}`;
  rankingTable(ranking, {
    top: R_FIRST - 1, n: d.topN, orderRange: `${T}[Orden]`,
    items: d.ranked, columns: [{ header: "Propuesta", h: "left" }, { header: "Categoría" }, { header: "Votos aprobados", numFmt: "#,##0" }, { header: "% de los votos", numFmt: "0%" }],
    cell: ({ at, helper, item }) => [
      { f: `IF(${helper}=0,"",LEFT(INDEX(${col("Propuesta individual")},${helper}),44)&IF(LEN(INDEX(${col("Propuesta individual")},${helper}))>44,"…",""))`, v: item ? short(item.title) : "" },
      { f: `IF(${helper}=0,"",INDEX(${col("Categoría")},${helper}))`, v: item ? item.category : "" },
      { f: `IF(${helper}=0,"",N(INDEX(${col("Votos aprobados")},${helper})))`, v: item ? (item.votes ?? 0) : "" },
      { f: `IF(${helper}=0,"",IF(${totalCell}=0,0,D${at}/${totalCell}))`, v: item ? ratio(item.votes ?? 0, d.totalVotes) : "" }],
  });
  ranking.setAt(2, rl + 2, "Total de votos aprobados en el filtro actual", { font: { size: 9, italic: true, color: BRAND.muted }, align: { h: "left", indent: 1 } });
  ranking.setAt(4, rl + 2, { f: `SUMIFS(${col("Votos aprobados")},${col("Visible")},1)`, v: d.totalVotes }, { font: { size: 10, bold: true, color: BRAND.navy }, numFmt: "#,##0", align: { h: "center" } });
  ranking.addConditional(`E${R_FIRST}:E${rl}`, [{ type: "dataBar", color: BRAND.gold, max: 1 }]);

  // ---- Panel ----
  const K = [0, 1, 2, 3, 4].map((i) => flow.kpiRef(i));
  flow.kpis([
    { label: "Propuestas", value: { f: `SUM(${col("Visible")})`, v: d.total }, numFmt: "#,##0", note: "en el catálogo", accent: BRAND.blue, jump: "Datos" },
    { label: "Abiertas", value: { f: `COUNTIFS(${col("Estado")},"Abierta",${col("Visible")},1)`, v: d.open }, numFmt: "#,##0", note: "recibiendo votos", accent: BRAND.green },
    { label: "Cerradas", value: { f: `COUNTIFS(${col("Estado")},"Cerrada",${col("Visible")},1)`, v: d.closed }, numFmt: "#,##0", accent: BRAND.muted,
      note: { f: `COUNTIFS(${col("Estado")},"Vencida",${col("Visible")},1)&" vencidas por cerrar"`, v: `${d.expired} vencidas por cerrar` } },
    { label: "Votos aprobados", value: { f: `SUMIFS(${col("Votos aprobados")},${col("Visible")},1)`, v: d.totalVotes }, numFmt: "#,##0", note: "solo votos revisados y aprobados", accent: BRAND.gold, jump: "Ranking" },
    { label: "Resultados públicos", value: { f: `COUNTIFS(${col("Resultados públicos")},"Sí",${col("Visible")},1)`, v: d.published }, numFmt: "#,##0", accent: BRAND.navy,
      note: { f: `TEXT(IF(${K[0]}=0,0,${K[4]}/${K[0]}),"0%")&" del catálogo"`, v: `${pctText(d.published, d.total)} del catálogo` } },
  ]);
  const I = d.insights, rk = (c, r) => `Ranking!$${c}$${r}`;
  flow.insights([
    { f: `IF(${K[3]}=0,"Aún no hay votos aprobados en el filtro actual.","La propuesta más votada es “"&${rk("B", R_FIRST)}&"” ("&${rk("C", R_FIRST)}&") con "&${rk("D", R_FIRST)}&" votos aprobados ("&TEXT(${rk("E", R_FIRST)},"0%")&" del total).")`, v: I[0] },
    { f: `COUNTIFS(${col("Votos aprobados")},0,${col("Visible")},1)&" de "&${K[0]}&IF(${K[0]}=1," propuesta"," propuestas")&" aún "&IF(COUNTIFS(${col("Votos aprobados")},0,${col("Visible")},1)=1,"no tiene","no tienen")&" votos aprobados."`, v: I[1] },
    { f: `"Estado actual: "&${K[1]}&" abiertas · "&COUNTIFS(${col("Estado")},"Vencida",${col("Visible")},1)&" vencidas por cerrar · "&${K[2]}&" cerradas · "&(${K[0]}-${K[1]}-${K[2]}-COUNTIFS(${col("Estado")},"Vencida",${col("Visible")},1))&" en otras etapas."`, v: I[2] },
  ]);
  flow.filters([
    { table: T, column: "Categoría", caption: "Categoría", columns: 3, span: [2, 8] },
    { table: T, column: "Estado", caption: "Estado", columns: 2, span: [10, 16] },
    { table: T, column: "Resultados públicos", caption: "Resultados públicos", columns: 1, span: [18, 20] },
  ]);
  flow.charts(charts(d), "Los gráficos leen las hojas “Resumen” y “Ranking” y reaccionan a los filtros.");
  flow.guide([...HOW_TO,
    "“Votos aprobados” cuenta solo los votos que ya pasaron la revisión; los pendientes y rechazados no suman. “Vencida” = plazo terminado, pendiente de cierre.",
    d.hiddenVotes ? "Nota: las propuestas con resultados aún no públicos aparecen sin recuento porque esta cuenta no tiene permiso para ver resultados." : "Hojas del libro: Panel · Resumen · Ranking (las 10 más votadas) · Datos (catálogo completo). Usa la barra azul para moverte."]);
  return wb.toBytes();
}

export async function buildProposalsPdf(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const d = prepare(input), n = thousands;
  return renderReportPdf({
    title: "Catálogo de propuestas", subtitle: "Estado, votos aprobados y alcance de cada propuesta individual", generatedAt,
    kpis: [
      { label: "Propuestas", value: n(d.total), note: "en el catálogo", accent: BRAND.blue }, { label: "Abiertas", value: n(d.open), note: "recibiendo votos", accent: BRAND.green },
      { label: "Cerradas", value: n(d.closed), note: `${d.expired} vencidas por cerrar`, accent: BRAND.muted }, { label: "Votos aprobados", value: n(d.totalVotes), note: "solo votos revisados y aprobados", accent: BRAND.gold },
      { label: "Resultados públicos", value: n(d.published), note: `${pctText(d.published, d.total)} del catálogo`, accent: BRAND.navy }],
    insights: d.insights, charts: charts(d),
    tables: [{ title: "Resumen por categoría", widthRatio: 0.85, columns: ["Categoría", "Propuestas", "Abiertas", "Vencidas", "Cerradas", "Otras", "Votos aprobados", "Públicos"].map((header, i) => ({ header, align: i ? "center" : "left" })),
      rows: d.cats.map((c) => [c.cat, n(c.total), n(c.open), n(c.expired), n(c.closed), n(c.other), n(c.votes), n(c.published)]),
      totals: ["Total", n(d.total), n(d.open), n(d.expired), n(d.closed), n(d.other), n(d.totalVotes), n(d.published)] }],
    detail: { title: "Catálogo de propuestas", maxRows: 1500,
      columns: [{ header: "N.º", align: "center", weight: 0.5 }, { header: "Categoría", align: "center", weight: 0.9 }, { header: "Propuesta individual", weight: 4 }, { header: "Estado", align: "center", weight: 1.3 }, { header: "Votos", align: "center", weight: 0.7 }, { header: "Cierre", align: "center", weight: 1.2 }, { header: "Público", align: "center", weight: 0.7 }],
      rows: d.rows.map((r) => [String(r.n), r.category, r.title, r.state, r.votes === null ? "—" : n(r.votes), r.endsAt ? new Intl.DateTimeFormat("es-PA", { timeZone: "America/Panama", dateStyle: "medium" }).format(new Date(r.endsAt)) : "—", r.published]) },
    guide: d.hiddenVotes ? ["Nota: los recuentos de propuestas con resultados no públicos se omiten porque esta cuenta no tiene permiso para verlos."] : [],
  }, { logo });
}
