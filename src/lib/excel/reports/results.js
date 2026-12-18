import { BRAND } from "../theme.js";
import { sheetRange } from "../xml.js";
import { createPanel, createAnalysis, analysisTable, dataSheet, cellBase, wrapped, centered, toneRules } from "../dashboard.js";
import { renderReportPdf, thousands } from "../pdf-report.js";
import { newWorkbook, pctText, ratio, categoryLabel, statusLabel, HOW_TO, short, rankingTable, orderValue, orderFormula } from "./common.js";

const T = "Resultados";
const NAV = ["Panel", "Resumen", "Ranking", "Datos"].map((s) => ({ label: s, sheet: s }));
const CATS = ["Prenda", "Nombre", "Libre"];
const COLORS = [BRAND.blue, BRAND.green, BRAND.gold];
const TOP = 8, FIRST = 9;
const HDR = (b) => 9 + b * (TOP + 4); // fila de encabezado del bloque b en la hoja Ranking
const plural = (n, one, many) => (n === 1 ? one : many);

function prepare({ results }) {
  const rows = results.map((r, i) => ({
    n: i + 1, category: categoryLabel(r.category), title: r.title || "", description: r.description || "", votes: Number.isFinite(r.votes) ? r.votes : 0,
    state: statusLabel(r.status, r.expired), visibility: r.published ? "Pública" : "Interna",
  }));
  const total = rows.length, totalVotes = rows.reduce((s, r) => s + r.votes, 0);
  const cats = CATS.map((cat, b) => {
    const set = rows.filter((r) => r.category === cat);
    const sorted = [...set].sort((a, c) => c.votes - a.votes || a.n - c.n);
    const votes = set.reduce((s, r) => s + r.votes, 0);
    const lead = sorted[0], second = sorted[1];
    const leaderVotes = lead ? lead.votes : 0;
    const margin = leaderVotes - (second ? second.votes : 0);
    set.forEach((r) => { r.share = ratio(r.votes, votes); r.place = set.filter((o) => o.votes > r.votes).length + 1; });
    const ranked = Array.from({ length: TOP }, (_, i) => sorted[i] && { ...sorted[i], label: short(sorted[i].title), pct: ratio(sorted[i].votes, votes) });
    const leaderLabel = lead && leaderVotes > 0 ? short(lead.title) : "—";
    const text = leaderVotes === 0 ? `${cat}: aún sin votos aprobados.`
      : margin === 0 ? `${cat}: “${leaderLabel}” empata en el primer lugar con ${leaderVotes} ${plural(leaderVotes, "voto", "votos")}.`
        : `${cat}: “${leaderLabel}” lidera con ${leaderVotes} ${plural(leaderVotes, "voto", "votos")} (${pctText(leaderVotes, votes)} de la categoría), ${margin} ${plural(margin, "voto", "votos")} por encima del segundo puesto.`;
    return { cat, b, count: set.length, votes, leaderLabel, leaderVotes, margin, ranked, text, sorted };
  });
  return { rows, total, totalVotes, cats, insights: cats.map((c) => c.text), published: rows.filter((r) => r.visibility === "Pública").length };
}

function charts(d) {
  return [
    ...d.cats.map((c) => ({ spec: { type: "bar", title: `${c.cat} · propuestas más votadas`, legend: false, gap: 35,
      categories: { ref: sheetRange("Ranking", 2, HDR(c.b) + 1, HDR(c.b) + TOP), values: c.ranked.map((r) => r?.label ?? "") },
      series: [{ name: "Votos aprobados", ref: sheetRange("Ranking", 3, HDR(c.b) + 1, HDR(c.b) + TOP), values: c.ranked.map((r) => (r ? r.votes : NaN)), color: COLORS[c.b] }] } })),
    { spec: { type: "doughnut", title: "Reparto de votos aprobados por categoría", categories: { ref: sheetRange("Resumen", 2, FIRST, FIRST + 2), values: CATS },
      series: [{ name: "Votos", ref: sheetRange("Resumen", 4, FIRST, FIRST + 2), values: d.cats.map((c) => c.votes), colors: COLORS }] } },
  ];
}

