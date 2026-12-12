import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { canEditOwnDraft, canUpdateParticipantGroup, hasPermission, STUDENT_GROUPS } from "../lib/permissions.js";
import "./AdminDashboard.css";

const GROUP_SET = new Set(STUDENT_GROUPS);

function participantFullName(row) {
  return [row?.first_name, row?.second_name, row?.last_name, row?.second_last_name]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(" ");
}

function normaliseGroup(value) {
  const raw = String(value || "").trim().toLocaleUpperCase("es");
  const match = raw.match(/^(?:12\s*[°º]?\s*)?([A-YÑ])$/u);
  const group = match?.[1] || raw;
  return GROUP_SET.has(group) ? group : "";
}

const ROLE_LABELS = {
  owner: "Propietario",
  coowner: "Co-owner",
  admin: "Administrador",
  student: "Estudiante",
};
const NAV_ITEMS = [
  { id: "overview", label: "Resumen", description: "Estado general y actividad", icon: "grid", roles: ["owner", "coowner", "admin"] },
  { id: "participants", label: "Participantes", description: "Directorio escolar", icon: "users", roles: ["owner", "coowner", "admin"] },
  { id: "proposals", label: "Propuestas", description: "Ideas para votar", icon: "layers", roles: ["owner", "coowner", "admin"] },
  { id: "results", label: "Votaciones y resultados", description: "Control y recuentos", icon: "chart", roles: ["owner"] },
  { id: "team", label: "Administradores", description: "Invitaciones del equipo", icon: "shield", roles: ["owner", "coowner"] },
  { id: "audit", label: "Actividad", description: "Historial de cambios", icon: "history", roles: ["owner"] },
];

function AdminNavArtwork({ name }) {
  const drawings = {
    grid: <><rect className="pps-nav-fill" x="4" y="5" width="7" height="7" rx="1.5"/><rect className="pps-nav-fill-secondary" x="14" y="5" width="6" height="7" rx="1.5"/><rect className="pps-nav-fill-secondary" x="4" y="15" width="7" height="5" rx="1.5"/><path className="pps-nav-line" d="M14 17h6m-3-3v6"/></>,
    users: <><circle className="pps-nav-fill" cx="9" cy="8" r="3.2"/><circle className="pps-nav-fill-secondary" cx="17" cy="9" r="2.4"/><path className="pps-nav-line" d="M3.5 20c.5-3.5 2.3-5.2 5.5-5.2s5 1.7 5.5 5.2m.4-4.2c2.5-.2 4.6 1.2 5.2 4.2"/></>,
    inbox: <><path className="pps-nav-line" d="M5 4.5h10l4 4V20H5zM15 4.5v4h4M8 14h3l1.5 2 3-4"/></>,
    layers: <><path className="pps-nav-fill-secondary" d="m12 3.5 8 4.3-8 4.3-8-4.3 8-4.3Z"/><path className="pps-nav-line" d="m4 12 8 4.4 8-4.4M4 16.5l8 4 8-4"/></>,
    chart: <><path className="pps-nav-line" d="M5 4v16h15"/><path className="pps-nav-line-accent" d="m8 15 3.5-4 3 2 5-6"/><circle className="pps-nav-dot" cx="19.5" cy="7" r="2"/></>,
    shield: <><path className="pps-nav-fill-secondary" d="M12 3 20 6v5.5c0 4.8-3.2 7.8-8 9.8-4.8-2-8-5-8-9.8V6l8-3Z"/><path className="pps-nav-line" d="m8.5 12 2.2 2.2 4.8-5"/><circle className="pps-nav-dot" cx="18" cy="5" r="2"/></>,
    history: <><path className="pps-nav-line" d="M6 5h13v15H6zM9 9h7M9 12h5M9 16h7"/><path className="pps-nav-line-accent" d="M3 8v9"/><circle className="pps-nav-dot" cx="3" cy="6" r="2"/></>,
  };
  return <span className={`pps-admin-nav-art pps-admin-nav-art-${name}`} aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">{drawings[name]}</svg></span>;
}

function Glyph({ name, size = 18 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    inbox: <><path d="M4 4h16v16H4z"/><path d="M4 13h4l2 3h4l2-3h4"/></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"/></>,
    trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6"/><path d="M10 11v6M14 11v6"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
    eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/></>,
    arrow: <><path d="M5 12h14M12 5l7 7-7 7"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    vote: <><path d="M5 4h14v16H5z"/><path d="m8 12 2.5 2.5L16 9"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></>,
  };
  if (!paths[name]) {
    if (import.meta.env.DEV) console.warn(`[P.P.S.] Glyph desconocido: "${name}"`);
    return null;
  }
  return <svg {...common}>{paths[name]}</svg>;
}

function moneylessNumber(value) {
  return Number(value || 0).toLocaleString("es-PA");
}
function dateLabel(value, includeTime = false) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return new Intl.DateTimeFormat("es-PA", includeTime
    ? { dateStyle: "medium", timeStyle: "short" }
    : { dateStyle: "medium" }).format(date);
}
function dateTimeInput(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
function csvCell(value) {
  const raw = value == null ? "" : String(value);
  return '"' + raw.replace(/"/g, '""') + '"';
}
function downloadCsv(filename, headers, rows) {
  const text = "\uFEFF" + [headers, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  const blob = new Blob([text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}
function parseCsvLine(line, delimiter) {
  const values = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') { value += '"'; index += 1; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      values.push(value.trim());
      value = "";
    } else value += char;
  }
  values.push(value.trim());
  return values;
}
function parseParticipantCsv(source) {
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) throw new Error("El archivo necesita una fila de encabezados y al menos un participante.");
  const delimiter = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ";" : ",";
  const headers = parseCsvLine(lines[0], delimiter)
    .map((header) => header.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "_"));
  const indexFor = (names) => headers.findIndex((header) => names.includes(header));
  const firstIndex = indexFor(["primer_nombre", "nombre", "first_name", "firstname"]);
  const secondIndex = indexFor(["segundo_nombre", "second_name", "secondname"]);
  const surnameIndex = indexFor(["primer_apellido", "apellido", "apellidos", "last_name", "lastname"]);
  const secondSurnameIndex = indexFor(["segundo_apellido", "second_last_name", "secondsurname"]);
  const emailIndex = indexFor(["correo", "email", "correo_electronico"]);
  const groupIndex = indexFor(["grupo", "seccion", "group", "group_name"]);
  if ([firstIndex, secondIndex, surnameIndex, secondSurnameIndex, emailIndex, groupIndex].some((index) => index < 0)) {
    throw new Error("El CSV debe incluir primer nombre, segundo nombre, primer apellido, segundo apellido, correo y grupo.");
  }
  const rows = lines.slice(1).map((line) => {
    const values = parseCsvLine(line, delimiter);
    return {
      first_name: (values[firstIndex] || "").trim(),
      second_name: (values[secondIndex] || "").trim(),
      last_name: (values[surnameIndex] || "").trim(),
      second_last_name: (values[secondSurnameIndex] || "").trim(),
      email: (values[emailIndex] || "").trim().toLowerCase(),
      group_name: normaliseGroup(values[groupIndex]),
    };
  });
  const valid = rows.filter((row) =>
    row.first_name && row.last_name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email) && GROUP_SET.has(row.group_name)
  );
  if (!valid.length) throw new Error("No hay filas válidas. Revisa los nombres, el correo y que cada grupo sea A–Y incluyendo Ñ.");
  if (valid.length !== rows.length) throw new Error("Hay filas incompletas o grupos no permitidos. Corrige el CSV antes de importar; no se cargó ninguna fila.");
  return valid;
}

function CategoryArt({ category }) {
  if (category === "prenda") return <span className="public-hub-art public-hub-art-prenda" aria-hidden="true"><i/><b/><em/></span>;
  if (category === "nombre") return <span className="public-hub-art public-hub-art-nombre" aria-hidden="true"><i>P</i><b>P</b><em>27</em></span>;
  return <span className="public-hub-art public-hub-art-libre" aria-hidden="true"><i/><b/><em/><strong>✳</strong></span>;
}

function StatCard({ label, value, note, icon, accent }) {
  return (
    <article className={"pps-stat-card" + (accent ? " is-" + accent : "")}>
      <div className="pps-stat-top"><span>{label}</span><i><Glyph name={icon} size={18}/></i></div>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}
function EmptyPanel({ title, text, action, icon = "layers" }) {
  return (
    <div className="pps-empty">
      <span><Glyph name={icon} size={21}/></span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action || null}
    </div>
  );
}
function BarChart({ items, emptyText = "Todavía no hay datos suficientes para graficar." }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  if (!items.length || items.every((item) => item.value === 0)) return <div className="pps-chart-empty">{emptyText}</div>;
  return (
    <div className="pps-bar-chart">
      {items.map((item) => (
        <div className="pps-bar-row" key={item.id}>
          <div className="pps-bar-label"><span title={item.label}>{item.label}</span><b>{moneylessNumber(item.value)}</b></div>
          <div className="pps-bar-track"><i style={{ width: Math.max(item.value > 0 ? 3 : 0, (item.value / max) * 100) + "%" }}/></div>
        </div>
      ))}
    </div>
  );
}

function TrendChart({ items }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <div className="pps-trend-chart">
      {items.map((item) => (
        <div className="pps-trend-column" key={item.id}>
          <div className="pps-trend-value">{item.value ? moneylessNumber(item.value) : ""}</div>
          <div className="pps-trend-track"><i style={{ height: Math.max(item.value > 0 ? 4 : 0, (item.value / max) * 100) + "%" }}/></div>
          <small>{item.label}</small>
        </div>
      ))}
    </div>
  );
}

