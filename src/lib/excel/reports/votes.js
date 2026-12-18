import { BRAND } from "../theme.js";
import { sheetRange } from "../xml.js";
import { toSerial } from "../workbook.js";
import {
  createPanel, createAnalysis, analysisTable, dataSheet, cellBase, wrapped, centered,
  DATE_TIME, toneRules,
} from "../dashboard.js";
import { renderReportPdf, thousands } from "../pdf-report.js";
import { newWorkbook, pctText, categoryLabel, voteStatusLabel, HOW_TO, CONFIDENTIAL } from "./common.js";

const TABLE = "Votos";
const NAV = ["Panel", "Resumen", "Datos"].map((name) => ({ label: name, sheet: name }));
const STATES = ["Aprobado", "Pendiente", "Rechazado"];
const fmtDate = (value) => value
  ? new Intl.DateTimeFormat("es-PA", { timeZone: "America/Panama", dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "—";
const fullName = (row) => [row.firstName, row.secondName, row.lastName, row.secondLastName].filter(Boolean).join(" ");
const asDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

function prepare({ votes = [], groupOrder = [], activeParticipants = 0 }) {
  const rows = votes.map((vote, index) => ({
    n: index + 1,
    category: categoryLabel(vote.category),
    title: vote.title || "Sin propuesta",
    firstName: vote.firstName || "",
    secondName: vote.secondName || "",
    lastName: vote.lastName || "",
    secondLastName: vote.secondLastName || "",
    name: fullName(vote),
    email: vote.email || "",
    group: vote.group || "Sin grupo",
    status: voteStatusLabel(vote.status),
    comment: vote.comment || "",
    createdAt: vote.createdAt || null,
    reviewedAt: vote.reviewedAt || null,
    proposalId: vote.proposalId || (vote.category || "libre") + "|" + (vote.title || ""),
    voter: String(vote.userId || vote.email || "vote-" + (index + 1)),
    day: vote.createdAt ? Math.floor(toSerial(vote.createdAt)) : null,
  }));
  const count = (status) => rows.filter((row) => row.status === status).length;
  const total = rows.length;
  const approved = count("Aprobado");
  const pending = count("Pendiente");
  const rejected = count("Rechazado");
  const voters = new Set(rows.map((row) => row.voter)).size;

  const proposalMap = new Map();
  for (const row of rows) {
    if (!proposalMap.has(row.proposalId)) {
      proposalMap.set(row.proposalId, { title: row.title, category: row.category, total: 0, approved: 0, pending: 0, rejected: 0 });
    }
    const proposal = proposalMap.get(row.proposalId);
    proposal.total += 1;
    if (row.status === "Aprobado") proposal.approved += 1;
    else if (row.status === "Rechazado") proposal.rejected += 1;
    else proposal.pending += 1;
  }
  const proposals = [...proposalMap.values()].sort((a, b) => b.total - a.total || a.title.localeCompare(b.title, "es"));
  const groupNames = [...new Set(rows.map((row) => row.group))];
  const groups = [
    ...groupOrder.filter((group) => groupNames.includes(group)),
    ...groupNames.filter((group) => !groupOrder.includes(group)),
  ].map((group) => {
    const set = rows.filter((row) => row.group === group);
    return {
      group, total: set.length,
      approved: set.filter((row) => row.status === "Aprobado").length,
      pending: set.filter((row) => row.status === "Pendiente").length,
      rejected: set.filter((row) => row.status === "Rechazado").length,
    };
  });

  const insights = [
    `Revisión: ${pctText(approved + rejected, total)} de los votos ya fue revisado; quedan ${pending} pendientes.`,
    proposals.length
      ? `La propuesta con más votos registrados es “${proposals[0].title}” (${proposals[0].total} votos).`
      : "Aún no hay votos registrados.",
    `${thousands(voters)} estudiantes distintos han emitido al menos un voto; solo los aprobados cuentan para los resultados oficiales.`,
  ];
  return { rows, total, approved, pending, rejected, voters, proposals, groups, insights, activeParticipants: Number(activeParticipants || 0) };
}

function chartSpecs(data) {
  const groups = data.groups.length ? data.groups : [{ group: "Sin datos", total: 0 }];
  const topProposals = data.proposals.slice(0, 8);
  const proposals = topProposals.length ? topProposals : [{ title: "Sin datos", total: 0 }];
  return [
    {
      spec: {
        type: "doughnut", title: "Estado de la revisión",
        categories: { ref: "'Resumen'!$B$9:$B$11", values: STATES },
        series: [{ name: "Votos", ref: "'Resumen'!$C$9:$C$11", values: [data.approved, data.pending, data.rejected], colors: [BRAND.green, BRAND.gold, BRAND.red] }],
      },
    },
    {
      spec: {
        type: "bar", title: "Votos registrados por grupo", legend: false, gap: 40,
        categories: { ref: `'Resumen'!$F$9:$F$${8 + groups.length}`, values: groups.map((group) => group.group) },
        series: [{ name: "Votos", ref: `'Resumen'!$G$9:$G$${8 + groups.length}`, values: groups.map((group) => group.total), color: BRAND.blue }],
      },
    },
    {
      spec: {
        type: "bar", title: "Propuestas con más votos registrados", legend: false, gap: 40,
        categories: { ref: `'Resumen'!$K$9:$K$${8 + proposals.length}`, values: proposals.map((proposal) => proposal.title) },
        series: [{ name: "Votos", ref: `'Resumen'!$L$9:$L$${8 + proposals.length}`, values: proposals.map((proposal) => proposal.total), color: BRAND.gold }],
      },
    },
  ];
}

export async function buildVotesWorkbook(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const data = prepare(input);
  const workbook = newWorkbook("Votos y revisión", "Votos emitidos y su estado de revisión");
  const { flow } = createPanel(workbook, {
    title: "Votos y revisión",
    subtitle: "Participación, avance de la revisión y actividad de votación",
    generatedAt, logo, nav: NAV,
  });
  const summary = createAnalysis(workbook, "Resumen", {
    title: "Resumen de votación",
    subtitle: "Distribución de los votos registrados por estado, grupo y propuesta",
    // B–D estados · E separador · F–H grupos · I–J separador · K–L propuestas.
    widths: [18, 14, 14, 3, 16, 14, 14, 3, 3, 42, 14, 3],
    totalRows: Math.max(data.groups.length, data.proposals.length, 12) + 14,
    logo, nav: NAV,
  });
  const detail = dataSheet(workbook, {
    tableName: TABLE, title: "Votos y revisión · detalle", logo, nav: NAV, generatedAt,
    columns: [
      { header: "N.º", width: 7, style: centered },
      { header: "Categoría", width: 13, style: centered },
      { header: "Propuesta", width: 38, style: wrapped },
      { header: "Primer nombre", width: 17, style: cellBase },
      { header: "Segundo nombre", width: 17, style: cellBase },
      { header: "Primer apellido", width: 17, style: cellBase },
      { header: "Segundo apellido", width: 17, style: cellBase },
      { header: "Nombre completo", width: 34, style: cellBase },
      { header: "Correo", width: 34, style: cellBase },
      { header: "Grupo", width: 11, style: centered },
      { header: "Estado del voto", width: 17, style: centered },
      { header: "Comentario", width: 45, style: wrapped },
      { header: "Fecha del voto", width: 22, style: { ...cellBase, numFmt: DATE_TIME } },
      { header: "Fecha de revisión", width: 22, style: { ...cellBase, numFmt: DATE_TIME } },
      { header: "Visible", hidden: true, formula: `SUBTOTAL(103,${TABLE}[[#This Row],[N.º]])` },
    ],
    rows: data.rows.map((row) => [
      row.n, row.category, row.title, row.firstName, row.secondName, row.lastName, row.secondLastName,
      row.name, row.email, row.group, row.status, row.comment, asDate(row.createdAt), asDate(row.reviewedAt), 1,
    ]),
  });
  detail.sheet.addConditional(`K${detail.first}:K${detail.last}`, toneRules({
    Aprobado: "good", Pendiente: "warn", Rechazado: "bad",
  }));

  const count = (status) => data.rows.filter((row) => row.status === status).length;
  analysisTable(summary, {
    top: 8,
    columns: [{ header: "Estado" }, { header: "Votos", numFmt: "#,##0" }, { header: "% del total", numFmt: "0%" }],
    rows: STATES.map((status) => [status, count(status), data.total ? count(status) / data.total : 0]),
    totals: ["Total", data.total, data.total ? 1 : 0],
  });
  const groups = data.groups.length ? data.groups : [{ group: "Sin datos", total: 0, approved: 0, pending: 0, rejected: 0 }];
  analysisTable(summary, {
    top: 8, left: 6,
    columns: [{ header: "Grupo" }, { header: "Votos", numFmt: "#,##0" }, { header: "Aprobados", numFmt: "#,##0" }],
    rows: groups.map((group) => [group.group, group.total, group.approved]),
  });
  const proposals = data.proposals.slice(0, 8);
  const top = proposals.length ? proposals : [{ title: "Sin datos", total: 0 }];
  analysisTable(summary, {
    top: 8, left: 11,
    columns: [{ header: "Propuesta" }, { header: "Votos", numFmt: "#,##0" }],
    rows: top.map((proposal) => [proposal.title, proposal.total]),
  });

  flow.kpis([
    { label: "Votos registrados", value: data.total, numFmt: "#,##0", note: `${data.proposals.length} propuestas con votos`, accent: BRAND.blue, jump: "Datos" },
    { label: "Aprobados", value: data.approved, numFmt: "#,##0", note: `${pctText(data.approved, data.total)} del total`, accent: BRAND.green },
    { label: "Pendientes", value: data.pending, numFmt: "#,##0", note: "Por revisar", accent: BRAND.gold },
    { label: "Rechazados", value: data.rejected, numFmt: "#,##0", note: `${pctText(data.rejected, data.total)} del total`, accent: BRAND.red },
    { label: "Estudiantes que votaron", value: data.voters, numFmt: "#,##0", note: data.activeParticipants ? `${pctText(data.voters, data.activeParticipants)} del padrón activo` : "personas distintas", accent: BRAND.navy },
  ]);
  flow.insights(data.insights);
  flow.filters([
    { table: TABLE, column: "Estado del voto", caption: "Estado del voto", columns: 1, span: [2, 6] },
    { table: TABLE, column: "Categoría", caption: "Categoría", columns: 1, span: [8, 12] },
    { table: TABLE, column: "Grupo", caption: "Grupo", columns: 3, span: [14, 20] },
  ]);
  flow.charts(chartSpecs(data), "Los gráficos resumen los registros de esta exportación; la hoja Datos conserva el detalle completo.");
  flow.guide([
    ...HOW_TO,
    "La hoja Datos incluye el estado de cada voto, su fecha de emisión y la fecha de revisión, si existe.",
    "Los votos pendientes y rechazados no se suman a los resultados oficiales.",
    CONFIDENTIAL,
  ]);
  return workbook.toBytes();
}

export async function buildVotesPdf(input) {
  const { generatedAt = new Date(), logo = null } = input;
  const data = prepare(input);
  const charts = chartSpecs(data);
  return renderReportPdf({
    title: "Votos y revisión",
    subtitle: "Participación, avance de la revisión y actividad de votación",
    generatedAt,
    kpis: [
      { label: "Votos registrados", value: thousands(data.total), note: `${data.proposals.length} propuestas con votos`, accent: BRAND.blue },
      { label: "Aprobados", value: thousands(data.approved), note: `${pctText(data.approved, data.total)} del total`, accent: BRAND.green },
      { label: "Pendientes", value: thousands(data.pending), note: "Por revisar", accent: BRAND.gold },
      { label: "Rechazados", value: thousands(data.rejected), note: `${pctText(data.rejected, data.total)} del total`, accent: BRAND.red },
      { label: "Estudiantes que votaron", value: thousands(data.voters), note: data.activeParticipants ? `${pctText(data.voters, data.activeParticipants)} del padrón activo` : "personas distintas", accent: BRAND.navy },
    ],
    insights: data.insights,
    charts,
    tables: [
      {
        title: "Votos por propuesta",
        columns: [
          { header: "Propuesta", weight: 4 }, { header: "Categoría" },
          { header: "Aprobados", align: "center" }, { header: "Pendientes", align: "center" },
          { header: "Rechazados", align: "center" }, { header: "Total", align: "center" },
        ],
        rows: data.proposals.slice(0, 40).map((proposal) => [
          proposal.title, proposal.category, thousands(proposal.approved), thousands(proposal.pending),
          thousands(proposal.rejected), thousands(proposal.total),
        ]),
      },
      {
        title: "Participación por grupo",
        widthRatio: 0.7,
        columns: [
          { header: "Grupo" }, { header: "Aprobados", align: "center" },
          { header: "Pendientes", align: "center" }, { header: "Rechazados", align: "center" },
          { header: "Total", align: "center" },
        ],
        rows: data.groups.map((group) => [
          group.group, thousands(group.approved), thousands(group.pending),
          thousands(group.rejected), thousands(group.total),
        ]),
        totals: ["Total", thousands(data.approved), thousands(data.pending), thousands(data.rejected), thousands(data.total)],
      },
    ],
    detail: {
      title: "Detalle de votos",
      maxRows: 1500,
      columns: [
        { header: "N.º", align: "center", weight: 0.5 },
        { header: "Fecha del voto", weight: 1.5 },
        { header: "Categoría", align: "center" },
        { header: "Propuesta", weight: 3 },
        { header: "Estudiante", weight: 2.5 },
        { header: "Grupo", align: "center" },
        { header: "Estado", align: "center" },
      ],
      rows: data.rows.map((row) => [
        String(row.n), fmtDate(row.createdAt), row.category, row.title,
        row.name || row.email || "—", row.group, row.status,
      ]),
    },
    guide: [CONFIDENTIAL],
  }, { logo });
}