export async function buildResultsWorkbook(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const d = prepare(input);
  const wb = newWorkbook("Resultados por propuesta", "Votos aprobados por propuesta y categoría");
  const { sheet: panel, flow } = createPanel(wb, { title: "Resultados por propuesta", subtitle: "Líderes, ventajas y reparto de los votos aprobados por categoría", generatedAt, logo, nav: NAV });
  const summary = createAnalysis(wb, "Resumen", { title: "Resumen por categoría", subtitle: "Se recalcula con los filtros del Panel · fórmulas sobre la tabla “Resultados”", widths: [14, 13, 16, 14, 44, 14, 18], totalRows: 20, logo, nav: NAV });
  const ranking = createAnalysis(wb, "Ranking", { title: "Ranking por categoría", subtitle: "Orden dinámico: cambia cuando filtras el Panel · muestra las 8 primeras de cada categoría", widths: [52, 14, 16, 10], totalRows: HDR(2) + TOP + 4, logo, nav: NAV });
  const orderCol = (cat) => ({ header: `Orden ${cat}`, hidden: true, formula: orderFormula(T, "Votos aprobados", `,${T}[[#This Row],[Categoría]]="${cat}"`) });
  const data = dataSheet(wb, {
    tableName: T, title: "Resultados por propuesta · detalle", logo, nav: NAV, generatedAt,
    columns: [
      { header: "N.º", width: 7, style: centered }, { header: "Categoría", width: 13, style: centered }, { header: "Propuesta individual", width: 42, style: wrapped }, { header: "Descripción", width: 62, style: wrapped },
      { header: "Votos aprobados", width: 17, style: { ...centered, numFmt: "#,##0" } },
      { header: "% de su categoría", width: 17, style: { ...centered, numFmt: "0%" },
        formula: `IFERROR(${T}[[#This Row],[Votos aprobados]]/SUMIFS(${T}[Votos aprobados],${T}[Categoría],${T}[[#This Row],[Categoría]],${T}[Visible],1),0)` },
      { header: "Puesto en su categoría", width: 20, style: centered,
        formula: `COUNTIFS(${T}[Categoría],${T}[[#This Row],[Categoría]],${T}[Votos aprobados],">"&${T}[[#This Row],[Votos aprobados]],${T}[Visible],1)+1` },
      { header: "Estado", width: 22, style: centered }, { header: "Visibilidad", width: 14, style: centered },
      ...CATS.map(orderCol), { header: "Visible", hidden: true, formula: `SUBTOTAL(103,${T}[[#This Row],[N.º]])` },
    ],
    rows: d.rows.map((r) => [r.n, r.category, r.title, r.description, r.votes, r.share, r.place, r.state, r.visibility,
      ...CATS.map((c) => (r.category === c ? orderValue(r.votes, r.n) : -1)), 1]),
  });
  data.sheet.addConditional(`H${data.first}:H${data.last}`, toneRules({ Abierta: "good", Vencida: "warn", Cerrada: "mute", Rechazada: "bad", Borrador: "info", "Lista para habilitar": "info", "Necesita ajustes": "warn", Habilitada: "good" }));
  data.sheet.addConditional(`I${data.first}:I${data.last}`, toneRules({ "Pública": "good", Interna: "mute" }));
  data.sheet.addConditional(`E${data.first}:E${data.last}`, [{ type: "dataBar", color: BRAND.gold }]);

  const col = (name) => `${T}[${name}]`;
  // ---- Ranking: un bloque por categoría ----
  d.cats.forEach((c) => {
    const top = HDR(c.b), catVotes = `SUMIFS(${col("Votos aprobados")},${col("Categoría")},"${c.cat}",${col("Visible")},1)`;
    rankingTable(ranking, {
      top, n: TOP, orderRange: `${T}[Orden ${c.cat}]`, items: c.ranked.map((r) => r && { ...r, row: r.n }), label: undefined,
      columns: [{ header: `${c.cat} · propuestas más votadas`, h: "left" }, { header: "Votos aprobados", numFmt: "#,##0" }, { header: "% de la categoría", numFmt: "0%" }],
      cell: ({ at, helper, item }) => [
        { f: `IF(${helper}=0,"",LEFT(INDEX(${col("Propuesta individual")},${helper}),44)&IF(LEN(INDEX(${col("Propuesta individual")},${helper}))>44,"…",""))`, v: item ? item.label : "" },
        { f: `IF(${helper}=0,"",N(INDEX(${col("Votos aprobados")},${helper})))`, v: item ? item.votes : "" },
        { f: `IF(${helper}=0,"",IF(${catVotes}=0,0,C${at}/${catVotes}))`, v: item ? item.pct : "" }],
    });
    ranking.addConditional(`D${top + 1}:D${top + TOP}`, [{ type: "dataBar", color: BRAND.gold, max: 1 }]);
  });

  // ---- Resumen ----
  const f0 = FIRST, f1 = FIRST + 2, tr = f1 + 1;
  const lead = (c) => `Ranking!$B$${HDR(c.b) + 1}`, lv = (c) => `N(Ranking!$C$${HDR(c.b) + 1})`, sv = (c) => `N(Ranking!$C$${HDR(c.b) + 2})`;
  analysisTable(summary, {
    top: FIRST - 1,
    columns: [{ header: "Categoría" }, { header: "Propuestas", numFmt: "#,##0" }, { header: "Votos aprobados", numFmt: "#,##0" }, { header: "% de los votos", numFmt: "0%" }, { header: "Líder", h: "left" }, { header: "Votos del líder", numFmt: "#,##0" }, { header: "Ventaja sobre el 2.º", numFmt: "#,##0" }],
    rows: d.cats.map((c, i) => { const r = f0 + i; return [c.cat,
      { f: `COUNTIFS(${col("Categoría")},$B${r},${col("Visible")},1)`, v: c.count }, { f: `SUMIFS(${col("Votos aprobados")},${col("Categoría")},$B${r},${col("Visible")},1)`, v: c.votes },
      { f: `IF($D$${tr}=0,0,D${r}/$D$${tr})`, v: ratio(c.votes, d.totalVotes) },
      { f: `IF(OR(${lead(c)}="",${lv(c)}=0),"—",${lead(c)})`, v: c.leaderLabel }, { f: lv(c), v: c.leaderVotes }, { f: `${lv(c)}-${sv(c)}`, v: c.margin }]; }),
    totals: ["Total", { f: `SUM(C${f0}:C${f1})`, v: d.total }, { f: `SUM(D${f0}:D${f1})`, v: d.totalVotes }, { f: `SUM(E${f0}:E${f1})`, v: d.totalVotes ? 1 : 0 }, "", "", ""],
  });

  // ---- Panel ----
  const K = [0, 1, 2, 3, 4].map((i) => flow.kpiRef(i));
  const S = (c, r) => `Resumen!$${c}$${r}`;
  const leaderCard = (c) => ({
    label: `Líder en ${c.cat}`, small: true, accent: COLORS[c.b], jump: "Ranking",
    value: { f: S("F", f0 + c.b), v: c.leaderLabel },
    note: { f: `IF(${S("G", f0 + c.b)}=0,"Sin votos aprobados",${S("G", f0 + c.b)}&IF(${S("G", f0 + c.b)}=1," voto"," votos")&" · "&TEXT(${S("G", f0 + c.b)}/${S("D", f0 + c.b)},"0%")&" de la categoría")`,
      v: c.leaderVotes === 0 ? "Sin votos aprobados" : `${c.leaderVotes} ${plural(c.leaderVotes, "voto", "votos")} · ${pctText(c.leaderVotes, c.votes)} de la categoría` },
  });
  flow.kpis([
    { label: "Propuestas", value: { f: `SUM(${col("Visible")})`, v: d.total }, numFmt: "#,##0", accent: BRAND.navy, jump: "Datos", note: { f: `COUNTIFS(${col("Visibilidad")},"Pública",${col("Visible")},1)&" con resultados públicos"`, v: `${d.published} con resultados públicos` } },
    { label: "Votos aprobados", value: { f: `SUMIFS(${col("Votos aprobados")},${col("Visible")},1)`, v: d.totalVotes }, numFmt: "#,##0", accent: BRAND.blue, note: "solo votos revisados y aprobados", jump: "Resumen" },
    ...d.cats.map(leaderCard),
  ]);
  void K;
  flow.insights(d.cats.map((c) => {
    const L = S("F", f0 + c.b), V = S("G", f0 + c.b), D = S("D", f0 + c.b), M = S("H", f0 + c.b);
    const votesTxt = (x) => `${x}&IF(${x}=1," voto"," votos")`;
    return { f: `IF(${V}=0,"${c.cat}: aún sin votos aprobados.",IF(${M}=0,"${c.cat}: “"&${L}&"” empata en el primer lugar con "&${votesTxt(V)}&".","${c.cat}: “"&${L}&"” lidera con "&${votesTxt(V)}&" ("&TEXT(${V}/${D},"0%")&" de la categoría), "&${votesTxt(M)}&" por encima del segundo puesto."))`, v: c.text };
  }));
  flow.filters([
    { table: T, column: "Categoría", caption: "Categoría", columns: 3, span: [2, 8] },
    { table: T, column: "Estado", caption: "Estado", columns: 2, span: [10, 16] },
    { table: T, column: "Visibilidad", caption: "Visibilidad", columns: 1, span: [18, 20] },
  ]);
  flow.charts(charts(d), "Los gráficos leen las hojas “Ranking” y “Resumen” y reaccionan a los filtros.");
  flow.guide([...HOW_TO, "“Ventaja sobre el 2.º” = votos del líder menos los del segundo puesto de su categoría. “Pública” = resultados visibles para los estudiantes; “Interna” = solo para el equipo.", "Hojas del libro: Panel · Resumen · Ranking (top 8 por categoría) · Datos (todas las propuestas con su puesto y porcentaje)."]);
  return wb.toBytes();
}