function DonutChart({ items, total }) {
  const colors = ["#344FC2", "#E7BC42", "#5E9B87", "#8B81C8", "#A8B5D3", "#CB8B6B"];
  let running = 0;
  const gradient = items.map((item, index) => {
    const start = running;
    running += total ? (item.value / total) * 100 : 0;
    return colors[index % colors.length] + " " + start + "% " + running + "%";
  }).join(", ");
  if (!total) return <div className="pps-donut-empty"><span>0</span><small>registros</small></div>;
  return (
    <div className="pps-donut-layout">
      <div className="pps-donut" style={{ background: "conic-gradient(" + gradient + ")" }}>
        <div><strong>{moneylessNumber(total)}</strong><small>total</small></div>
      </div>
      <div className="pps-donut-legend">
        {items.map((item, index) => (
          <div key={item.label}><i style={{ background: colors[index % colors.length] }}/><span>{item.label}</span><b>{moneylessNumber(item.value)}</b></div>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard({ authUser, authRole, onSignOut, onNavigate }) {
  const isOwner = authRole === "owner";
  const isCoowner = authRole === "coowner";
  const canInvite = hasPermission(authRole, "admin_invites:create");
  const canManageRoster = hasPermission(authRole, "participants:create");
  const canEditParticipantGroup = canUpdateParticipantGroup(authRole);
  const roleLabel = ROLE_LABELS[authRole] || "Equipo";
  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState({
    participants: [], proposals: [], options: [], votes: [],
    publishedTallies: [], invites: [], roles: [], audit: [],
  });
  const [loading, setLoading] = useState(true);
  const [lastQueriedAt, setLastQueriedAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState("");
  const [participantFilter, setParticipantFilter] = useState("all");
  const [proposalFilter, setProposalFilter] = useState("all");
  const [proposalCategoryFilter, setProposalCategoryFilter] = useState("all");
  const [selectedChartProposal, setSelectedChartProposal] = useState("");
  const [participantDraft, setParticipantDraft] = useState({ first_name: "", second_name: "", last_name: "", second_last_name: "", email: "", group_name: "" });
  const [voteFilter, setVoteFilter] = useState("pending");
  const [participantEditor, setParticipantEditor] = useState(null);
  const [participantGroupEditor, setParticipantGroupEditor] = useState(null);
  const [proposalDraft, setProposalDraft] = useState({ category: "prenda", title: "", description: "", starts_at: "", ends_at: "", imageFile: null, imagePreview: "" });
  const [proposalEditor, setProposalEditor] = useState(null);
  const [inviteDraft, setInviteDraft] = useState({ email: "", role: "admin" });
  const modalRestoreFocus = useRef(null);
  const modalOpen = Boolean(participantEditor || participantGroupEditor || proposalEditor);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    modalRestoreFocus.current = document.activeElement;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => {
      document.querySelector(".pps-modal [data-modal-initial-focus]")?.focus()
        || document.querySelector(".pps-modal button:not(:disabled)")?.focus();
    });
    const handleModalKeyDown = (event) => {
      const dialog = document.querySelector(".pps-modal[role='dialog']");
      if (!dialog) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setParticipantEditor(null);
        setParticipantGroupEditor(null);
        setProposalEditor(null);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [...dialog.querySelectorAll(
        "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])"
      )].filter((element) => element.getClientRects().length);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleModalKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", handleModalKeyDown);
      document.body.style.overflow = previousOverflow;
      window.requestAnimationFrame(() => modalRestoreFocus.current?.focus?.());
    };
  }, [modalOpen]);

  const notify = (kind, message) => setNotice({ kind, message });
  const refreshAll = async (silent = false) => {
    if (!silent) setLoading(true);
    const baseQueries = await Promise.all([
      supabase.from("participants").select("id, email, first_name, second_name, last_name, second_last_name, group_name, user_id, is_active, created_at").order("created_at", { ascending: false }),
      supabase.from("voting_proposals").select("id, title, description, category, image_url, image_path, status, starts_at, ends_at, results_published, created_by, created_at, updated_at").order("created_at", { ascending: false }),
      supabase.from("voting_options").select("id, proposal_id, label, description, sort_order, created_by, created_at").order("sort_order", { ascending: true }),
    ]);

    const [participantsResult, proposalsResult, optionsResult] = baseQueries;
    const errors = [participantsResult.error, proposalsResult.error, optionsResult.error].filter(Boolean);

    let voteRows = [];
    let tallyRows = [];
    let inviteRows = [];
    let roleRows = [];
    let auditRows = [];

    if (isOwner) {
      const [votesResult, invitesResult, rolesResult, auditResult] = await Promise.all([
        supabase.from("votes").select("id, proposal_id, option_id, user_id, status, comment, reviewed_at, reviewed_by, created_at").order("created_at", { ascending: false }),
        supabase.from("admin_invites").select("id, email, role, created_by, created_at, claimed_by, claimed_at").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("user_id, role, assigned_by, created_at"),
        supabase.from("admin_audit_log").select("id, actor_id, action, table_name, record_id, record_data, created_at").order("created_at", { ascending: false }).limit(80),
      ]);
      voteRows = votesResult.data || [];
      inviteRows = invitesResult.data || [];
      roleRows = rolesResult.data || [];
      auditRows = auditResult.data || [];
      errors.push(votesResult.error, invitesResult.error, rolesResult.error, auditResult.error);
    } else {
      if (isCoowner) {
        const invitesResult = await supabase.from("admin_invites").select("id, email, role, created_by, created_at, claimed_by, claimed_at").order("created_at", { ascending: false });
        inviteRows = invitesResult.data || [];
        errors.push(invitesResult.error);
      }
      const publicIds = (proposalsResult.data || []).filter((proposal) => proposal.results_published).map((proposal) => proposal.id);
      if (publicIds.length) {
        const talliesResult = await supabase.from("vote_tallies").select("proposal_id, option_id, vote_count, updated_at").in("proposal_id", publicIds);
        tallyRows = talliesResult.data || [];
        errors.push(talliesResult.error);
      }
    }

    setData({
      participants: participantsResult.data || [],
      proposals: proposalsResult.data || [],
      options: optionsResult.data || [],
      votes: voteRows,
      publishedTallies: tallyRows,
      invites: inviteRows,
      roles: roleRows,
      audit: auditRows,
    });
    const firstError = errors.find(Boolean);
    setLastQueriedAt(new Date());
    if (firstError) notify("error", "Algunos datos no pudieron cargarse: " + firstError.message);
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    refreshAll();
  }, [authRole]);

  const activeParticipants = useMemo(() => data.participants.filter((row) => row.is_active), [data.participants]);
  const openProposals = useMemo(() => data.proposals.filter((row) => row.status === "open"), [data.proposals]);
  const closedProposals = useMemo(() => data.proposals.filter((row) => row.status === "closed"), [data.proposals]);
  const approvedVotes = useMemo(() => data.votes.filter((vote) => vote.status === "approved"), [data.votes]);
  const pendingVotes = useMemo(() => data.votes.filter((vote) => vote.status === "pending"), [data.votes]);
  const metrics = useMemo(() => {
    if (isOwner) return approvedVotes.map((vote) => ({ ...vote, quantity: 1 }));
    return data.publishedTallies.map((row) => ({ ...row, quantity: Number(row.vote_count || 0) }));
  }, [approvedVotes, data.publishedTallies, isOwner]);
  const totalVotes = metrics.reduce((sum, row) => sum + row.quantity, 0);
  const proposalVoteStats = useMemo(() => data.proposals
    .filter((proposal) => isOwner || proposal.results_published)
    .map((proposal) => ({
      id: proposal.id,
      label: proposal.title,
      value: metrics.filter((row) => row.proposal_id === proposal.id).reduce((sum, row) => sum + row.quantity, 0),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6), [data.proposals, metrics, isOwner]);
  const groupStats = useMemo(() => {
    const groups = new Map();
    activeParticipants.forEach((row) => groups.set(row.group_name, (groups.get(row.group_name) || 0) + 1));
    return Array.from(groups.entries()).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }, [activeParticipants]);
  const activeParticipantUserIds = useMemo(
    () => new Set(activeParticipants.map((row) => row.user_id).filter(Boolean)),
    [activeParticipants]
  );
  const votedUsers = useMemo(
    () => new Set(approvedVotes.filter((row) => activeParticipantUserIds.has(row.user_id)).map((row) => row.user_id)).size,
    [approvedVotes, activeParticipantUserIds]
  );
  const participationRate = activeParticipants.length ? Math.round((votedUsers / activeParticipants.length) * 100) : 0;
  const weeklyVoteStats = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const dayKey = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
      const value = approvedVotes.filter((vote) => {
        const voteDate = new Date(vote.created_at);
        const voteKey = voteDate.getFullYear() + "-" + String(voteDate.getMonth() + 1).padStart(2, "0") + "-" + String(voteDate.getDate()).padStart(2, "0");
        return voteKey === dayKey;
      }).length;
      days.push({ id: dayKey, label: new Intl.DateTimeFormat("es-PA", { weekday: "short", day: "numeric" }).format(date), value });
    }
    return days;
  }, [approvedVotes]);
  const selectedProposal = data.proposals.find((proposal) => proposal.id === selectedChartProposal) || data.proposals.find((proposal) => proposal.status === "open") || data.proposals[0];
  const selectedProposalChart = selectedProposal ? [{
    id: selectedProposal.id,
    label: selectedProposal.title,
    value: metrics.filter((row) => row.proposal_id === selectedProposal.id).reduce((sum, row) => sum + row.quantity, 0),
  }] : [];
  const searchedParticipants = data.participants.filter((row) => {
    const text = [row.first_name, row.second_name, row.last_name, row.second_last_name, row.email, row.group_name].join(" ").toLowerCase();
    const queryMatches = text.includes(search.toLowerCase());
    const statusMatches = participantFilter === "all" || (participantFilter === "active" ? row.is_active : !row.is_active);
    return queryMatches && statusMatches;
  });
  const shownProposals = data.proposals.filter((row) =>
    (proposalFilter === "all" || row.status === proposalFilter) &&
    (proposalCategoryFilter === "all" || (row.category || "libre") === proposalCategoryFilter)
  );
  const roleByUser = new Map(data.roles.map((row) => [row.user_id, row]));
  const invitedAdminCount = data.invites.filter((row) => row.role === "admin" && (!row.claimed_by || roleByUser.get(row.claimed_by)?.role === "admin")).length;

  const exportParticipants = () => downloadCsv("pps-participantes.csv",
    ["Primer nombre", "Segundo nombre", "Primer apellido", "Segundo apellido", "Correo", "Grupo", "Estado", "Cuenta vinculada", "Fecha de alta"],
    data.participants.map((row) => [
      row.first_name, row.second_name || "", row.last_name, row.second_last_name || "",
      row.email, row.group_name, row.is_active ? "Activo" : "Inactivo",
      row.user_id ? "Sí" : "No", dateLabel(row.created_at, true),
    ]));
  const exportProposals = () => downloadCsv("pps-propuestas.csv",
    ["Categoría", "Propuesta individual", "Descripción", "Imagen", "Estado", "Votos", "Inicio", "Cierre", "Resultados públicos"],
    data.proposals.map((proposal) => [
      proposal.category || "libre",
      proposal.title,
      proposal.description,
      proposal.image_url || "",
      proposal.status,
      data.votes.filter((vote) => vote.proposal_id === proposal.id && vote.status === "approved").length,
      dateLabel(proposal.starts_at, true),
      dateLabel(proposal.ends_at, true),
      proposal.results_published ? "Sí" : "No",
    ]));
  const exportVotes = () => {
    if (!isOwner) return;
    const participantsByUser = new Map(data.participants.filter((row) => row.user_id).map((row) => [row.user_id, row]));
    const proposalsById = new Map(data.proposals.map((row) => [row.id, row]));
    downloadCsv("pps-votos-y-revision.csv",
      ["Categoría", "Propuesta", "Primer nombre", "Segundo nombre", "Primer apellido", "Segundo apellido", "Correo", "Grupo", "Estado del voto", "Comentario", "Fecha del voto", "Fecha de revisión"],
      data.votes.map((vote) => {
        const participant = participantsByUser.get(vote.user_id) || {};
        const proposal = proposalsById.get(vote.proposal_id) || {};
        return [
          proposal.category || "libre", proposal.title || "",
          participant.first_name || "", participant.second_name || "",
          participant.last_name || "", participant.second_last_name || "",
          participant.email || "", participant.group_name || "",
          vote.status || "pending", vote.comment || "",
          dateLabel(vote.created_at, true), dateLabel(vote.reviewed_at, true),
        ];
      }));
  };
  const exportResults = () => {
    if (!isOwner) return;
    const rows = data.proposals.map((proposal) => {
      const total = data.votes.filter((vote) => vote.proposal_id === proposal.id && vote.status === "approved").length;
      return [
        proposal.category || "libre",
        proposal.title,
        proposal.description,
        total,
        proposal.status,
        proposal.results_published ? "Publicado" : "Privado",
      ];
    });
    downloadCsv("pps-resultados-por-propuesta.csv", ["Categoría", "Propuesta", "Descripción", "Votos", "Estado", "Visibilidad"], rows);
  };

  const addParticipant = async (event) => {
    event.preventDefault();
    if (!canManageRoster) { notify("error", "Tu rol no permite crear participantes."); return; }
    const names = [participantDraft.first_name, participantDraft.second_name, participantDraft.last_name, participantDraft.second_last_name];
    if (names.some((value) => !value.trim()) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(participantDraft.email.trim()) ||
        !GROUP_SET.has(participantDraft.group_name)) {
      notify("error", "Completa los cuatro campos de nombre y apellido, un correo válido y selecciona un grupo.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("participants").insert({
      first_name: participantDraft.first_name.trim(),
      second_name: participantDraft.second_name.trim(),
      last_name: participantDraft.last_name.trim(),
      second_last_name: participantDraft.second_last_name.trim(),
      email: participantDraft.email.trim().toLowerCase(),
      group_name: participantDraft.group_name,
      is_active: true,
      user_id: null,
      created_by: authUser.id,
    });
    setBusy(false);
    if (error) notify("error", error.message);
    else {
      setParticipantDraft({ first_name: "", second_name: "", last_name: "", second_last_name: "", email: "", group_name: "" });
      notify("success", "Participante añadido correctamente.");
      refreshAll(true);
    }
  };

  const importParticipants = async (event) => {
    if (!canManageRoster) { notify("error", "Tu rol no permite importar participantes."); return; }
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      notify("error", "Para importar desde Excel, guarda primero el archivo como CSV UTF-8.");
      return;
    }
    setBusy(true);
    try {
      const source = await file.text();
      const parsed = parseParticipantCsv(source);
      const rows = parsed.map((row) => ({ ...row, is_active: true, user_id: null, created_by: authUser.id }));
      const { error } = await supabase.from("participants").insert(rows);
      if (error) throw error;
      notify("success", "Se importaron " + moneylessNumber(rows.length) + " participantes.");
      refreshAll(true);
    } catch (error) {
      notify("error", error.message || "No se pudo importar el archivo.");
    } finally {
      setBusy(false);
    }
  };

  const saveParticipant = async (event) => {
    event.preventDefault();
    if (!isOwner || !participantEditor) return;
    setBusy(true);
    const { error } = await supabase.from("participants").update({
      first_name: participantEditor.first_name.trim(),
      second_name: (participantEditor.second_name || "").trim() || null,
      last_name: participantEditor.last_name.trim(),
      second_last_name: (participantEditor.second_last_name || "").trim() || null,
      email: participantEditor.email.trim().toLowerCase(),
      group_name: participantEditor.group_name,
      is_active: participantEditor.is_active,
    }).eq("id", participantEditor.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else {
      notify("success", "Información del participante actualizada.");
      setParticipantEditor(null);
      refreshAll(true);
    }
  };
  const saveParticipantGroup = async (event) => {
    event.preventDefault();
    if (!canEditParticipantGroup || !participantGroupEditor) return;
    const group = normaliseGroup(participantGroupEditor.group_name);
    if (!group || !GROUP_SET.has(group)) {
      notify("error", "Selecciona un grupo válido de la lista oficial A–Y, incluyendo Ñ.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.from("participants")
        .update({ group_name: group })
        .eq("id", participantGroupEditor.id);
      if (error) throw error;
      notify("success", "Grupo del estudiante actualizado.");
      setParticipantGroupEditor(null);
      refreshAll(true);
    } catch (error) {
      notify("error", error?.message || "No se pudo actualizar el grupo.");
    } finally {
      setBusy(false);
    }
  };

  const deleteParticipant = async (row) => {
    if (!isOwner || !window.confirm("¿Eliminar a " + participantFullName(row) + "? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    const { error } = await supabase.from("participants").delete().eq("id", row.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Participante eliminado."); refreshAll(true); }
  };

  const selectProposalImage = (event, setter) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      notify("error", "Usa una imagen JPG, PNG o WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("error", "La imagen no puede superar los 5 MB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setter((current) => ({ ...current, imageFile: file, imagePreview: String(reader.result || "") }));
    reader.onerror = () => notify("error", "No se pudo leer la imagen seleccionada.");
    reader.readAsDataURL(file);
  };

  const uploadProposalImage = async (file) => {
    if (!file) return null;
    const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" })[file.type];
    const path = `proposals/${authUser.id}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("proposal-images").upload(path, file, { cacheControl: "3600", upsert: false });
    if (error) throw error;
    const { data: publicData } = supabase.storage.from("proposal-images").getPublicUrl(path);
    return { path, url: publicData.publicUrl };
  };

  const addProposal = async (event) => {
    event.preventDefault();
    if (!hasPermission(authRole, "proposals:create")) {
      notify("error", "Tu rol no permite crear propuestas.");
      return;
    }
    const intent = event.nativeEvent?.submitter?.value === "review" ? "review" : "draft";
    if (!proposalDraft.title.trim()) {
      notify("error", "Escribe el nombre o título de la propuesta.");
      return;
    }
    if (proposalDraft.starts_at && proposalDraft.ends_at && new Date(proposalDraft.ends_at) <= new Date(proposalDraft.starts_at)) {
      notify("error", "La fecha de cierre debe ser posterior a la fecha de apertura.");
      return;
    }

    setBusy(true);
    let uploadedImage = null;
    let createdProposalId = null;
    try {
      if (proposalDraft.category === "prenda" && proposalDraft.imageFile) {
        uploadedImage = await uploadProposalImage(proposalDraft.imageFile);
      }
      const { data: inserted, error } = await supabase.from("voting_proposals").insert({
        title: proposalDraft.title.trim(),
        description: proposalDraft.description.trim(),
        category: proposalDraft.category,
        image_url: uploadedImage?.url || null,
        image_path: uploadedImage?.path || null,
        status: "draft",
        starts_at: proposalDraft.starts_at ? new Date(proposalDraft.starts_at).toISOString() : null,
        ends_at: proposalDraft.ends_at ? new Date(proposalDraft.ends_at).toISOString() : null,
        results_published: false,
        created_by: authUser.id,
      }).select("id").single();
      if (error || !inserted) throw error || new Error("No se pudo crear la propuesta.");
      createdProposalId = inserted.id;

      // Each proposal remains a single-option ballot. The database migration adds a unique guard.
      const { error: optionError } = await supabase.from("voting_options").insert({
        proposal_id: inserted.id,
        label: "Voto por esta propuesta",
        description: "",
        sort_order: 0,
        created_by: authUser.id,
      });
      if (optionError) throw new Error("No se pudo preparar la papeleta única de esta propuesta: " + optionError.message);

      if (intent === "review") {
        const { error: reviewError } = await supabase.rpc("submit_proposal_for_review", {
          p_proposal_id: inserted.id,
        });
        if (reviewError) {
          setProposalDraft({ category: "prenda", title: "", description: "", starts_at: "", ends_at: "", imageFile: null, imagePreview: "" });
          notify("error", "La propuesta se guardó como borrador, pero no pudo enviarse a revisión: " + reviewError.message);
          return;
        }
      }

      setProposalDraft({ category: "prenda", title: "", description: "", starts_at: "", ends_at: "", imageFile: null, imagePreview: "" });
      notify("success", intent === "review"
        ? "Propuesta enviada al Owner. Todavía no aparece en las votaciones públicas."
        : "Propuesta guardada como borrador. Solo el Owner puede autorizar su publicación.");
    } catch (error) {
      if (createdProposalId) {
        await supabase.from("voting_proposals").delete().eq("id", createdProposalId);
      }
      if (uploadedImage?.path) await supabase.storage.from("proposal-images").remove([uploadedImage.path]);
      notify("error", error?.message || "No se pudo crear la propuesta.");
    } finally {
      setBusy(false);
      refreshAll(true);
    }
  };

  const editProposal = (proposal) => {
    setProposalEditor({
      ...proposal,
      category: proposal.category || "libre",
      starts_at: dateTimeInput(proposal.starts_at),
      ends_at: dateTimeInput(proposal.ends_at),
      imageFile: null,
      imagePreview: proposal.image_url || "",
    });
  };

  const updateProposal = async (event) => {
    event.preventDefault();
    if (!proposalEditor || !canEditOwnDraft(authRole, proposalEditor, authUser.id)) return;
    if (!proposalEditor.title.trim()) {
      notify("error", "El título de la propuesta no puede quedar vacío.");
      return;
    }
    if (proposalEditor.starts_at && proposalEditor.ends_at && new Date(proposalEditor.ends_at) <= new Date(proposalEditor.starts_at)) {
      notify("error", "La fecha de cierre debe ser posterior a la apertura.");
      return;
    }
    setBusy(true);
    let uploadedImage = null;
    try {
      if (proposalEditor.category === "prenda" && proposalEditor.imageFile) {
        uploadedImage = await uploadProposalImage(proposalEditor.imageFile);
      }
      const patch = {
        title: proposalEditor.title.trim(),
        description: proposalEditor.description.trim(),
        category: proposalEditor.category,
        image_url: uploadedImage?.url || (proposalEditor.category === "prenda" ? proposalEditor.image_url || null : null),
        image_path: uploadedImage?.path || (proposalEditor.category === "prenda" ? proposalEditor.image_path || null : null),
        starts_at: proposalEditor.starts_at ? new Date(proposalEditor.starts_at).toISOString() : null,
        ends_at: proposalEditor.ends_at ? new Date(proposalEditor.ends_at).toISOString() : null,
      };
      const { error } = await supabase.from("voting_proposals").update(patch)
        .eq("id", proposalEditor.id)
        .eq("created_by", isOwner ? proposalEditor.created_by : authUser.id);
      if (error) throw error;
      if (uploadedImage?.path && proposalEditor.image_path) {
        const { error: cleanupError } = await supabase.storage.from("proposal-images").remove([proposalEditor.image_path]);
        if (cleanupError) notify("error", "La propuesta se actualizó, pero no se pudo limpiar la imagen anterior.");
      }
      notify("success", "Borrador actualizado. El historial de votos no se ha modificado.");
      setProposalEditor(null);
      refreshAll(true);
    } catch (error) {
      if (uploadedImage?.path) await supabase.storage.from("proposal-images").remove([uploadedImage.path]);
      notify("error", error?.message || "No se pudo actualizar la propuesta.");
    } finally {
      setBusy(false);
    }
  };

  const setProposalStatus = async (proposal, status) => {
    if (!isOwner || !["open", "closed"].includes(status)) return;
    if (status === "open") {
      const optionCount = data.options.filter((option) => option.proposal_id === proposal.id).length;
      if (optionCount !== 1) { notify("error", "La propuesta debe tener exactamente una opción técnica de voto."); return; }
      if (proposal.ends_at && new Date(proposal.ends_at) <= new Date()) { notify("error", "La fecha de cierre ya pasó. Ajusta las fechas antes de abrirla."); return; }
      if (!window.confirm(proposal.status === "closed"
        ? "¿Reabrir la votación «" + proposal.title + "»?"
        : "¿Abrir la votación «" + proposal.title + "»?")) return;
    }
    if (status === "closed" && !window.confirm("¿Cerrar la votación «" + proposal.title + "»? No se admitirán más votos.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("set_proposal_status", {
      p_proposal_id: proposal.id,
      p_status: status,
    });
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", status === "open" ? "Votación abierta." : "Votación cerrada."); refreshAll(true); }
  };

  const submitProposalForReview = async (proposal) => {
    if (!canEditOwnDraft(authRole, proposal, authUser.id) || proposal.status !== "draft") return;
    if (!window.confirm("¿Enviar «" + proposal.title + "» al Owner para revisión? Ya no podrás editarla mientras esté pendiente.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("submit_proposal_for_review", {
      p_proposal_id: proposal.id,
    });
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Propuesta enviada al Owner para revisión."); refreshAll(true); }
  };

  const reviewProposal = async (proposal, decision) => {
    if (!isOwner || proposal.status !== "pending_review" || !["open", "draft", "rejected"].includes(decision)) return;
    if (decision === "open") {
      const optionCount = data.options.filter((option) => option.proposal_id === proposal.id).length;
      if (optionCount !== 1) { notify("error", "La propuesta debe tener exactamente una opción técnica de voto."); return; }
      if (proposal.ends_at && new Date(proposal.ends_at) <= new Date()) { notify("error", "La fecha de cierre ya pasó. Ajusta las fechas antes de aprobar."); return; }
    }
    const prompt = decision === "open" ? "¿Aprobar y abrir la votación?"
      : decision === "draft" ? "¿Devolver esta propuesta al borrador para que pueda corregirse?"
      : "¿Rechazar esta propuesta?";
    if (!window.confirm(prompt + " «" + proposal.title + "»")) return;
    setBusy(true);
    const { error } = await supabase.rpc("review_proposal", {
      p_proposal_id: proposal.id,
      p_decision: decision,
    });
    setBusy(false);
    if (error) notify("error", error.message);
    else {
      notify("success", decision === "open" ? "Propuesta aprobada y votación abierta."
        : decision === "draft" ? "Propuesta devuelta al borrador."
        : "Propuesta rechazada.");
      refreshAll(true);
    }
  };

  const togglePublished = async (proposal) => {
    if (!isOwner) return;
    if (!proposal.results_published && proposal.status !== "closed") {
      notify("error", "Cierra la votación antes de publicar sus resultados.");
      return;
    }
    const next = !proposal.results_published;
    if (!window.confirm(next ? "¿Publicar oficialmente los resultados de «" + proposal.title + "»?" : "¿Ocultar los resultados públicos de «" + proposal.title + "»?")) return;
    setBusy(true);
    const { error } = await supabase.from("voting_proposals").update({ results_published: next }).eq("id", proposal.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", next ? "Resultados publicados." : "Resultados retirados de la consulta pública."); refreshAll(true); }
  };
  const deleteProposal = async (proposal) => {
    if (!isOwner || proposal.status !== "draft") return;
    const hasVotes = data.votes.some((vote) => vote.proposal_id === proposal.id);
    if (hasVotes) { notify("error", "No se puede eliminar una propuesta que ya tiene votos registrados."); return; }
    if (!window.confirm("¿Eliminar definitivamente el borrador «" + proposal.title + "»?")) return;
    setBusy(true);
    const { error } = await supabase.from("voting_proposals").delete().eq("id", proposal.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Borrador eliminado."); refreshAll(true); }
  };

  const reviewVote = async (vote, decision) => {
    if (!isOwner || vote.status !== "pending" || !["approved", "rejected"].includes(decision)) return;
    setBusy(true);
    const { error } = await supabase.rpc("review_vote", {
      p_vote_id: vote.id,
      p_decision: decision,
    });
    setBusy(false);
    if (error) notify("error", error.message);
    else {
      notify("success", decision === "approved"
        ? "Voto aprobado. Ya forma parte del recuento oficial."
        : "Voto rechazado. No se incluirá en los resultados.");
      refreshAll(true);
    }
  };

  const addInvite = async (event) => {
    event.preventDefault();
    if (!canInvite) { notify("error", "Tu rol no permite invitar cuentas administrativas."); return; }
    const email = inviteDraft.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { notify("error", "Introduce un correo electrónico válido."); return; }
    if (email === (authUser.email || "").toLowerCase()) { notify("error", "No puedes crear una invitación para tu propia cuenta."); return; }
    if (!isOwner && inviteDraft.role !== "admin") { notify("error", "El co-owner solo puede invitar administradores."); return; }
    if (data.invites.some((invite) => invite.email === email)) { notify("error", "Ya existe una invitación para ese correo."); return; }
    setBusy(true);
    const { error } = await supabase.from("admin_invites").insert({ email, role: inviteDraft.role, created_by: authUser.id });
    setBusy(false);
    if (error) notify("error", error.message);
    else { setInviteDraft({ email: "", role: "admin" }); notify("success", "Invitación creada. La persona recibirá acceso al iniciar sesión con ese correo."); refreshAll(true); }
  };
  const changeMemberRole = async (invite, nextRole) => {
    if (!isOwner || !invite.claimed_by || !window.confirm("¿Cambiar el acceso de " + invite.email + " a " + (ROLE_LABELS[nextRole] || nextRole) + "?")) return;
    setBusy(true);
    if (nextRole === "student") {
      const { error: roleError } = await supabase.from("user_roles").update({ role: "student", assigned_by: authUser.id }).eq("user_id", invite.claimed_by);
      if (roleError) { setBusy(false); notify("error", roleError.message); return; }
      const { error: inviteError } = await supabase.from("admin_invites").delete().eq("id", invite.id);
      setBusy(false);
      if (inviteError) notify("error", inviteError.message);
      else notify("success", "Acceso administrativo retirado.");
    } else {
      const { error: roleError } = await supabase.from("user_roles").update({ role: nextRole, assigned_by: authUser.id }).eq("user_id", invite.claimed_by);
      if (roleError) { setBusy(false); notify("error", roleError.message); return; }
      const { error: inviteError } = await supabase.from("admin_invites").update({ role: nextRole }).eq("id", invite.id);
      setBusy(false);
      if (inviteError) notify("error", inviteError.message);
      else notify("success", "Permiso actualizado.");
    }
    refreshAll(true);
  };
  const deleteInvite = async (invite) => {
    if (!isOwner || invite.claimed_at) return;
    if (!window.confirm("¿Cancelar la invitación de " + invite.email + "?")) return;
    setBusy(true);
    const { error } = await supabase.from("admin_invites").delete().eq("id", invite.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Invitación cancelada."); refreshAll(true); }
  };

  const deleteVote = async (vote) => {
    if (!isOwner || !window.confirm("¿Anular este voto? El cambio quedará registrado en la auditoría.")) return;
    setBusy(true);
    const { error } = await supabase.from("votes").delete().eq("id", vote.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Voto anulado y recuento actualizado."); refreshAll(true); }
  };

  const changeTab = (tab) => {
    setActiveTab(tab);
    setNotice(null);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const behavior = reduced ? "auto" : "smooth";
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior });
      document.querySelector(".pps-admin-main")?.scrollTo({ top: 0, behavior });
    });
  };

  const renderOverview = () => (
    <>
      {isOwner ? (
        <section className="pps-participation-hero" aria-labelledby="pps-participation-title">
          <div className="pps-participation-copy">
            <span className="pps-overline">PARTICIPACIÓN DEL PADRÓN ACTIVO</span>
            <h2 id="pps-participation-title">{activeParticipants.length ? participationRate + "%" : "—"}</h2>
            <p>{moneylessNumber(votedUsers)} de {moneylessNumber(activeParticipants.length)} participantes activos tienen al menos un voto aprobado.</p>
          </div>
          <div className="pps-participation-meter" role="progressbar" aria-label="Participación de estudiantes únicos sobre el padrón activo" aria-valuemin="0" aria-valuemax="100" aria-valuenow={activeParticipants.length ? participationRate : 0}>
            <span style={{ width: (activeParticipants.length ? participationRate : 0) + "%" }}/>
          </div>
          <small>El porcentaje utiliza estudiantes únicos con votos aprobados; cada estudiante puede votar en varias propuestas.</small>
        </section>
      ) : (
        <section className="pps-public-count-lead">
          <div><span className="pps-overline">RECUENTOS DISPONIBLES</span><strong>{moneylessNumber(totalVotes)}</strong></div>
          <p>Votos correspondientes únicamente a propuestas cuyos resultados han sido publicados. No representa el número de estudiantes únicos.</p>
        </section>
      )}
      <div className="pps-stat-grid pps-stat-grid-secondary">
        <StatCard label="Participantes activos" value={moneylessNumber(activeParticipants.length)} note={moneylessNumber(data.participants.length - activeParticipants.length) + " inactivos"} icon="users"/>
        {isOwner
          ? <StatCard label="Votos pendientes" value={moneylessNumber(pendingVotes.length)} note="Revisión administrativa" icon="vote" accent={pendingVotes.length ? "gold" : ""}/>
          : <StatCard label="Resultados publicados" value={moneylessNumber(data.proposals.filter((proposal) => proposal.results_published).length)} note="Disponibles para consulta" icon="chart"/>}
        <StatCard label="Propuestas abiertas" value={moneylessNumber(openProposals.length)} note={moneylessNumber(closedProposals.length) + " cerradas"} icon="vote"/>
      </div>

      <div className="pps-dashboard-grid">
        <section className="pps-panel pps-chart-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">PARTICIPACIÓN</span><h2>Votos por propuesta</h2><p>{isOwner ? "Comparación basada en votos aprobados." : "Comparación limitada a resultados publicados."}</p></div><span className="pps-panel-mark"><Glyph name="chart"/></span></div>
          <BarChart items={proposalVoteStats} emptyText="Los gráficos aparecerán cuando se registren votos."/>
        </section>
        <section className="pps-panel pps-chart-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">DISTRIBUCIÓN</span><h2>Participantes por grupo</h2><p>Composición de los registros escolares activos.</p></div><span className="pps-panel-mark"><Glyph name="users"/></span></div>
          <DonutChart items={groupStats} total={activeParticipants.length}/>
        </section>
        <section className="pps-panel pps-chart-panel pps-wide-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">VOTOS POR PROPUESTA</span><h2>Detalle de participación</h2><p>{isOwner ? "Análisis interno de cada propuesta, incluso antes de publicar resultados." : "Detalle limitado a resultados que ya son públicos."}</p></div>
            <select value={selectedProposal?.id || ""} onChange={(event) => setSelectedChartProposal(event.target.value)}>
              <option value="">Selecciona una propuesta</option>
              {data.proposals.map((proposal) => <option key={proposal.id} value={proposal.id}>{proposal.title}</option>)}
            </select>
          </div>
          {selectedProposal ? <BarChart items={selectedProposalChart} emptyText="Esta propuesta todavía no tiene votos registrados."/> : <div className="pps-chart-empty">No hay propuestas disponibles.</div>}
        </section>
        {isOwner && <section className="pps-panel pps-chart-panel pps-wide-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">ACTIVIDAD RECIENTE</span><h2>Votos por día · últimos 7 días</h2><p>Ritmo de participación registrado en la base de datos.</p></div><span className="pps-panel-mark"><Glyph name="calendar"/></span></div>
          <TrendChart items={weeklyVoteStats}/>
        </section>}
      </div>

      <section className="pps-panel pps-quick-panel">
        <div className="pps-panel-heading"><div><span className="pps-overline">ACCESO RÁPIDO</span><h2>Gestión de la promoción</h2><p>Continúa directamente en el módulo que necesitas.</p></div></div>
        <div className="pps-quick-actions">
          <button type="button" onClick={() => changeTab("participants")}><Glyph name="users"/> Participantes <Glyph name="arrow" size={14}/></button>
          {isOwner && <button type="button" onClick={() => changeTab("results")}><Glyph name="vote"/> Revisar votos y resultados <Glyph name="arrow" size={14}/></button>}
          <button type="button" onClick={() => changeTab("proposals")}><Glyph name="layers"/> Crear propuesta <Glyph name="arrow" size={14}/></button>
          {canInvite && <button type="button" onClick={() => changeTab("team")}><Glyph name="shield"/> Administradores <Glyph name="arrow" size={14}/></button>}
        </div>
      </section>
    </>
  );

  const renderParticipants = () => (
    <>
      {canManageRoster && <details className="pps-panel pps-form-disclosure">
        <summary>
          <span><small className="pps-overline">NUEVO REGISTRO</small><strong>Añadir participante</strong><small>Incorpora un estudiante a la lista autorizada de la promoción.</small></span>
          <i><Glyph name="plus" size={18}/></i>
        </summary>
        <form className="pps-form-grid" onSubmit={addParticipant}>
          <label>Primer nombre<input required maxLength={70} value={participantDraft.first_name} onChange={(event) => setParticipantDraft({ ...participantDraft, first_name: event.target.value })} placeholder="Primer nombre"/></label>
          <label>Segundo nombre<input required maxLength={70} value={participantDraft.second_name} onChange={(event) => setParticipantDraft({ ...participantDraft, second_name: event.target.value })} placeholder="Segundo nombre"/></label>
          <label>Primer apellido<input required maxLength={70} value={participantDraft.last_name} onChange={(event) => setParticipantDraft({ ...participantDraft, last_name: event.target.value })} placeholder="Primer apellido"/></label>
          <label>Segundo apellido<input required maxLength={70} value={participantDraft.second_last_name} onChange={(event) => setParticipantDraft({ ...participantDraft, second_last_name: event.target.value })} placeholder="Segundo apellido"/></label>
          <label>Correo electrónico<input required type="email" value={participantDraft.email} onChange={(event) => setParticipantDraft({ ...participantDraft, email: event.target.value })} placeholder="estudiante@correo.com"/></label>
          <label>Grupo<select required value={participantDraft.group_name} onChange={(event) => setParticipantDraft({ ...participantDraft, group_name: event.target.value })}><option value="">Selecciona un grupo</option>{STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}</select></label>
          <div className="pps-form-actions"><button className="pps-primary-button" type="submit" disabled={busy}><Glyph name="plus" size={16}/> Añadir participante</button></div>
        </form>
      </details>}

      <section className="pps-panel">
        <div className="pps-panel-heading pps-panel-heading-wrap"><div><span className="pps-overline">DIRECTORIO ESCOLAR</span><h2>Participantes registrados <small>{moneylessNumber(data.participants.length)}</small></h2><p>La identidad escolar se vincula automáticamente cuando el correo coincide con la cuenta.</p></div>
          <div className="pps-toolbar-actions">
            <button className="pps-secondary-button" type="button" onClick={exportParticipants}><Glyph name="download" size={15}/> Exportar CSV para Excel</button>
            {canManageRoster && <label className="pps-secondary-button pps-file-button"><Glyph name="file" size={15}/> Importar CSV<input type="file" accept=".csv,text/csv" onChange={importParticipants} hidden/></label>}
          </div>
        </div>
        <div className="pps-table-tools">
          <label className="pps-search"><Glyph name="search" size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar nombre, correo o grupo"/></label>
          <select value={participantFilter} onChange={(event) => setParticipantFilter(event.target.value)}>
            <option value="all">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option>
          </select>
        </div>
        <div className="pps-table-wrap">
          <table className="pps-table pps-participants-table">
            <thead><tr><th>Participante</th><th>Grupo</th><th>Cuenta</th><th>Estado</th>{(isOwner || canEditParticipantGroup) && <th>Acciones</th>}</tr></thead>
            <tbody>
              {searchedParticipants.map((row) => (
                <tr key={row.id}>
                  <td><div className="pps-person-cell"><strong>{participantFullName(row)}</strong><small>{row.email}</small></div></td>
                  <td><span className="pps-group-chip">{row.group_name}</span></td>
                  <td><span className={row.user_id ? "pps-inline-state is-linked" : "pps-inline-state"}>{row.user_id ? "Vinculada" : "Sin vincular"}</span></td>
                  <td><span className={row.is_active ? "pps-status is-active" : "pps-status is-muted"}><i/>{row.is_active ? "Activo" : "Inactivo"}</span></td>
                  {(isOwner || canEditParticipantGroup) && <td><div className="pps-row-actions">{!isOwner && canEditParticipantGroup && <button type="button" title={"Cambiar grupo de " + participantFullName(row)} aria-label={"Cambiar grupo de " + participantFullName(row)} onClick={() => setParticipantGroupEditor({ ...row })}><Glyph name="edit" size={15}/></button>}{isOwner && <><button type="button" title="Editar participante" aria-label={"Editar participante " + participantFullName(row)} onClick={() => setParticipantEditor({ ...row })}><Glyph name="edit" size={15}/></button><button type="button" title="Eliminar participante" aria-label={"Eliminar participante " + participantFullName(row)} onClick={() => deleteParticipant(row)}><Glyph name="trash" size={15}/></button></>}</div></td>}
                </tr>
              ))}
              {!searchedParticipants.length && <tr><td colSpan={(isOwner || canEditParticipantGroup) ? 5 : 4}><EmptyPanel icon="users" title="No hay participantes" text="Ajusta la búsqueda o añade el primer registro."/></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pps-table-foot"><span>Mostrando {moneylessNumber(searchedParticipants.length)} de {moneylessNumber(data.participants.length)} registros</span><span>{isOwner ? "El Owner administra todos los campos y los registros." : canEditParticipantGroup ? "Puedes corregir únicamente el grupo de cada estudiante." : "Consulta los registros en modo de solo lectura."}</span></div>
      </section>
    </>
  );

  const renderProposals = () => (
    <>
      <section className="pps-panel">
        <div className="pps-panel-heading">
          <div>
            <span className="pps-overline">NUEVA PROPUESTA</span>
            <h2>Crear una propuesta</h2>
            <p>Guarda primero como borrador o envíala al Owner para revisión. Solo el Owner puede autorizar que una propuesta aparezca en las votaciones.</p>
          </div>
          <span className="pps-panel-mark"><Glyph name="layers"/></span>
        </div>
        <form className="pps-proposal-form" onSubmit={addProposal}>
          <div className="pps-category-choice" role="group" aria-label="Categoría de la propuesta">
            <button type="button" aria-pressed={proposalDraft.category === "prenda"} className={proposalDraft.category === "prenda" ? "is-selected" : ""} onClick={() => setProposalDraft({ ...proposalDraft, category: "prenda", imageFile: null, imagePreview: "" })}>
              <CategoryArt category="prenda"/><span>01 · VESTUARIO</span><strong>Prenda</strong><small>Diseños y vestuario</small>
            </button>
            <button type="button" aria-pressed={proposalDraft.category === "nombre"} className={proposalDraft.category === "nombre" ? "is-selected" : ""} onClick={() => setProposalDraft({ ...proposalDraft, category: "nombre", imageFile: null, imagePreview: "" })}>
              <CategoryArt category="nombre"/><span>02 · IDENTIDAD</span><strong>Nombre</strong><small>Identidad y conceptos</small>
            </button>
            <button type="button" aria-pressed={proposalDraft.category === "libre"} className={proposalDraft.category === "libre" ? "is-selected" : ""} onClick={() => setProposalDraft({ ...proposalDraft, category: "libre", imageFile: null, imagePreview: "" })}>
              <CategoryArt category="libre"/><span>03 · IDEAS</span><strong>Libre</strong><small>Otras ideas</small>
            </button>
          </div>

          <div className="pps-form-grid">
            <label className="pps-span-two">
              {proposalDraft.category === "prenda" ? "Nombre de la prenda" : proposalDraft.category === "nombre" ? "Nombre propuesto" : "Título de la idea"}
              <input required maxLength={140} value={proposalDraft.title} onChange={(event) => setProposalDraft({ ...proposalDraft, title: event.target.value })} placeholder={proposalDraft.category === "prenda" ? "Ej. Hoodie oficial de la promoción" : proposalDraft.category === "nombre" ? "Ej. Generación Áurea" : "Ej. Mural de recuerdos de 12°"}/>
            </label>
            <label className="pps-span-two">
              {proposalDraft.category === "prenda" ? "Detalles del diseño" : proposalDraft.category === "nombre" ? "¿Qué representa este nombre?" : "Explica la propuesta"}
              <textarea rows={3} maxLength={1200} value={proposalDraft.description} onChange={(event) => setProposalDraft({ ...proposalDraft, description: event.target.value })} placeholder={proposalDraft.category === "prenda" ? "Describe colores, estilo, material o detalles importantes." : proposalDraft.category === "nombre" ? "Cuenta el significado o la razón de esta sugerencia." : "Describe cómo funcionaría y por qué sería valiosa para la promoción."}/>
            </label>

            {proposalDraft.category === "prenda" && (
              <div className="pps-image-field pps-span-two">
                <div><strong>Imagen de referencia</strong><small>Opcional · JPG, PNG o WebP · máximo 5 MB</small></div>
                <label className="pps-image-picker">
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => selectProposalImage(event, setProposalDraft)}/>
                  <span><Glyph name="image" size={19}/><strong>{proposalDraft.imageFile ? "Cambiar imagen" : "Añadir imagen"}</strong><small>Selecciona una imagen del diseño</small></span>
                </label>
                {proposalDraft.imagePreview && <img className="pps-image-preview" src={proposalDraft.imagePreview} alt="Vista previa de la propuesta"/>}
              </div>
            )}

            <label>Inicio previsto<input type="datetime-local" value={proposalDraft.starts_at} onChange={(event) => setProposalDraft({ ...proposalDraft, starts_at: event.target.value })}/></label>
            <label>Cierre previsto<input type="datetime-local" value={proposalDraft.ends_at} onChange={(event) => setProposalDraft({ ...proposalDraft, ends_at: event.target.value })}/></label>
          </div>
          <div className="pps-proposal-form-foot">
            <p><Glyph name="info" size={14}/> Cada estudiante puede apoyar una vez cada propuesta individual.</p>
            <button className="pps-secondary-button" type="submit" name="proposalAction" value="draft" disabled={busy}><Glyph name="plus" size={16}/> Guardar borrador</button>{!isOwner && <button className="pps-primary-button" type="submit" name="proposalAction" value="review" disabled={busy}>Enviar a revisión</button>}
          </div>
        </form>
      </section>

      <section className="pps-panel">
        <div className="pps-panel-heading pps-panel-heading-wrap">
          <div><span className="pps-overline">CENTRO DE PROPUESTAS</span><h2>Propuestas individuales <small>{moneylessNumber(data.proposals.length)}</small></h2><p>{isOwner ? "Revisa las propuestas enviadas y conserva el control de apertura y cierre." : "Edita tus propios borradores y envíalos al Owner. Las propuestas públicas requieren su autorización."}</p></div>
          <div className="pps-toolbar-actions">
            <button className="pps-secondary-button" type="button" onClick={exportProposals}><Glyph name="download" size={14}/> Exportar CSV para Excel</button>
            <select value={proposalCategoryFilter} onChange={(event) => setProposalCategoryFilter(event.target.value)} aria-label="Filtrar por categoría">
              <option value="all">Todas las categorías</option><option value="prenda">Prendas</option><option value="nombre">Nombres</option><option value="libre">Ideas libres</option>
            </select>
            <select value={proposalFilter} onChange={(event) => setProposalFilter(event.target.value)} aria-label="Filtrar por estado">
              <option value="all">Todos los estados</option><option value="draft">Borrador</option><option value="pending_review">Pendiente de revisión</option><option value="open">Abierta</option><option value="closed">Cerrada</option><option value="rejected">Rechazada</option>
            </select>
          </div>
        </div>
        <div className="pps-proposal-list">
          {shownProposals.map((proposal) => {
            const proposalVotes = metrics.filter((vote) => vote.proposal_id === proposal.id).reduce((sum, vote) => sum + vote.quantity, 0);
            const categoryLabel = proposal.category === "prenda" ? "Prenda" : proposal.category === "nombre" ? "Nombre" : "Libre";
            return (
              <article className="pps-proposal-row" key={proposal.id}>
                <div className="pps-proposal-row-main">
                  <div className="pps-proposal-row-heading">
                    <span className={proposal.status === "open" ? "pps-status is-active" : proposal.status === "closed" || proposal.status === "rejected" ? "pps-status is-muted" : proposal.status === "pending_review" ? "pps-status is-pending" : "pps-status is-draft"}><i/>{({ draft: "Borrador", pending_review: "Pendiente de revisión", open: "Abierta", closed: "Cerrada", rejected: "Rechazada" })[proposal.status] || "Estado desconocido"}</span>
                    <span className={`pps-category-badge is-${proposal.category || "libre"}`}>{categoryLabel}</span>
                    {proposal.results_published && <span className="pps-published-tag">RESULTADOS PÚBLICOS</span>}
                  </div>
                  {proposal.image_url && <img className="pps-proposal-thumb" src={proposal.image_url} alt={`Imagen de ${proposal.title}`} loading="lazy"/>}
                  <h3>{proposal.title}</h3>
                  {proposal.description && <p>{proposal.description}</p>}
                  <div className="pps-proposal-meta">
                    <span><Glyph name="vote" size={13}/>{moneylessNumber(proposalVotes)} votos en esta propuesta</span>
                    <span><Glyph name="calendar" size={13}/>{proposal.ends_at ? "Cierra " + dateLabel(proposal.ends_at, true) : "Sin fecha de cierre"}</span>
                  </div>
                </div>
                <div className="pps-proposal-actions">
                  {isOwner ? <>
                    <button type="button" className="pps-secondary-button" onClick={() => editProposal(proposal)}><Glyph name="edit" size={14}/> Editar</button>
                    {proposal.status === "pending_review" && <>
                      <button type="button" className="pps-primary-button" onClick={() => reviewProposal(proposal, "open")} disabled={busy}>Aprobar y abrir</button>
                      <button type="button" className="pps-secondary-button" onClick={() => reviewProposal(proposal, "draft")} disabled={busy}>Devolver a borrador</button>
                      <button type="button" className="pps-danger-light" onClick={() => reviewProposal(proposal, "rejected")} disabled={busy}>Rechazar</button>
                    </>}
                    {proposal.status === "draft" && <button type="button" className="pps-primary-button" onClick={() => setProposalStatus(proposal, "open")} disabled={busy}>Abrir votación</button>}
                    {proposal.status === "open" && <button type="button" className="pps-secondary-button" onClick={() => setProposalStatus(proposal, "closed")} disabled={busy}>Cerrar votación</button>}
                    {proposal.status === "closed" && <button type="button" className="pps-secondary-button" onClick={() => setProposalStatus(proposal, "open")} disabled={busy}>Reabrir</button>}
                    {proposal.status === "closed" && <button type="button" className={proposal.results_published ? "pps-secondary-button" : "pps-primary-button"} onClick={() => togglePublished(proposal)} disabled={busy}>{proposal.results_published ? "Ocultar resultados" : "Publicar resultados"}</button>}
                    {proposal.status === "draft" && proposalVotes === 0 && <button type="button" className="pps-danger-light" onClick={() => deleteProposal(proposal)} disabled={busy}><Glyph name="trash" size={14}/> Eliminar</button>}
                  </> : canEditOwnDraft(authRole, proposal, authUser.id) ? <>
                    <button type="button" className="pps-secondary-button" onClick={() => editProposal(proposal)}><Glyph name="edit" size={14}/> Editar borrador</button>
                    <button type="button" className="pps-primary-button" onClick={() => submitProposalForReview(proposal)} disabled={busy}>Enviar a revisión</button>
                  </> : <span className="pps-readonly-note"><Glyph name="lock" size={14}/> Solo lectura</span>}
                </div>
              </article>
            );
          })}
          {!shownProposals.length && <EmptyPanel icon="layers" title="No hay propuestas en esta vista" text="Crea una propuesta en Prendas, Nombres o Ideas libres para preparar una nueva papeleta individual."/>}
        </div>
      </section>
    </>
  );

  const renderResults = () => {
    const topProposals = data.proposals.map((proposal) => ({
      proposal,
      count: approvedVotes.filter((vote) => vote.proposal_id === proposal.id).length,
    }));
    const visibleVotes = data.votes
      .filter((vote) => voteFilter === "all" || vote.status === voteFilter)
      .slice(0, 100);
    const reviewedCount = data.votes.filter((vote) => vote.status === "approved" || vote.status === "rejected").length;
    return (
      <>
        <div className="pps-results-toolbar"><div><span className="pps-overline">CONTROL DEL PROCESO</span><h2>Votaciones y resultados</h2><p>Revisa los comentarios y decide qué votos se incorporan al recuento oficial.</p></div><div><button className="pps-secondary-button" type="button" onClick={exportVotes}><Glyph name="download" size={15}/> Exportar votos</button><button className="pps-secondary-button" type="button" onClick={exportResults}><Glyph name="file" size={15}/> Exportar resultados</button></div></div>
        <div className="pps-stat-grid pps-results-stats">
          <StatCard label="Votos aprobados" value={moneylessNumber(approvedVotes.length)} note="Contabilizados oficialmente" icon="vote"/>
          <StatCard label="Pendientes de revisión" value={moneylessNumber(pendingVotes.length)} note="Esperan una decisión" icon="clock" accent={pendingVotes.length ? "gold" : ""}/>
          <StatCard label="Propuestas cerradas" value={moneylessNumber(closedProposals.length)} note="Procesos finalizados" icon="lock"/>
          <StatCard label="Resultados públicos" value={moneylessNumber(data.proposals.filter((proposal) => proposal.results_published).length)} note="Disponibles para la comunidad" icon="eye"/>
        </div>
        <section className="pps-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">ANÁLISIS OFICIAL</span><h2>Distribución por propuesta</h2><p>Los gráficos y porcentajes utilizan exclusivamente votos aprobados.</p></div></div>
          {topProposals.length ? topProposals.map(({ proposal, count }) => {
            const categoryTotal = topProposals
              .filter((item) => (item.proposal.category || "libre") === (proposal.category || "libre"))
              .reduce((sum, item) => sum + item.count, 0);
            const percentage = categoryTotal ? Math.round((count / categoryTotal) * 100) : 0;
            const categoryLabel = proposal.category === "prenda" ? "PRENDA" : proposal.category === "nombre" ? "NOMBRE" : "LIBRE";
            return (
              <div className="pps-result-card" key={proposal.id}>
                <div className="pps-result-card-head">
                  <div><span className="pps-overline">{categoryLabel} · {proposal.status === "open" ? "EN CURSO" : proposal.status === "closed" ? "CERRADA" : "BORRADOR"}</span><h3>{proposal.title}</h3></div>
                  <strong>{moneylessNumber(count)} <small>votos aprobados</small></strong>
                </div>
                <div className="pps-result-bar">
                  <div><span>Porcentaje de votos aprobados en su categoría</span><b>{percentage}%</b></div>
                  <i><span style={{ width: percentage + "%" }}/></i>
                </div>
                {proposal.status === "closed" && <div className="pps-result-publish-row"><span>{proposal.results_published ? "Los resultados están publicados para todos." : "Los resultados siguen privados."}</span><button type="button" className={proposal.results_published ? "pps-secondary-button" : "pps-primary-button"} onClick={() => togglePublished(proposal)}>{proposal.results_published ? "Retirar publicación" : "Publicar resultados"}</button></div>}
              </div>
            );
          }) : <EmptyPanel icon="chart" title="No hay propuestas todavía" text="Cuando se creen propuestas, podrás supervisar sus resultados aquí."/>}
        </section>

        <section className="pps-panel pps-vote-review-panel">
          <div className="pps-panel-heading pps-panel-heading-wrap">
            <div><span className="pps-overline">REVISIÓN ADMINISTRATIVA</span><h2>Votos recibidos <small>{moneylessNumber(data.votes.length)}</small></h2><p>{moneylessNumber(pendingVotes.length)} pendientes · {moneylessNumber(reviewedCount)} revisados. Los comentarios son privados y solo visibles aquí.</p></div>
            <div className="pps-toolbar-actions">
              <select value={voteFilter} onChange={(event) => setVoteFilter(event.target.value)} aria-label="Filtrar votos por estado">
                <option value="pending">Pendientes</option><option value="approved">Aprobados</option><option value="rejected">Rechazados</option><option value="all">Todos</option>
              </select>
            </div>
          </div>
          <div className="pps-table-wrap">
            <table className="pps-table pps-votes-table">
              <thead><tr><th>Estudiante</th><th>Propuesta</th><th>Comentario</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {visibleVotes.map((vote) => {
                  const participant = data.participants.find((row) => row.user_id === vote.user_id);
                  const proposal = data.proposals.find((row) => row.id === vote.proposal_id);
                  const categoryLabel = proposal?.category === "prenda" ? "Prenda" : proposal?.category === "nombre" ? "Nombre" : "Ideas libres";
                  const stateLabel = vote.status === "approved" ? "Aprobado" : vote.status === "rejected" ? "Rechazado" : "Pendiente";
                  const stateClass = vote.status === "approved" ? "is-active" : vote.status === "rejected" ? "is-muted" : "is-pending";
                  return (
                    <tr key={vote.id}>
                      <td><div className="pps-person-cell"><strong>{participant ? participantFullName(participant) : "Cuenta validada"}</strong><small>{participant?.email || "Registro vinculado"}</small><small>Enviado {dateLabel(vote.created_at, true)}</small></div></td>
                      <td><span className={`pps-category-badge is-${proposal?.category || "libre"}`}>{categoryLabel}</span><strong className="pps-vote-proposal-title">{proposal?.title || "Propuesta eliminada"}</strong></td>
                      <td>{vote.comment ? <p className="pps-vote-comment">{vote.comment}</p> : <span className="pps-vote-no-comment">Sin comentario</span>}</td>
                      <td><span className={`pps-status ${stateClass}`}><i/>{stateLabel}</span>{vote.reviewed_at && <small className="pps-vote-reviewed-at">Revisado {dateLabel(vote.reviewed_at, true)}</small>}</td>
                      <td>
                        <div className="pps-vote-review-actions">
                          {vote.status === "pending" ? <>
                            <button type="button" className="pps-primary-button" disabled={busy} onClick={() => reviewVote(vote, "approved")}><Glyph name="check" size={14}/> Aprobar</button>
                            <button type="button" className="pps-danger-light" disabled={busy} onClick={() => reviewVote(vote, "rejected")}>Rechazar</button>
                          </> : <button className="pps-icon-button" type="button" title="Anular voto" disabled={busy} onClick={() => deleteVote(vote)}><Glyph name="trash" size={15}/></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!visibleVotes.length && <tr><td colSpan="5"><EmptyPanel icon="vote" title={voteFilter === "pending" ? "No hay votos pendientes" : "No hay votos en esta vista"} text={voteFilter === "pending" ? "Los votos de los estudiantes aparecerán aquí cuando sean enviados." : "No hay registros que coincidan con este filtro."}/></td></tr>}
              </tbody>
            </table>
          </div>
          {data.votes.length > 100 && <p className="pps-table-foot">Se muestran los 100 votos más recientes del filtro. La exportación incluye el historial completo.</p>}
        </section>
      </>
    );
  };

  const renderTeam = () => (
    <>
      <section className="pps-panel">
        <div className="pps-panel-heading"><div><span className="pps-overline">ACCESO ADMINISTRATIVO</span><h2>Invitar a un administrador</h2><p>{isOwner ? "Puedes invitar administradores y co-owners." : "Tu cuenta puede invitar administradores. No puede crear otros co-owners."}</p></div><span className="pps-panel-mark"><Glyph name="shield"/></span></div>
        <form className="pps-form-grid pps-invite-form" onSubmit={addInvite}>
          <label className="pps-span-two">Correo de la persona<input required type="email" value={inviteDraft.email} onChange={(event) => setInviteDraft({ ...inviteDraft, email: event.target.value })} placeholder="persona@correo.com"/></label>
          <label>Acceso<select value={inviteDraft.role} onChange={(event) => setInviteDraft({ ...inviteDraft, role: event.target.value })}><option value="admin">Administrador</option>{isOwner && <option value="coowner">Co-owner</option>}</select></label>
          <div className="pps-form-actions"><button className="pps-primary-button" type="submit" disabled={busy}><Glyph name="mail" size={15}/> Crear invitación</button></div>
        </form>
      </section>
      <section className="pps-panel">
        <div className="pps-panel-heading"><div><span className="pps-overline">EQUIPO DE GESTIÓN</span><h2>Invitaciones y accesos <small>{moneylessNumber(data.invites.length)}</small></h2><p>Las invitaciones se activan cuando la persona inicia sesión con el mismo correo.</p></div></div>
        <div className="pps-team-list">
          <article className="pps-team-row">
            <div className="pps-team-avatar"><Glyph name="shield" size={18}/></div>
            <div className="pps-team-info"><strong>{authUser.email}</strong><span>{isOwner ? "Propietario actual" : "Co-owner actual"}</span><small>Sesión administrativa activa</small></div>
            <div className="pps-team-actions"><span className="pps-status is-active"><i/>En línea</span></div>
          </article>
          {data.invites.map((invite) => {
            const member = invite.claimed_by ? roleByUser.get(invite.claimed_by) : null;
            const currentRole = member?.role || invite.role;
            return <article className="pps-team-row" key={invite.id}>
              <div className="pps-team-avatar"><Glyph name="shield" size={18}/></div>
              <div className="pps-team-info"><strong>{invite.email}</strong><span>{ROLE_LABELS[currentRole] || currentRole}</span><small>{invite.claimed_at ? "Acceso activado · " + dateLabel(invite.claimed_at, true) : "Invitación pendiente · " + dateLabel(invite.created_at, true)}</small></div>
              <div className="pps-team-actions">
                <span className={invite.claimed_at ? "pps-status is-active" : "pps-status is-pending"}><i/>{invite.claimed_at ? "Activo" : "Pendiente"}</span>
                {isOwner && invite.claimed_by && <select aria-label={"Cambiar rol de " + invite.email} value={currentRole} onChange={(event) => changeMemberRole(invite, event.target.value)}><option value="admin">Administrador</option><option value="coowner">Co-owner</option><option value="student">Retirar acceso</option></select>}
                {isOwner && !invite.claimed_at && <button className="pps-icon-button" type="button" title="Cancelar invitación" onClick={() => deleteInvite(invite)}><Glyph name="trash" size={15}/></button>}
              </div>
            </article>;
          })}
          {!data.invites.length && <EmptyPanel icon="shield" title="No hay invitaciones" text="El equipo administrativo aparecerá aquí cuando se envíen invitaciones."/>}
        </div>
      </section>
    </>
  );

  const renderAudit = () => (
    <section className="pps-panel">
      <div className="pps-panel-heading pps-audit-heading">
        <div><span className="pps-overline">TRAZABILIDAD</span><h2>Actividad administrativa</h2><p>Historial de acciones realizadas en los registros de la promoción.</p></div>
        <button className="pps-secondary-button" type="button" onClick={() => downloadCsv("pps-auditoria.csv", ["Fecha", "Acción", "Tabla", "ID", "Datos"], data.audit.map((row) => [dateLabel(row.created_at, true), row.action, row.table_name, row.record_id, JSON.stringify(row.record_data)]))}><Glyph name="download" size={15}/> Exportar auditoría</button>
      </div>
      <div className="pps-audit-list">
        {data.audit.map((row) => {
          const actor = data.participants.find((participant) => participant.user_id === row.actor_id);
          const actorRole = roleByUser.get(row.actor_id)?.role;
          const actorName = actor
            ? participantFullName(actor)
            : row.actor_id === authUser.id
              ? authUser.email
              : row.actor_id
                ? (ROLE_LABELS[actorRole] || "Cuenta administrativa")
                : "Sistema";
          const actionLabel = ({ INSERT: "Creó", UPDATE: "Actualizó", DELETE: "Eliminó" })[row.action] || row.action;
          return (
            <article className="pps-audit-event" key={row.id}>
              <span className={"pps-audit-action is-" + row.action.toLowerCase()}>{actionLabel}</span>
              <div><strong>{row.table_name}</strong><small>Por {actorName}</small></div>
              <time>{dateLabel(row.created_at, true)}</time>
              <details>
                <summary>Detalles técnicos</summary>
                <small>Registro: {row.record_id || "—"} · Actor: {row.actor_id || "Sistema"}</small>
                <pre>{JSON.stringify(row.record_data, null, 2)}</pre>
              </details>
            </article>
          );
        })}
        {!data.audit.length && <EmptyPanel icon="history" title="Todavía no hay actividad" text="Las acciones administrativas aparecerán aquí con su fecha y registro afectado."/>}
      </div>
    </section>
  );

  const pageInfo = {
    overview: ["CENTRO DE CONTROL", "Resumen general", "Estado de la promoción y actividad de votación."],
    participants: ["REGISTRO ESCOLAR", "Participantes", "Directorio e importación de estudiantes."],
    proposals: ["CONTENIDO DE VOTACIÓN", "Propuestas", isOwner ? "Revisa, autoriza y controla el ciclo de publicación." : "Gestiona tus borradores y envía propuestas para autorización del Owner."],
    results: ["SUPERVISIÓN ELECTORAL", "Votaciones y resultados", "Control de aperturas, cierres, recuentos y publicación oficial."],
    team: ["CUENTAS Y PERMISOS", "Administradores", "Gestiona invitaciones y accesos autorizados."],
    audit: ["CONTROL INTERNO", "Registro de actividad", "Trazabilidad de los cambios realizados en la plataforma."],
  };
  const info = pageInfo[activeTab] || pageInfo.overview;
  const renderCurrent = () => {
    if (loading) return <div className="pps-loading"><span/><strong>Sincronizando la información…</strong><small>Consultando la base de datos de la promoción.</small></div>;
    if (activeTab === "overview") return renderOverview();
    if (activeTab === "participants") return renderParticipants();
    if (activeTab === "proposals") return renderProposals();
    if (activeTab === "results" && isOwner) return renderResults();
    if (activeTab === "team" && canInvite) return renderTeam();
    if (activeTab === "audit" && isOwner) return renderAudit();
    return renderOverview();
  };

  return (
    <div className="pps-admin-shell">
      <aside className="pps-admin-sidebar">
        <div className="pps-admin-brand"><span className="pps-admin-monogram">P<span>27</span></span><div><strong>P.P.S.</strong><small>PROMOCIÓN 2027</small></div></div>
        <div className="pps-sidebar-caption">PLATAFORMA DE GESTIÓN</div>
        <nav className="pps-admin-nav" aria-label="Navegación administrativa">
          {NAV_ITEMS.filter((item) => item.roles.includes(authRole)).map((item) => (
            <button key={item.id} type="button" className={activeTab === item.id ? "is-active" : ""}
              aria-current={activeTab === item.id ? "page" : undefined}
              title={item.description}
              onClick={() => changeTab(item.id)}>
              <AdminNavArtwork name={item.icon}/>
              <span className="pps-admin-nav-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
            </button>
          ))}
        </nav>
        <div className="pps-sidebar-bottom">
          <div className="pps-account-chip"><span>{(authUser?.email || "P").slice(0,1).toUpperCase()}</span><div><strong>{authUser?.email || "Cuenta autorizada"}</strong><small>{roleLabel}</small></div></div>
          <button type="button" onClick={() => onNavigate("inicio")}><Glyph name="arrow" size={15}/> Volver a la web pública</button>
          <button type="button" onClick={onSignOut}><Glyph name="lock" size={15}/> Cerrar sesión</button>
        </div>
      </aside>

      <div className="pps-admin-main">
        <header className="pps-admin-topbar">
          <div><span>Pedro Pablo Sánchez <i/> Promoción 2027</span><strong>Panel de administración</strong></div>
          <div className="pps-topbar-right"><span className="pps-sync-indicator" title="Momento de la última consulta a Supabase">{lastQueriedAt ? "Consultado " + new Intl.DateTimeFormat("es-PA", { hour: "2-digit", minute: "2-digit" }).format(lastQueriedAt) : "Sin consultar"}</span><button type="button" onClick={() => refreshAll()} disabled={loading}><Glyph name="refresh" size={15}/> Actualizar</button></div>
        </header>

        <div className="pps-admin-content">
          <div className="pps-page-heading"><div><span className="pps-overline">{info[0]}</span><h1>{info[1]}</h1><p>{info[2]}</p></div><div className="pps-heading-date"><Glyph name="calendar" size={15}/>{dateLabel(new Date().toISOString())}</div></div>
          {notice && <div className={"pps-notice is-" + notice.kind} role="status"><span>{notice.kind === "error" ? "Revisa esta acción" : "Operación registrada"}</span><p>{notice.message}</p><button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)}><Glyph name="close" size={15}/></button></div>}
          {renderCurrent()}
        </div>
        <footer className="pps-admin-footer"><span>P.P.S. · PROMOCIÓN 2027</span><span>Los permisos se validan desde Supabase · {roleLabel}</span></footer>
      </div>

      {participantGroupEditor && (
        <div className="pps-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setParticipantGroupEditor(null)}>
          <section className="pps-modal" role="dialog" aria-modal="true" aria-labelledby="pps-participant-group-title">
            <div className="pps-modal-heading">
              <div><span className="pps-overline">CORRECCIÓN DE GRUPO</span><h2 id="pps-participant-group-title">Actualizar grupo</h2><p>{participantFullName(participantGroupEditor)}</p></div>
              <button type="button" aria-label="Cerrar edición de grupo" data-modal-initial-focus onClick={() => setParticipantGroupEditor(null)}><Glyph name="close"/></button>
            </div>
            <form className="pps-form-grid" onSubmit={saveParticipantGroup}>
              <label className="pps-span-two">Grupo del estudiante
                <select required value={participantGroupEditor.group_name || ""} onChange={(event) => setParticipantGroupEditor({ ...participantGroupEditor, group_name: event.target.value })}>
                  <option value="">Selecciona un grupo</option>
                  {STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}
                </select>
              </label>
              <p className="pps-edit-vote-note"><Glyph name="lock" size={14}/> Esta operación solo modifica el grupo. No cambia nombres, apellidos, correo, cuenta ni estado.</p>
              <div className="pps-modal-actions">
                <button type="button" className="pps-secondary-button" onClick={() => setParticipantGroupEditor(null)}>Cancelar</button>
                <button type="submit" className="pps-primary-button" disabled={busy}>Guardar grupo</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {participantEditor && <div className="pps-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setParticipantEditor(null)}><section className="pps-modal" role="dialog" aria-modal="true" aria-labelledby="pps-participant-edit-title"><div className="pps-modal-heading"><div><span className="pps-overline">EDICIÓN DE REGISTRO</span><h2 id="pps-participant-edit-title">Modificar participante</h2></div><button type="button" aria-label="Cerrar edición de participante" data-modal-initial-focus onClick={() => setParticipantEditor(null)}><Glyph name="close"/></button></div><form className="pps-form-grid" onSubmit={saveParticipant}>
        <label>Primer nombre<input required maxLength={70} value={participantEditor.first_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, first_name: event.target.value })}/></label>
        <label>Segundo nombre<input maxLength={70} value={participantEditor.second_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, second_name: event.target.value })}/></label>
        <label>Primer apellido<input required maxLength={70} value={participantEditor.last_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, last_name: event.target.value })}/></label>
        <label>Segundo apellido<input maxLength={70} value={participantEditor.second_last_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, second_last_name: event.target.value })}/></label>
        <label>Correo<input required type="email" value={participantEditor.email} onChange={(event) => setParticipantEditor({ ...participantEditor, email: event.target.value })}/></label>
        <label>Grupo<select required value={participantEditor.group_name} onChange={(event) => setParticipantEditor({ ...participantEditor, group_name: event.target.value })}>{!GROUP_SET.has(participantEditor.group_name) && <option value={participantEditor.group_name}>Valor histórico: {participantEditor.group_name}</option>}{STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}</select></label>
        <label className="pps-toggle-field"><input type="checkbox" checked={participantEditor.is_active} onChange={(event) => setParticipantEditor({ ...participantEditor, is_active: event.target.checked })}/> Participante activo y habilitado</label>
        <div className="pps-modal-actions"><button type="button" className="pps-secondary-button" onClick={() => setParticipantEditor(null)}>Cancelar</button><button type="submit" className="pps-primary-button" disabled={busy}>Guardar cambios</button></div>
      </form></section></div>}

      {proposalEditor && (
        <div className="pps-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setProposalEditor(null)}>
          <section className="pps-modal pps-proposal-modal" role="dialog" aria-modal="true" aria-labelledby="pps-proposal-edit-title">
            <div className="pps-modal-heading"><div><span className="pps-overline">EDICIÓN DE PROPUESTA</span><h2 id="pps-proposal-edit-title">Editar propuesta</h2></div><button type="button" aria-label="Cerrar edición de propuesta" data-modal-initial-focus onClick={() => setProposalEditor(null)}><Glyph name="close"/></button></div>
            <form className="pps-proposal-form" onSubmit={updateProposal}>
              <div className="pps-form-grid">
                <label>Categoría<select value={proposalEditor.category} onChange={(event) => setProposalEditor({ ...proposalEditor, category: event.target.value, imageFile: null, imagePreview: event.target.value === "prenda" ? proposalEditor.image_url || "" : "" })}><option value="prenda">Prenda</option><option value="nombre">Nombre</option><option value="libre">Libre</option></select></label>
                <label className="pps-span-two">Título<input required value={proposalEditor.title} onChange={(event) => setProposalEditor({ ...proposalEditor, title: event.target.value })}/></label>
                <label className="pps-span-two">Descripción<textarea rows={3} value={proposalEditor.description} onChange={(event) => setProposalEditor({ ...proposalEditor, description: event.target.value })}/></label>
                {proposalEditor.category === "prenda" && (
                  <div className="pps-image-field pps-span-two">
                    <div><strong>Imagen de referencia</strong><small>JPG, PNG o WebP · máximo 5 MB</small></div>
                    <label className="pps-image-picker"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => selectProposalImage(event, setProposalEditor)}/><span><Glyph name="image" size={19}/><strong>{proposalEditor.imageFile ? "Cambiar imagen" : "Actualizar imagen"}</strong><small>Selecciona una imagen</small></span></label>
                    {proposalEditor.imagePreview && <img className="pps-image-preview" src={proposalEditor.imagePreview} alt="Vista previa de la imagen"/>}
                  </div>
                )}
                <label>Inicio<input type="datetime-local" value={proposalEditor.starts_at} onChange={(event) => setProposalEditor({ ...proposalEditor, starts_at: event.target.value })}/></label>
                <label>Cierre<input type="datetime-local" value={proposalEditor.ends_at} onChange={(event) => setProposalEditor({ ...proposalEditor, ends_at: event.target.value })}/></label>
              </div>
              <p className="pps-edit-vote-note"><Glyph name="lock" size={14}/> El historial de votos se conserva; solo se actualizan los datos descriptivos de la propuesta.</p>
              <div className="pps-modal-actions"><button type="button" className="pps-secondary-button" onClick={() => setProposalEditor(null)}>Cancelar</button><button type="submit" className="pps-primary-button" disabled={busy}>Guardar propuesta</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