export async function buildResultsPdf(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const d = prepare(input), n = thousands;
  const leaderKpi = (c) => ({ label: `Líder en ${c.cat}`, small: true, value: c.leaderLabel, note: c.leaderVotes === 0 ? "Sin votos aprobados" : `${c.leaderVotes} ${plural(c.leaderVotes, "voto", "votos")} · ${pctText(c.leaderVotes, c.votes)} de la categoría`, accent: COLORS[c.b] });
  const ordered = d.cats.flatMap((c) => c.sorted.map((r) => r));
  return renderReportPdf({
    title: "Resultados por propuesta", subtitle: "Líderes, ventajas y reparto de los votos aprobados por categoría", generatedAt,
    kpis: [{ label: "Propuestas", value: n(d.total), note: `${d.published} con resultados públicos`, accent: BRAND.navy }, { label: "Votos aprobados", value: n(d.totalVotes), note: "solo votos revisados y aprobados", accent: BRAND.blue }, ...d.cats.map(leaderKpi)],
    insights: d.insights, charts: charts(d),
    tables: [{ title: "Resumen por categoría", columns: [{ header: "Categoría", weight: 1 }, { header: "Propuestas", align: "center", weight: 1 }, { header: "Votos", align: "center", weight: 1 }, { header: "% votos", align: "center", weight: 1 }, { header: "Líder", weight: 4 }, { header: "Votos líder", align: "center", weight: 1 }, { header: "Ventaja 2.º", align: "center", weight: 1 }],
      rows: d.cats.map((c) => [c.cat, n(c.count), n(c.votes), pctText(c.votes, d.totalVotes), c.leaderLabel, n(c.leaderVotes), n(c.margin)]) }],
    detail: { title: "Clasificación completa por categoría", maxRows: 1500,
      columns: [{ header: "Categoría", align: "center", weight: 0.9 }, { header: "Puesto", align: "center", weight: 0.6 }, { header: "Propuesta individual", weight: 4 }, { header: "Votos", align: "center", weight: 0.7 }, { header: "% categoría", align: "center", weight: 0.9 }, { header: "Estado", align: "center", weight: 1.2 }, { header: "Visibilidad", align: "center", weight: 0.9 }],
      rows: ordered.map((r) => [r.category, String(r.place), r.title, n(r.votes), pctText(r.votes, d.cats.find((c) => c.cat === r.category).votes), r.state, r.visibility]) },
    guide: [],
  }, { logo });
}
