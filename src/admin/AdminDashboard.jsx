import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { STUDENT_GROUPS, GROUP_SET, normaliseGroup, normaliseAcademicYear, academicYearFromLegacyGroup, compareParticipants, participantFullName } from "../lib/participant-utils.js";
import { can, canEditParticipant } from "../lib/permissions.js";
import OwnerPermissionsPanel from "./OwnerPermissionsPanel.jsx";
import "./OwnerPermissionsPanel.css";
import { CategoryArtwork } from "../pages/public-shared.jsx";
import { buildVoteDashboardSummary, loadVoteDashboardSummary, fetchPagedRows } from "../lib/vote-data.js";
import "./AdminDashboard.css";

const ROLE_LABELS = {
  owner: "Propietario",
  coowner: "Co-owner",
  admin: "Administrador",
  student: "Estudiante",
};
const NAV_ITEMS = [
  { id: "overview", label: "Resumen", description: "Estado general y actividad", icon: "grid", capabilities: ["dashboard:read"] },
  { id: "participants", label: "Participantes", description: "Directorio y operaciones escolares", icon: "users", capabilities: ["participants:read", "participants:create", "participants:import", "participants:update:operational", "participants:update:any", "participants:activate", "participants:delete", "participants:export"] },
  { id: "proposals", label: "Propuestas", description: "Ideas y ciclo de votación", icon: "layers", capabilities: ["proposals:read:own", "proposals:read:any", "proposals:create", "proposals:update:own", "proposals:update:any", "proposals:edit:live", "proposals:activate", "proposals:open", "proposals:close", "proposals:publish", "proposals:delete:any", "proposals:export", "proposals:images:upload", "proposals:images:delete:own", "proposals:images:delete:any"] },
  { id: "results", label: "Votaciones y resultados", description: "Recuento, revisión y exportaciones", icon: "chart", capabilities: ["results:read", "results:manage", "results:export", "voting:read", "voting:review", "voting:delete", "voting:export"] },
  { id: "team", label: "Administradores", description: "Invitaciones y roles del equipo", icon: "shield", capabilities: ["invites:read", "invites:create:admin", "invites:create:coowner", "invites:cancel", "invites:manage", "roles:manage"] },
  { id: "permissions", label: "Permisos del equipo", description: "Control exclusivo del Owner", icon: "shield", capabilities: ["permissions:manage"] },
  { id: "audit", label: "Actividad", description: "Historial y exportación de cambios", icon: "history", capabilities: ["audit:read", "audit:export"] },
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

function proposalHasExpired(proposal, now = Date.now()) {
  if (proposal?.status !== "open" || !proposal.ends_at) return false;
  const endsAt = new Date(proposal.ends_at).getTime();
  return Number.isFinite(endsAt) && endsAt <= now;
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
function ExportButtons({ onExport, disabled, excelLabel, pdfLabel, size = 15 }) {
  return <>
    <button className="pps-secondary-button" type="button" onClick={() => onExport("xlsx")} disabled={disabled}><Glyph name="download" size={size}/> {excelLabel}</button>
    <button className="pps-secondary-button" type="button" onClick={() => onExport("pdf")} disabled={disabled} aria-label={pdfLabel}><Glyph name="file" size={size}/> PDF</button>
  </>;
}
const FORMAT_NAME = { xlsx: "Excel", pdf: "PDF" };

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
  const yearIndex = indexFor(["grado", "grado_anio", "academic_year", "year"]);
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
      academic_year: yearIndex >= 0 ? normaliseAcademicYear(values[yearIndex]) : "12°",
      group_name: normaliseGroup(values[groupIndex]),
    };
  });
  const valid = rows.filter((row) =>
    row.first_name && row.last_name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email) &&
    GROUP_SET.has(row.group_name) && Boolean(row.academic_year)
  );
  if (!valid.length) throw new Error("No hay filas válidas. Revisa los nombres, el correo, el grado y el grupo A–Y incluyendo Ñ.");
  if (valid.length !== rows.length) throw new Error("Hay filas incompletas o con grado/grupo no permitido. Corrige el CSV antes de importar; no se cargó ninguna fila.");
  const seenEmails = new Set();
  for (const row of valid) {
    if (seenEmails.has(row.email)) throw new Error("El CSV contiene correos duplicados; no se importó ninguna fila.");
    seenEmails.add(row.email);
  }
  return valid;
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
          <div className="pps-bar-track"><i style={{ width: "100%", transform: "scaleX(" + Math.max(item.value > 0 ? 3 : 0, (item.value / max) * 100) / 100 + ")" }}/></div>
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
  if (!items.length || !items.some((item) => Number(item.value) > 0)) {
    return (
      <div className="pps-donut-empty is-unavailable" role="status">
        <span>{moneylessNumber(total)}</span>
        <small>{total === 1 ? "participante activo" : "participantes activos"}</small>
        <p>No hay datos de grupo suficientes para mostrar una distribución.</p>
      </div>
    );
  }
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

export default function AdminDashboard({ authUser, authRole, authPermissions = [], onSignOut, onNavigate }) {
  const isOwner = authRole === "owner";
  const isCoowner = authRole === "coowner";
  const hasPermission = (permission) => can(authRole, permission, authPermissions);
  const canInvite = hasPermission("invites:create:admin") || hasPermission("invites:create:coowner");
  const canReadInvites = hasPermission("invites:read") || hasPermission("invites:manage") || hasPermission("invites:cancel") || hasPermission("roles:manage");
  const canReadResults = hasPermission("results:read") || hasPermission("results:manage");
  const canAccessResults = canReadResults || hasPermission("results:export");
  const canReadAudit = hasPermission("audit:read") || hasPermission("audit:export");
  const canViewVotes = hasPermission("voting:read") || hasPermission("voting:review") || hasPermission("voting:delete");
  const canReadDirectory = hasPermission("participants:read") || hasPermission("participants:update:operational") || hasPermission("participants:update:any") || hasPermission("participants:activate") || hasPermission("participants:delete");
  const roleLabel = ROLE_LABELS[authRole] || "Equipo";
  const visibleNavItems = NAV_ITEMS.filter((item) => item.capabilities.some((capability) => hasPermission(capability)));
  const [activeTab, setActiveTab] = useState(() => visibleNavItems[0]?.id || "restricted");
  useEffect(() => {
    if (!visibleNavItems.some((item) => item.id === activeTab)) {
      setActiveTab(visibleNavItems[0]?.id || "restricted");
    }
  }, [activeTab, authRole, authPermissions]);
  const [data, setData] = useState({
    participants: [], relatedParticipants: [], proposals: [], options: [], votes: [],
    publishedTallies: [], invites: [], roles: [], audit: [],
  });
  const [loading, setLoading] = useState(true);
  const [voteSummary, setVoteSummary] = useState(() => buildVoteDashboardSummary({}));
  const [reviewPageCount, setReviewPageCount] = useState(0);
  const [reviewLoading, setReviewLoading] = useState(true);
  const [reviewPage, setReviewPage] = useState(0);
  const [reviewRefreshKey, setReviewRefreshKey] = useState(0);
  const reviewRequestId = useRef(0);
  const [lastQueriedAt, setLastQueriedAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [participantAcademicYearFilter, setParticipantAcademicYearFilter] = useState("all");
  const [participantSort, setParticipantSort] = useState("group");
  const [participantSortAscending, setParticipantSortAscending] = useState(true);
  const [participantPage, setParticipantPage] = useState(1);
  const [participantPageSize, setParticipantPageSize] = useState(50);
  const [participantTotalCount, setParticipantTotalCount] = useState(0);
  const [participantActiveCount, setParticipantActiveCount] = useState(0);
  const [participantInactiveCount, setParticipantInactiveCount] = useState(0);
  const [participantActiveUserIds, setParticipantActiveUserIds] = useState([]);
  const [participantGroupCounts, setParticipantGroupCounts] = useState([]);
  const [availableAcademicYears, setAvailableAcademicYears] = useState(["12°"]);
  const [participantLoading, setParticipantLoading] = useState(true);
  const [participantError, setParticipantError] = useState("");
  const participantRequestId = useRef(0);
  const refreshRequestId = useRef(0);
  const [participantFilter, setParticipantFilter] = useState("all");
  const [participantGroupFilter, setParticipantGroupFilter] = useState("all");
  const [proposalFilter, setProposalFilter] = useState("all");
  const [proposalCategoryFilter, setProposalCategoryFilter] = useState("all");
  const [selectedChartProposal, setSelectedChartProposal] = useState("");
  const [participantDraft, setParticipantDraft] = useState({ first_name: "", second_name: "", last_name: "", second_last_name: "", email: "", academic_year: "12°", group_name: "" });
  const [voteFilter, setVoteFilter] = useState("pending");
  const [participantEditor, setParticipantEditor] = useState(null);
  const [pendingImportRows, setPendingImportRows] = useState(null);
  const [proposalDraft, setProposalDraft] = useState({ category: "prenda", title: "", description: "", starts_at: "", ends_at: "", imageFile: null, imagePreview: "" });
  const [proposalEditor, setProposalEditor] = useState(null);
  const [proposalPreviewOpen, setProposalPreviewOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [inviteDraft, setInviteDraft] = useState(() => ({ email: "", role: hasPermission("invites:create:admin") ? "admin" : "coowner" }));
  const modalRestoreFocus = useRef(null);
  const modalOpen = Boolean(participantEditor || proposalEditor || pendingImportRows);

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
        setProposalEditor(null);
        setPendingImportRows(null);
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

  const tutorialKey = `pps-coowner-tutorial-v1:${authUser?.id || "unknown"}`;
  const tutorialSteps = [
    { title: "Bienvenido a P.P.S.", text: "Co-owner es un rol delegado. Puedes apoyar la gestión de participantes y propuestas; las decisiones finales siguen perteneciendo a Owner.", tab: "overview" },
    { title: "Gestiona participantes", text: "Busca por nombre o correo, filtra por grupo y corrige nombres, apellidos, grado y grupo. La lista mantiene el orden Grupo → Nombre.", tab: "participants" },
    { title: "Prepara propuestas", text: "Crea una propuesta, completa su información y añade una imagen si corresponde. Guardar crea un borrador privado, no lo publica.", tab: "proposals" },
    { title: "Habilita tus propuestas", text: "Usa Vista previa para comprobar la ficha. Guarda el borrador y, cuando esté completo, habilítalo. No necesita aprobación del Owner.", tab: "proposals" },
    { title: "Prepara la votación", text: "La propuesta habilitada queda lista para que una cuenta con permiso de apertura inicie la votación. Solo será visible para estudiantes cuando la votación se abra.", tab: "proposals" },
    { title: "Permisos delegados", text: "Las acciones de apertura, cierre, revisión de votos, exportación y gestión del equipo dependen de los permisos que Owner haya activado para tu cuenta.", tab: "proposals" },
  ];
  const closeTutorial = (completed = false) => {
    try { window.localStorage.setItem(tutorialKey, completed ? "completed" : "dismissed"); } catch { /* storage may be disabled */ }
    setTutorialOpen(false);
  };
  const reopenTutorial = () => { setTutorialStep(0); setTutorialOpen(true); };

  useEffect(() => {
    if (authRole !== "coowner" || !authUser?.id) {
      setTutorialOpen(false);
      return;
    }
    let state = "";
    try { state = window.localStorage.getItem(tutorialKey) || ""; } catch { state = ""; }
    if (!state) {
      setTutorialStep(0);
      setTutorialOpen(true);
    }
  }, [authRole, authUser?.id]);

  const notify = (kind, message) => setNotice({ kind, message });

  const loadParticipantsPage = async ({ silent = false } = {}) => {
    const requestId = ++participantRequestId.current;
    if (!canReadDirectory) {
      setData((previous) => ({ ...previous, participants: [] }));
      setParticipantTotalCount(0); setParticipantActiveCount(0); setParticipantInactiveCount(0);
      setParticipantActiveUserIds([]); setParticipantGroupCounts([]);
      setParticipantLoading(false); setParticipantError("");
      return;
    }
    if (!silent) setParticipantLoading(true);
    setParticipantError("");
    try {
      const { data: result, error } = await supabase.rpc("admin_list_participants", {
        p_search: search || null,
        p_academic_year: participantAcademicYearFilter === "all" ? null : participantAcademicYearFilter,
        p_group_name: participantGroupFilter === "all" ? null : participantGroupFilter,
        p_status: participantFilter,
        p_sort_by: participantSort,
        p_sort_ascending: participantSortAscending,
        p_page: participantPage,
        p_page_size: participantPageSize,
      });
      if (error) throw error;
      if (requestId !== participantRequestId.current) return;
      const total = Number(result?.total_count || 0);
      const lastPage = Math.max(1, Math.ceil(total / participantPageSize));
      if (participantPage > lastPage) { setParticipantPage(lastPage); return; }
      setData((previous) => ({ ...previous, participants: Array.isArray(result?.items) ? result.items : [] }));
      setParticipantTotalCount(total);
      setParticipantActiveCount(Number(result?.active_count || 0));
      setParticipantInactiveCount(Number(result?.inactive_count || 0));
      setParticipantActiveUserIds(Array.isArray(result?.active_user_ids) ? result.active_user_ids : []);
      setParticipantGroupCounts(Array.isArray(result?.group_counts) ? result.group_counts : []);
      setAvailableAcademicYears(Array.isArray(result?.available_academic_years) && result.available_academic_years.length ? result.available_academic_years : ["12°"]);
    } catch (error) {
      if (requestId !== participantRequestId.current) return;
      setParticipantError(error?.message || "No se pudo cargar el directorio de participantes.");
      notify("error", error?.message || "No se pudo cargar el directorio de participantes.");
    } finally {
      if (requestId === participantRequestId.current) setParticipantLoading(false);
    }
  };

  useEffect(() => {
    const handle = window.setTimeout(() => { setSearch(searchInput.trim()); setParticipantPage(1); }, 250);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    void loadParticipantsPage();
  }, [authRole, authPermissions, search, participantAcademicYearFilter, participantGroupFilter, participantFilter, participantSort, participantSortAscending, participantPage, participantPageSize]);
  const refreshAll = async (silent = false) => {
    const requestId = ++refreshRequestId.current;
    if (!silent) setLoading(true);
    try {
      const loadProposals = async () => {
        const modern = await supabase.from("voting_proposals")
          .select("id, title, description, category, image_url, status, starts_at, ends_at, results_published, created_by, created_at, updated_at, submitted_at, reviewed_at, review_note")
          .order("created_at", { ascending: false });
        if (modern.error && ["42703", "PGRST204"].includes(modern.error.code) &&
            /submitted_at|reviewed_at|review_note/.test(String(modern.error.message || ""))) {
          const legacy = await supabase.from("voting_proposals")
            .select("id, title, description, category, image_url, status, starts_at, ends_at, results_published, created_by, created_at, updated_at")
            .order("created_at", { ascending: false });
          return { ...legacy, data: (legacy.data || []).map((row) => ({
            ...row, submitted_at: null, reviewed_at: null, review_note: null,
          })) };
        }
        return modern;
      };
      const baseQueries = await Promise.all([
        loadProposals(),
        supabase.from("voting_options").select("id, proposal_id, label, description, sort_order").order("sort_order", { ascending: true }),
      ]);

      if (requestId !== refreshRequestId.current) return;
      const [proposalsResult, optionsResult] = baseQueries;
      const errors = [proposalsResult.error, optionsResult.error].filter(Boolean);

      let voteRows = [];
      let tallyRows = [];
      let inviteRows = [];
      let roleRows = [];
      let auditRows = [];

      let voteSummaryNext = buildVoteDashboardSummary({});
      if (canAccessResults || canReadInvites || canReadAudit || hasPermission("roles:manage")) {
        const [summaryResult, invitesResult, rolesResult, auditResult] = await Promise.all([
          canAccessResults ? loadVoteDashboardSummary(supabase).then((value) => ({ data: value, error: null })).catch((error) => ({ data: null, error })) : Promise.resolve({ data: null, error: null }),
          canReadInvites ? supabase.from("admin_invites").select("id, email, role, created_by, created_at, claimed_by, claimed_at").order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
          hasPermission("roles:manage") ? supabase.rpc("owner_list_staff_roles") : Promise.resolve({ data: [], error: null }),
          canReadAudit ? supabase.from("admin_audit_log").select("id, actor_id, action, table_name, record_id, record_data, created_at").order("created_at", { ascending: false }).limit(80) : Promise.resolve({ data: [], error: null }),
        ]);
        if (summaryResult.error) errors.push(summaryResult.error);
        else if (summaryResult.data) {
          voteSummaryNext = summaryResult.data;
          tallyRows = voteSummaryNext.approvedByProposal.map((row) => ({ proposal_id: row.proposal_id, vote_count: row.vote_count }));
        }
        inviteRows = invitesResult.data || []; roleRows = rolesResult.data || []; auditRows = auditResult.data || [];
        errors.push(invitesResult.error, rolesResult.error, auditResult.error);
      }
      if (!canAccessResults) {
        const publicIds = (proposalsResult.data || []).filter((proposal) => proposal.results_published).map((proposal) => proposal.id);
        if (publicIds.length) {
          const talliesResult = await supabase.from("vote_tallies").select("proposal_id, option_id, vote_count, updated_at").in("proposal_id", publicIds);
          tallyRows = talliesResult.data || []; errors.push(talliesResult.error);
        }
      }

      let relatedParticipantRows = [];
      if (canViewVotes || canReadAudit) {
        const relatedUserIds = [...new Set([...voteRows.map((row) => row.user_id), ...auditRows.map((row) => row.actor_id)].filter(Boolean))];
        const participantBatches = [];
        for (let offset = 0; offset < relatedUserIds.length; offset += 100) {
          participantBatches.push(relatedUserIds.slice(offset, offset + 100));
        }
        const participantResults = await Promise.all(participantBatches.map((batch) =>
          supabase.from("participants")
            .select("id, email, first_name, second_name, last_name, second_last_name, academic_year, group_name, user_id, is_active, created_at")
            .in("user_id", batch)
        ));
        for (const result of participantResults) {
          if (result.error) errors.push(result.error);
          else relatedParticipantRows.push(...(result.data || []));
        }
      }

      if (requestId !== refreshRequestId.current) return;
      setVoteSummary(voteSummaryNext);
      if (silent) setReviewRefreshKey((key) => key + 1);
      setData((previous) => {
        const participantMap = new Map();
        if (canViewVotes || canReadAudit) {
          for (const participant of previous.relatedParticipants) {
            if (participant.user_id) participantMap.set(participant.user_id, participant);
          }
          for (const participant of relatedParticipantRows) {
            if (participant.user_id) participantMap.set(participant.user_id, participant);
          }
        }
        return {
          ...previous,
          relatedParticipants: [...participantMap.values()],
          proposals: proposalsResult.data || [],
          options: optionsResult.data || [],
          votes: canViewVotes ? previous.votes : [],
          publishedTallies: tallyRows,
          invites: inviteRows,
          roles: roleRows,
          audit: auditRows,
        };
      });
      const firstError = errors.find(Boolean);
      setLastQueriedAt(new Date());
      if (firstError) notify("error", "Algunos datos no pudieron cargarse: " + firstError.message);
    } catch (error) {
      if (requestId === refreshRequestId.current) {
        notify("error", "No se pudo actualizar el panel administrativo: " + (error?.message || "Error desconocido."));
      }
    } finally {
      if (requestId === refreshRequestId.current) setLoading(false);
    }
  };

  const loadVoteReviewPage = async () => {
    const requestId = ++reviewRequestId.current;
    setReviewLoading(true);
    setReviewPageCount(0);
    setData((previous) => ({ ...previous, votes: [] }));
    if (!canViewVotes) {
      setReviewLoading(false);
      setData((previous) => ({ ...previous, votes: [] }));
      return;
    }

    try {
      let query = supabase.from("votes")
        .select("id, proposal_id, option_id, user_id, status, comment, reviewed_at, reviewed_by, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .order("id", { ascending: true });
      if (voteFilter !== "all") query = query.eq("status", voteFilter);
      const result = await query.range(reviewPage * 100, reviewPage * 100 + 99);
      if (requestId !== reviewRequestId.current) return;
      if (result.error) throw result.error;

      const voteRows = result.data || [];
      const userIds = [...new Set(voteRows.map((vote) => vote.user_id).filter(Boolean))];
      let participantRows = [];
      if (userIds.length) {
        const participantsResult = await supabase.from("participants")
          .select("id, email, first_name, second_name, last_name, second_last_name, academic_year, group_name, user_id, is_active, created_at")
          .in("user_id", userIds);
        if (requestId !== reviewRequestId.current) return;
        if (participantsResult.error) {
          notify("error", "No se pudieron cargar los nombres asociados a los votos: " + participantsResult.error.message);
        } else {
          participantRows = participantsResult.data || [];
        }
      }

      setData((previous) => {
        const participantsByUser = new Map(
          previous.relatedParticipants.filter((participant) => participant.user_id)
            .map((participant) => [participant.user_id, participant]),
        );
        for (const participant of participantRows) participantsByUser.set(participant.user_id, participant);
        return {
          ...previous,
          votes: voteRows,
          relatedParticipants: [...participantsByUser.values()],
        };
      });
      const total = Number(result.count || 0);
      setReviewPageCount(total);
      if (reviewPage > 0 && reviewPage * 100 >= total) {
        setReviewPage(Math.max(0, Math.ceil(total / 100) - 1));
      }
      setReviewLoading(false);
    } catch (error) {
      if (requestId !== reviewRequestId.current) return;
      notify("error", "No se pudo cargar la página de revisión de votos: " + (error?.message || "Error desconocido."));
      setReviewLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, [authRole, authPermissions]);

  useEffect(() => {
    void loadVoteReviewPage();
  }, [authRole, authPermissions, voteFilter, reviewPage, reviewRefreshKey]);

  const openProposals = useMemo(() => data.proposals.filter((row) => row.status === "open" && !proposalHasExpired(row)), [data.proposals]);
  const expiredOpenProposals = useMemo(() => data.proposals.filter((row) => proposalHasExpired(row)), [data.proposals]);
  const closedProposals = useMemo(() => data.proposals.filter((row) => row.status === "closed"), [data.proposals]);
  const proposalById = useMemo(() => new Map(data.proposals.map((proposal) => [proposal.id, proposal])), [data.proposals]);
  const participantByUserId = useMemo(() => new Map(data.relatedParticipants.filter((row) => row.user_id).map((row) => [row.user_id, row])), [data.relatedParticipants]);
  const approvedCountByProposal = useMemo(() => {
    const counts = new Map();
    for (const row of data.publishedTallies) {
      counts.set(row.proposal_id, (counts.get(row.proposal_id) || 0) + Number(row.vote_count || 0));
    }
    return counts;
  }, [data.publishedTallies]);
  const metrics = useMemo(() => data.publishedTallies.map((row) => ({
    ...row,
    quantity: Number(row.vote_count || 0),
  })), [data.publishedTallies]);
  const totalVotes = metrics.reduce((sum, row) => sum + row.quantity, 0);
  const metricCountByProposal = useMemo(() => {
    const counts = new Map();
    for (const row of metrics) counts.set(row.proposal_id, (counts.get(row.proposal_id) || 0) + row.quantity);
    return counts;
  }, [metrics]);
  const proposalVoteStats = useMemo(() => data.proposals
    .filter((proposal) => canReadResults || proposal.results_published)
    .map((proposal) => ({
      id: proposal.id,
      label: proposal.title,
      value: metricCountByProposal.get(proposal.id) || 0,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6), [data.proposals, metricCountByProposal, authRole, authPermissions]);
  const groupStats = participantGroupCounts;
  const activeParticipantUserIdSet = useMemo(() => new Set(participantActiveUserIds), [participantActiveUserIds]);
  const approvedUserIdSet = useMemo(() => new Set(voteSummary.approvedUserIds), [voteSummary.approvedUserIds]);
  const votedUsers = useMemo(
    () => [...approvedUserIdSet].filter((userId) => activeParticipantUserIdSet.has(userId)).length,
    [approvedUserIdSet, activeParticipantUserIdSet]
  );
  const participationRate = participantActiveCount ? Math.round((votedUsers / participantActiveCount) * 100) : 0;
  const weeklyVoteStats = useMemo(() => {
    const byDay = new Map(voteSummary.weeklyVotes.map((row) => [row.day, row.count]));
    const dateKey = (date) => {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit",
      }).formatToParts(date);
      const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
      return values.year + "-" + values.month + "-" + values.day;
    };
    const todayKey = dateKey(new Date());
    const anchor = new Date(todayKey + "T12:00:00Z");
    const dates = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(anchor);
      date.setUTCDate(date.getUTCDate() - offset);
      const id = date.toISOString().slice(0, 10);
      dates.push({
        id,
        label: new Intl.DateTimeFormat("es-PA", { timeZone: "America/Panama", weekday: "short", day: "numeric" }).format(date),
        value: byDay.get(id) || 0,
      });
    }
    return dates;
  }, [voteSummary.weeklyVotes]);
  const selectedProposal = data.proposals.find((proposal) => proposal.id === selectedChartProposal) || data.proposals.find((proposal) => proposal.status === "open") || data.proposals[0];
  const selectedProposalChart = selectedProposal ? [{
    id: selectedProposal.id,
    label: selectedProposal.title,
    value: metrics.filter((row) => row.proposal_id === selectedProposal.id).reduce((sum, row) => sum + row.quantity, 0),
  }] : [];
  const searchedParticipants = data.participants;
  const shownProposals = data.proposals.filter((row) =>
    (proposalFilter === "all" || row.status === proposalFilter) &&
    (proposalCategoryFilter === "all" || (row.category || "libre") === proposalCategoryFilter)
  );
  const roleByUser = useMemo(() => new Map(data.roles.map((row) => [row.user_id, row])), [data.roles]);
  const managedTeamRows = useMemo(() => {
    const inviteUserIds = new Set(data.invites.map((row) => row.claimed_by).filter(Boolean));
    const rosterOnly = data.roles
      .filter((row) => !inviteUserIds.has(row.user_id))
      .map((row) => ({
        id: "staff-" + row.user_id,
        email: row.email,
        role: row.role,
        claimed_by: row.user_id,
        claimed_at: row.claimed_at || row.created_at,
        created_at: row.created_at,
        roster_only: true,
      }));
    return [...data.invites, ...rosterOnly];
  }, [data.invites, data.roles]);
  const invitedAdminCount = new Set([
    ...data.invites.filter((row) => row.role === "admin" && (!row.claimed_by || roleByUser.get(row.claimed_by)?.role === "admin"))
      .map((row) => row.claimed_by || row.email.toLowerCase()),
    ...data.roles.filter((row) => row.role === "admin").map((row) => row.user_id),
  ]).size;

  const runExport = async (kind, format, input) => (await import("../lib/excel/index.js")).exportReport(kind, format, input);

  const exportParticipants = async (format = "xlsx") => {
    if (!hasPermission("participants:export") || busy) return;
    setBusy(true);
    try {
      const rows = []; let total = 0, page = 1;
      do {
        const { data: result, error } = await supabase.rpc("admin_list_participants", {
          p_search: null, p_academic_year: null, p_group_name: null, p_status: "all",
          p_sort_by: "group", p_sort_ascending: true, p_page: page, p_page_size: 100,
        });
        if (error) throw error;
        const batch = Array.isArray(result?.items) ? result.items : [];
        total = Number(result?.total_count || 0);
        if (!batch.length && rows.length < total) throw new Error("La exportación se detuvo antes de recibir todos los registros.");
        rows.push(...batch);
        if (rows.length > total) throw new Error("El total del directorio cambió durante la exportación.");
        if (rows.length < total) page += 1;
      } while (rows.length < total);
      if (rows.length !== total) throw new Error("La exportación no coincide con el total del directorio.");
      await runExport("participants", format, {
        groupOrder: STUDENT_GROUPS,
        participants: rows.map((r) => ({
          firstName: r.first_name, secondName: r.second_name || "", lastName: r.last_name, secondLastName: r.second_last_name || "",
          email: r.email, academicYear: r.academic_year || academicYearFromLegacyGroup(r.group_name),
          group: normaliseGroup(r.group_name) || r.group_name, active: Boolean(r.is_active), linked: Boolean(r.user_id), createdAt: r.created_at,
        })),
      });
      notify("success", "Exportación en " + FORMAT_NAME[format] + " completada: " + moneylessNumber(rows.length) + " participantes.");
    } catch (error) { notify("error", error?.message || "No se pudo exportar el directorio completo."); }
    finally { setBusy(false); }
  };

  const exportProposals = async (format = "xlsx") => {
    if (!hasPermission("proposals:export") || busy) return;
    setBusy(true);
    try {
      await runExport("proposals", format, { proposals: data.proposals.map((p) => ({
        category: p.category || "libre", title: p.title, description: p.description, imageUrl: p.image_url || "",
        status: p.status, expired: proposalHasExpired(p),
        votes: (canReadResults || p.results_published) ? (metricCountByProposal.get(p.id) || 0) : null,
        startsAt: p.starts_at, endsAt: p.ends_at, resultsPublished: Boolean(p.results_published),
      })) });
      notify("success", "Exportación en " + FORMAT_NAME[format] + " completada: " + moneylessNumber(data.proposals.length) + " propuestas.");
    } catch (error) { notify("error", error?.message || "No se pudo exportar el catálogo de propuestas."); }
    finally { setBusy(false); }
  };

  const exportVotes = async (format = "xlsx") => {
    if (!hasPermission("voting:export") || busy) return;
    setBusy(true);
    try {
      const firstCount = await supabase.from("votes").select("id", { count: "exact", head: true });
      if (firstCount.error) throw firstCount.error;
      const total = Number(firstCount.count);
      if (!Number.isSafeInteger(total) || total < 0) throw new Error("No se pudo verificar el total de votos.");
      const votes = await fetchPagedRows((offset, limit) => supabase.from("votes")
        .select("id,proposal_id,user_id,status,comment,reviewed_at,created_at")
        .order("created_at", { ascending: false }).order("id", { ascending: true }).range(offset, offset + limit - 1), total, 500, 3);
      const lastCount = await supabase.from("votes").select("id", { count: "exact", head: true });
      if (lastCount.error) throw lastCount.error;
      if (Number(lastCount.count) !== total) throw new Error("El historial de votos cambió durante la exportación.");
      const ids = [...new Set(votes.map((v) => v.user_id).filter(Boolean))], batches = [];
      for (let i=0; i<ids.length; i+=100) batches.push(ids.slice(i,i+100));
      const lookup = await Promise.all(batches.map((batch) => supabase.from("participants")
        .select("email,first_name,second_name,last_name,second_last_name,group_name,user_id").in("user_id", batch)));
      const people = new Map();
      for (const result of lookup) { if (result.error) throw result.error; for (const p of result.data || []) people.set(p.user_id,p); }
      const proposals = new Map(data.proposals.map((p) => [p.id,p]));
      await runExport("votes", format, {
        groupOrder: STUDENT_GROUPS, activeParticipants: participantActiveCount,
        votes: votes.map((v) => {
          const person=people.get(v.user_id)||{}, proposal=proposals.get(v.proposal_id)||{};
          return {
            proposalId:v.proposal_id, category:proposal.category||"libre", title:proposal.title||"",
            firstName:person.first_name||"", secondName:person.second_name||"", lastName:person.last_name||"", secondLastName:person.second_last_name||"",
            email:person.email||"", group:normaliseGroup(person.group_name)||person.group_name||"",
            status:v.status||"pending", comment:v.comment||"", createdAt:v.created_at, reviewedAt:v.reviewed_at, userId:v.user_id,
          };
        }),
      });
      notify("success", "Exportación en " + FORMAT_NAME[format] + " completa: " + moneylessNumber(votes.length) + " votos.");
    } catch (error) { notify("error", error?.message || "No se pudo exportar el historial completo de votos."); }
    finally { setBusy(false); }
  };

  const exportResults = async (format = "xlsx") => {
    if (!hasPermission("results:export") || busy) return;
    setBusy(true);
    try {
      await runExport("results", format, { results: data.proposals.map((p) => ({
        category:p.category||"libre", title:p.title, description:p.description,
        votes:metricCountByProposal.get(p.id)||0, status:p.status, expired:proposalHasExpired(p), published:Boolean(p.results_published),
      })) });
      notify("success", "Exportación en " + FORMAT_NAME[format] + " completada: " + moneylessNumber(data.proposals.length) + " propuestas.");
    } catch (error) { notify("error", error?.message || "No se pudieron exportar los resultados."); }
    finally { setBusy(false); }
  };

  const exportAudit = async (format = "xlsx") => {
    if (!hasPermission("audit:export") || busy) return;
    setBusy(true);
    try {
      const firstCount=await supabase.from("admin_audit_log").select("id",{count:"exact",head:true});
      if(firstCount.error) throw firstCount.error;
      const total=Number(firstCount.count);
      if(!Number.isSafeInteger(total)||total<0) throw new Error("No se pudo verificar el total de eventos.");
      const rows=await fetchPagedRows((offset,limit)=>supabase.from("admin_audit_log")
        .select("id,actor_id,action,table_name,record_id,record_data,created_at")
        .order("created_at",{ascending:false}).order("id",{ascending:true}).range(offset,offset+limit-1),total,500,3);
      const lastCount=await supabase.from("admin_audit_log").select("id",{count:"exact",head:true});
      if(lastCount.error) throw lastCount.error;
      if(Number(lastCount.count)!==total) throw new Error("La auditoría cambió durante la exportación.");
      const actor=(row)=>{
        if(!row.actor_id) return "Sistema";
        const p=participantByUserId.get(row.actor_id);
        if(p) return participantFullName(p);
        if(row.actor_id===authUser.id) return authUser.email;
        return ROLE_LABELS[roleByUser.get(row.actor_id)?.role]||"Cuenta administrativa";
      };
      await runExport("audit",format,{audit:rows.map((r)=>({
        createdAt:r.created_at,action:r.action,table:r.table_name,recordId:r.record_id,actor:actor(r),data:r.record_data,
      }))});
      notify("success","Exportación en "+FORMAT_NAME[format]+" completa: "+moneylessNumber(rows.length)+" eventos.");
    } catch(error) { notify("error",error?.message||"No se pudo exportar el registro de auditoría."); }
    finally { setBusy(false); }
  };

  const addParticipant = async (event) => {
    event.preventDefault();
    if (!hasPermission("participants:create")) return;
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
      academic_year: normaliseAcademicYear(participantDraft.academic_year) || "12°",
      group_name: participantDraft.group_name,
      is_active: true,
      user_id: null,
      created_by: authUser.id,
    });
    setBusy(false);
    if (error) notify("error", error.message);
    else {
      setParticipantDraft({ first_name: "", second_name: "", last_name: "", second_last_name: "", email: "", academic_year: "12°", group_name: "" });
      notify("success", "Participante añadido correctamente.");
      refreshAll(true); void loadParticipantsPage({ silent: true });
    }
  };

  const importParticipants = async (event) => {
    if (!hasPermission("participants:import")) return;
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      notify("error", "Para importar desde Excel, guarda primero el archivo como CSV UTF-8.");
      return;
    }
    try {
      const source = await file.text();
      const parsed = parseParticipantCsv(source);
      const existingEmails = new Set();
      const requestedEmails = parsed.map((row) => row.email);
      for (let offset = 0; offset < requestedEmails.length; offset += 100) {
        const { data: matches, error: lookupError } = await supabase.rpc("find_existing_participant_emails", {
          p_emails: requestedEmails.slice(offset, offset + 100),
        });
        if (lookupError) throw lookupError;
        for (const email of matches || []) existingEmails.add(String(email || "").trim().toLowerCase());
      }
      const existing = parsed.find((row) => existingEmails.has(row.email));
      if (existing) throw new Error("El correo " + existing.email + " ya existe en el directorio. Corrige el CSV; no se sobrescribió ningún registro.");
      setPendingImportRows(parsed);
      notify("success", "Vista previa preparada. Revisa los datos antes de confirmar la importación.");
    } catch (error) {
      notify("error", error.message || "No se pudo preparar la importación.");
    }
  };

  const confirmImportParticipants = async () => {
    if (!hasPermission("participants:import") || !pendingImportRows?.length || busy) return;
    const rows = pendingImportRows.map((row) => ({
      ...row, is_active: true, user_id: null, created_by: authUser.id,
    }));
    setBusy(true);
    try {
      const { error } = await supabase.from("participants").insert(rows);
      if (error) throw error;
      setPendingImportRows(null);
      notify("success", "Se importaron " + moneylessNumber(rows.length) + " participantes.");
      refreshAll(true); void loadParticipantsPage({ silent: true });
    } catch (error) {
      notify("error", error.message || "No se pudo completar la importación.");
    } finally {
      setBusy(false);
    }
  };

  const openParticipantEditor = (row) => setParticipantEditor({
    ...row,
    group_name: normaliseGroup(row.group_name) || "",
    academic_year: row.academic_year || academicYearFromLegacyGroup(row.group_name) || "12°",
  });

  const saveParticipant = async (event) => {
    event.preventDefault();
    if ((!canEditParticipant(authRole, "group_name", authPermissions) && !hasPermission("participants:activate")) || !participantEditor) return;
    const group = normaliseGroup(participantEditor.group_name);
    const academicYear = normaliseAcademicYear(participantEditor.academic_year);
    if (!participantEditor.first_name.trim() || !participantEditor.last_name.trim() || !group || !academicYear) {
      notify("error", "Completa nombres, apellidos, grado y un grupo institucional válido.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("update_participant_profile", {
      p_participant_id: participantEditor.id,
      p_first_name: participantEditor.first_name.trim(),
      p_second_name: (participantEditor.second_name || "").trim(),
      p_last_name: participantEditor.last_name.trim(),
      p_second_last_name: (participantEditor.second_last_name || "").trim(),
      p_academic_year: academicYear,
      p_group_name: group,
      p_is_active: hasPermission("participants:activate") ? Boolean(participantEditor.is_active) : null,
    });
    setBusy(false);
    if (error) notify("error", error.message);
    else {
      notify("success", "Perfil del participante actualizado y registrado.");
      setParticipantEditor(null);
      refreshAll(true); void loadParticipantsPage({ silent: true });
    }
  };
  const deleteParticipant = async (row) => {
    if (!hasPermission("participants:delete") || !window.confirm("¿Eliminar a " + participantFullName(row) + "? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    const { error } = await supabase.from("participants").delete().eq("id", row.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Participante eliminado."); refreshAll(true); void loadParticipantsPage({ silent: true }); }
  };

  const selectProposalImage = (event, setter) => {
    if (!hasPermission("proposals:images:upload")) return;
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

  const proposalImageStoragePath = (imageUrl) => {
    if (!imageUrl) return "";
    try {
      const url = new URL(imageUrl);
      const marker = "/storage/v1/object/public/proposal-images/";
      const markerIndex = url.pathname.indexOf(marker);
      if (markerIndex < 0) return "";
      return decodeURIComponent(url.pathname.slice(markerIndex + marker.length));
    } catch {
      return "";
    }
  };

  const uploadProposalImage = async (file, ownerId = authUser.id) => {
    if (!file) return null;
    const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" })[file.type];
    const path = `proposals/${ownerId}/${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${extension}`;
    const { error } = await supabase.storage.from("proposal-images").upload(path, file, { cacheControl: "3600", upsert: false });
    if (error) throw error;
    const { data: publicData } = supabase.storage.from("proposal-images").getPublicUrl(path);
    return { path, url: publicData.publicUrl };
  };

  const addProposal = async (event) => {
    event.preventDefault();
    if (!hasPermission("proposals:create")) return;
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
    try {
      if (proposalDraft.category === "prenda" && proposalDraft.imageFile) {
        uploadedImage = await uploadProposalImage(proposalDraft.imageFile);
      }
      const { data: inserted, error } = await supabase.rpc("create_proposal_with_option", {
        p_title: proposalDraft.title.trim(),
        p_description: proposalDraft.description.trim(),
        p_category: proposalDraft.category,
        p_image_url: uploadedImage?.url || null,
        p_starts_at: proposalDraft.starts_at ? new Date(proposalDraft.starts_at).toISOString() : null,
        p_ends_at: proposalDraft.ends_at ? new Date(proposalDraft.ends_at).toISOString() : null,
        p_option_label: "Voto por esta propuesta",
      });
      if (error || !inserted) throw error || new Error("No se pudo guardar el borrador.");
      setProposalDraft({ category: "prenda", title: "", description: "", starts_at: "", ends_at: "", imageFile: null, imagePreview: "" });
      setProposalPreviewOpen(false);
      notify("success", "Borrador guardado. Todavía no está publicado ni visible para los estudiantes. Puedes habilitarlo cuando esté listo; Owner decidirá cuándo abrir la votación.");
    } catch (error) {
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
    const existingProposal = proposalEditor && data.proposals.find((row) => row.id === proposalEditor.id);
    if (!proposalEditor || !(hasPermission("proposals:update:any") || (hasPermission("proposals:update:own") && existingProposal?.created_by === authUser.id))) return;
    if (existingProposal && ["open", "closed"].includes(existingProposal.status) && !hasPermission("proposals:edit:live")) return;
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
    let proposalUpdated = false;
    try {
      const previousImagePath = proposalImageStoragePath(proposalEditor.image_url);
      if (proposalEditor.category === "prenda" && proposalEditor.imageFile) {
        if (!hasPermission("proposals:images:upload")) throw new Error("No tienes permiso para subir imágenes.");
        uploadedImage = await uploadProposalImage(proposalEditor.imageFile, authUser.id);
      }
      const patch = {
        title: proposalEditor.title.trim(),
        description: proposalEditor.description.trim(),
        category: proposalEditor.category,
        image_url: uploadedImage?.url || (proposalEditor.category === "prenda" ? proposalEditor.image_url || null : null),
        starts_at: proposalEditor.starts_at ? new Date(proposalEditor.starts_at).toISOString() : null,
        ends_at: proposalEditor.ends_at ? new Date(proposalEditor.ends_at).toISOString() : null,
      };
      const { error } = await supabase.rpc("update_proposal_draft", {
        p_proposal_id: proposalEditor.id,
        p_title: patch.title,
        p_description: patch.description,
        p_category: patch.category,
        p_image_url: patch.image_url,
        p_starts_at: patch.starts_at,
        p_ends_at: patch.ends_at,
      });
      if (error) throw error;
      proposalUpdated = true;

      const previousImageBelongsToOwnFolder = previousImagePath.startsWith("proposals/" + authUser.id + "/");
      const canDeletePreviousImage = hasPermission("proposals:images:delete:any") || (previousImageBelongsToOwnFolder && hasPermission("proposals:images:delete:own"));
      const imageWasReplacedOrRemoved = proposalEditor.image_url && patch.image_url !== proposalEditor.image_url;
      let cleanupError = null;
      if (canDeletePreviousImage && imageWasReplacedOrRemoved) {
        try {
          const { error: removeError } = await supabase.storage.from("proposal-images").remove([previousImagePath]);
          cleanupError = removeError;
        } catch (removeError) {
          cleanupError = removeError;
        }
      }

      notify(
        cleanupError ? "error" : "success",
        cleanupError
          ? "La propuesta se actualizó, pero no se pudo retirar la imagen anterior. " + cleanupError.message
          : "Propuesta actualizada.",
      );
      setProposalEditor(null);
      refreshAll(true);
    } catch (error) {
      let cleanupMessage = "";
      if (uploadedImage?.path && !proposalUpdated) {
        try {
          const { error: removeError } = await supabase.storage.from("proposal-images").remove([uploadedImage.path]);
          if (removeError) cleanupMessage = " No se pudo retirar el archivo temporal: " + removeError.message;
        } catch (removeError) {
          cleanupMessage = " No se pudo retirar el archivo temporal: " + removeError.message;
        }
      }
      notify("error", (error?.message || "No se pudo actualizar la propuesta.") + cleanupMessage);
    } finally {
      setBusy(false);
    }
  };

  const setProposalStatus = async (proposal, status) => {
    if (status === "open" && !hasPermission("proposals:open")) return;
    if (status === "closed" && !hasPermission("proposals:close")) return;
    if (status === "open") {
      const optionCount = data.options.filter((option) => option.proposal_id === proposal.id).length;
      if (optionCount < 1) { notify("error", "Esta propuesta todavía no tiene habilitado su registro de voto."); return; }
      if (proposal.starts_at && new Date(proposal.starts_at) > new Date()) { notify("error", "La fecha de apertura todavía no ha llegado."); return; }
      if (proposal.ends_at && new Date(proposal.ends_at) <= new Date()) { notify("error", "La fecha de cierre ya pasó. Ajusta las fechas antes de abrirla."); return; }
      if (!window.confirm("¿Abrir la votación «" + proposal.title + "»? Los participantes elegibles podrán votar.")) return;
    } else if (status === "closed") {
      if (proposal.status !== "open") return;
      if (!window.confirm("¿Cerrar la votación «" + proposal.title + "»? No se admitirán más votos.")) return;
    } else return;
    setBusy(true);
    const { error } = await supabase.rpc("set_proposal_status", { p_proposal_id: proposal.id, p_status: status });
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", status === "open" ? "Votación abierta." : "Votación cerrada."); refreshAll(true); }
  };
  const activateProposal = async (proposal) => {
    if (!hasPermission("proposals:activate") ||
        !(proposal.created_by === authUser.id || hasPermission("proposals:update:any")) ||
        !["draft", "changes_requested", "rejected", "pending_review"].includes(proposal.status)) return;
    if (!window.confirm("¿Habilitar «" + proposal.title + "»? No necesita aprobación del Owner; Owner decidirá cuándo abrir la votación.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("activate_proposal", { p_proposal_id: proposal.id });
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Propuesta habilitada sin aprobación del Owner."); refreshAll(true); }
  };

  const togglePublished = async (proposal) => {
    if (!hasPermission("proposals:publish")) return;
    if (!proposal.results_published && proposal.status !== "closed") {
      notify("error", "Cierra la votación antes de publicar sus resultados.");
      return;
    }
    const next = !proposal.results_published;
    if (!window.confirm(next ? "¿Publicar oficialmente los resultados de «" + proposal.title + "»?" : "¿Ocultar los resultados públicos de «" + proposal.title + "»?")) return;
    setBusy(true);
    const { error } = await supabase.rpc("set_proposal_results_published", { p_proposal_id: proposal.id, p_published: next });
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", next ? "Resultados publicados." : "Resultados retirados de la consulta pública."); refreshAll(true); }
  };
  const deleteProposalImage = async (proposal) => {
    const canDeleteOwn = proposal.created_by === authUser.id && hasPermission("proposals:images:delete:own");
    if ((!canDeleteOwn && !hasPermission("proposals:images:delete:any")) || !proposal.image_url) return;
    if (!window.confirm("¿Retirar la imagen de «" + proposal.title + "»? La propuesta y sus votos se conservarán.")) return;
    setBusy(true);
    const { data: oldImageUrl, error } = await supabase.rpc("delete_proposal_image", { p_proposal_id: proposal.id });
    if (error) {
      setBusy(false);
      notify("error", error.message || "No se pudo retirar la imagen.");
      return;
    }
    const path = proposalImageStoragePath(oldImageUrl || proposal.image_url);
    if (path) {
      const { error: removeError } = await supabase.storage.from("proposal-images").remove([path]);
      if (removeError) notify("error", "La referencia se retiró, pero quedó un archivo sin borrar: " + removeError.message);
    }
    setBusy(false);
    notify("success", "Imagen retirada. La propuesta y sus votos se conservaron.");
    refreshAll(true);
  };

  const deleteProposal = async (proposal) => {
    if (!hasPermission("proposals:delete:any")) return;
    if (!window.confirm("¿Eliminar definitivamente la propuesta «" + proposal.title + "»? Supabase solo permitirá continuar si no existe ningún voto registrado.")) return;
    setBusy(true);
    const { data: deleted, error } = await supabase.rpc("delete_proposal_without_votes", { p_proposal_id: proposal.id });
    if (error) {
      setBusy(false);
      notify("error", error.message || "No se pudo eliminar la propuesta.");
      return;
    }
    const imagePath = proposalImageStoragePath(deleted?.image_url || proposal.image_url);
    if (imagePath && (hasPermission("proposals:images:delete:any") ||
        (imagePath.startsWith("proposals/" + authUser.id + "/") && hasPermission("proposals:images:delete:own")))) {
      const { error: imageError } = await supabase.storage.from("proposal-images").remove([imagePath]);
      if (imageError) notify("error", "La propuesta se eliminó, pero no se pudo retirar su imagen: " + imageError.message);
    }
    setBusy(false);
    notify("success", "Propuesta eliminada. Supabase confirmó que no tenía votos.");
    refreshAll(true);
  };

  const reviewVote = async (vote, decision) => {
    if (!hasPermission("voting:review") || vote.status !== "pending" || !["approved", "rejected"].includes(decision)) return;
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
    if ((inviteDraft.role === "admin" && !hasPermission("invites:create:admin")) || (inviteDraft.role === "coowner" && !hasPermission("invites:create:coowner"))) return;
    const email = inviteDraft.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { notify("error", "Introduce un correo electrónico válido."); return; }
    if (email === (authUser.email || "").toLowerCase()) { notify("error", "No puedes crear una invitación para tu propia cuenta."); return; }

    if (inviteDraft.role === "admin" && invitedAdminCount > 0) {
      notify("error", "P.P.S. solo admite una cuenta Admin institucional. La cuenta designada es 2027 PPS Prom.");
      return;
    }
    if (data.invites.some((invite) => invite.email === email)) { notify("error", "Ya existe una invitación para ese correo."); return; }
    setBusy(true);
    const { error } = await supabase.from("admin_invites").insert({ email, role: inviteDraft.role, created_by: authUser.id });
    setBusy(false);
    if (error) notify("error", error.message);
    else { setInviteDraft({ email: "", role: hasPermission("invites:create:admin") ? "admin" : "coowner" }); notify("success", "Invitación creada. La persona recibirá acceso al iniciar sesión con ese correo."); refreshAll(true); }
  };
  const changeMemberRole = async (invite, nextRole) => {
    if (!hasPermission("roles:manage") || !invite.claimed_by || nextRole === "owner" || roleByUser.get(invite.claimed_by)?.role === "owner") return;
    const currentRole = roleByUser.get(invite.claimed_by);
    if (nextRole === "admin" && currentRole !== "admin" && invitedAdminCount > 0) {
      notify("error", "La plaza Admin institucional ya está ocupada o tiene una invitación pendiente.");
      return;
    }
    if (!window.confirm("¿Cambiar el acceso de " + invite.email + " a " + (ROLE_LABELS[nextRole] || nextRole) + "?")) return;
    setBusy(true);
    const { error } = await supabase.rpc("owner_set_staff_role", { p_user_id: invite.claimed_by, p_next_role: nextRole });
    setBusy(false);
    if (error) notify("error", error.message);
    else notify("success", nextRole === "student" ? "Acceso administrativo retirado." : "Rol actualizado.");
    refreshAll(true);
  };
  const updateInviteEmail = async (invite) => {
    if (!hasPermission("invites:manage") || invite.claimed_at) return;
    const nextEmail = (window.prompt("Nuevo correo para la invitación pendiente:", invite.email) || "").trim().toLowerCase();
    if (!nextEmail || nextEmail === invite.email.toLowerCase()) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) { notify("error", "Introduce un correo electrónico válido."); return; }
    if (nextEmail === (authUser.email || "").toLowerCase() || data.invites.some((row) => row.id !== invite.id && row.email.toLowerCase() === nextEmail)) {
      notify("error", "Ese correo ya pertenece a esta sesión o tiene otra invitación.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("admin_invites").update({ email: nextEmail }).eq("id", invite.id).is("claimed_at", null);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Correo de invitación actualizado."); refreshAll(true); }
  };

  const deleteInvite = async (invite) => {
    if (!hasPermission("invites:cancel") || invite.claimed_at) return;
    if (!window.confirm("¿Cancelar la invitación de " + invite.email + "?")) return;
    setBusy(true);
    const { error } = await supabase.from("admin_invites").delete().eq("id", invite.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Invitación cancelada."); refreshAll(true); }
  };

  const deleteVote = async (vote) => {
    if (!hasPermission("voting:delete") || !window.confirm("¿Anular este voto? El cambio quedará registrado en la auditoría.")) return;
    setBusy(true);
    const { error } = await supabase.from("votes").delete().eq("id", vote.id);
    setBusy(false);
    if (error) notify("error", error.message);
    else { notify("success", "Voto anulado y recuento actualizado."); refreshAll(true); }
  };

  const changeTab = (tab) => {
    if (!visibleNavItems.some((item) => item.id === tab)) return;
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
      {canReadResults ? (
        <section className="pps-participation-hero" aria-labelledby="pps-participation-title">
          <div className="pps-participation-copy">
            <span className="pps-overline">PARTICIPACIÓN DEL PADRÓN ACTIVO</span>
            <h2 id="pps-participation-title">{participantActiveCount ? participationRate + "%" : "—"}</h2>
            <p>{moneylessNumber(votedUsers)} de {moneylessNumber(participantActiveCount)} participantes activos tienen al menos un voto aprobado.</p>
          </div>
          <div className="pps-participation-meter" role="progressbar" aria-label="Participación de estudiantes únicos sobre el padrón activo" aria-valuemin="0" aria-valuemax="100" aria-valuenow={participantActiveCount ? participationRate : 0}>
            <span style={{ width: "100%", transform: "scaleX(" + (participantActiveCount ? participationRate / 100 : 0) + ")" }}/>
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
        <StatCard label="Participantes activos" value={moneylessNumber(participantActiveCount)} note={moneylessNumber(participantInactiveCount) + " inactivos"} icon="users"/>
        {canReadResults
          ? <StatCard label="Votos pendientes" value={moneylessNumber(voteSummary.pendingCount)} note="Revisión administrativa" icon="vote" accent={voteSummary.pendingCount ? "gold" : ""}/>
          : <StatCard label="Resultados publicados" value={moneylessNumber(data.proposals.filter((proposal) => proposal.results_published).length)} note="Disponibles para consulta" icon="chart"/>}
        <StatCard label="Votaciones activas" value={moneylessNumber(openProposals.length)} note={moneylessNumber(closedProposals.length) + " cerradas · " + moneylessNumber(expiredOpenProposals.length) + " vencidas por cerrar"} icon="vote"/>
      </div>

      <div className="pps-dashboard-grid">
        <section className="pps-panel pps-chart-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">PARTICIPACIÓN</span><h2>Votos por propuesta</h2><p>{canReadResults ? "Comparación basada en votos aprobados." : "Comparación limitada a resultados publicados."}</p></div><span className="pps-panel-mark"><Glyph name="chart"/></span></div>
          <BarChart items={proposalVoteStats} emptyText="Los gráficos aparecerán cuando se registren votos."/>
        </section>
        <section className="pps-panel pps-chart-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">DISTRIBUCIÓN</span><h2>Participantes por grupo</h2><p>Composición de los registros escolares activos.</p></div><span className="pps-panel-mark"><Glyph name="users"/></span></div>
          <DonutChart items={groupStats} total={participantActiveCount}/>
        </section>
        <section className="pps-panel pps-chart-panel pps-wide-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">VOTOS POR PROPUESTA</span><h2>Detalle de participación</h2><p>{canReadResults ? "Análisis interno de cada propuesta, incluso antes de publicar resultados." : "Detalle limitado a resultados que ya son públicos."}</p></div>
            <select value={selectedProposal?.id || ""} onChange={(event) => setSelectedChartProposal(event.target.value)}>
              <option value="">Selecciona una propuesta</option>
              {data.proposals.map((proposal) => <option key={proposal.id} value={proposal.id}>{proposal.title}</option>)}
            </select>
          </div>
          {selectedProposal ? <BarChart items={selectedProposalChart} emptyText="Esta propuesta todavía no tiene votos registrados."/> : <div className="pps-chart-empty">No hay propuestas disponibles.</div>}
        </section>
        {canReadResults && <section className="pps-panel pps-chart-panel pps-wide-panel">
          <div className="pps-panel-heading"><div><span className="pps-overline">ACTIVIDAD RECIENTE</span><h2>Votos por día · últimos 7 días</h2><p>Ritmo de participación registrado en la base de datos.</p></div><span className="pps-panel-mark"><Glyph name="calendar"/></span></div>
          <TrendChart items={weeklyVoteStats}/>
        </section>}
      </div>

      <section className="pps-panel pps-quick-panel">
        <div className="pps-panel-heading"><div><span className="pps-overline">ACCESO RÁPIDO</span><h2>Gestión de la promoción</h2><p>Continúa directamente en el módulo que necesitas.</p></div></div>
        <div className="pps-quick-actions">
          <button type="button" onClick={() => changeTab("participants")}><Glyph name="users"/> Participantes <Glyph name="arrow" size={14}/></button>
          {canViewVotes && <button type="button" onClick={() => changeTab("results")}><Glyph name="vote"/> Revisar votos y resultados <Glyph name="arrow" size={14}/></button>}
          <button type="button" onClick={() => changeTab("proposals")}><Glyph name="layers"/> Crear propuesta <Glyph name="arrow" size={14}/></button>
          {canInvite && <button type="button" onClick={() => changeTab("team")}><Glyph name="shield"/> Administradores <Glyph name="arrow" size={14}/></button>}
        </div>
      </section>
    </>
  );

  const renderParticipants = () => (
    <>
      {hasPermission("participants:create") && <details className="pps-panel pps-form-disclosure">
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
          <label>Grado / año<select required value={participantDraft.academic_year} onChange={(event) => setParticipantDraft({ ...participantDraft, academic_year: event.target.value })}><option value="12°">12°</option></select></label>
          <label>Grupo<select required value={participantDraft.group_name} onChange={(event) => setParticipantDraft({ ...participantDraft, group_name: event.target.value })}><option value="">Selecciona un grupo</option>{STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}</select></label>
          <div className="pps-form-actions"><button className="pps-primary-button" type="submit" disabled={busy}><Glyph name="plus" size={16}/> Añadir participante</button></div>
        </form>
      </details>}

      {!canReadDirectory && (hasPermission("participants:import") || hasPermission("participants:export")) && <section className="pps-panel">
        <div className="pps-panel-heading"><div><span className="pps-overline">OPERACIONES DEL DIRECTORIO</span><h2>Importación y exportación</h2><p>Esta cuenta solo tiene habilitadas las operaciones que aparecen aquí.</p></div></div>
        <div className="pps-toolbar-actions">
          {hasPermission("participants:export") && <ExportButtons onExport={exportParticipants} disabled={busy} excelLabel="Exportar participantes a Excel" pdfLabel="Exportar participantes en PDF"/>}
          {hasPermission("participants:import") && <label className="pps-secondary-button pps-file-button"><Glyph name="file" size={15}/> Importar CSV<input type="file" accept=".csv,text/csv" onChange={importParticipants} hidden/></label>}
        </div>
      </section>}
      {canReadDirectory && <section className="pps-panel">
        <div className="pps-panel-heading pps-panel-heading-wrap"><div><span className="pps-overline">DIRECTORIO ESCOLAR</span><h2>Participantes registrados <small>{moneylessNumber(participantTotalCount)}</small></h2><p>La identidad escolar se vincula automáticamente cuando el correo coincide con la cuenta.</p></div>
          <div className="pps-toolbar-actions">
            {hasPermission("participants:export") && <ExportButtons onExport={exportParticipants} disabled={busy} excelLabel="Exportar participantes a Excel" pdfLabel="Exportar participantes en PDF"/>}
            {hasPermission("participants:import") && <label className="pps-secondary-button pps-file-button"><Glyph name="file" size={15}/> Importar CSV<input type="file" accept=".csv,text/csv" onChange={importParticipants} hidden/></label>}
          </div>
        </div>
        <div className="pps-table-tools pps-participant-directory-tools">
          <label className="pps-search"><Glyph name="search" size={16}/><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Buscar nombre, apellido o correo" aria-label="Buscar participantes"/></label>
          <select value={participantAcademicYearFilter} onChange={(event) => { setParticipantAcademicYearFilter(event.target.value); setParticipantPage(1); }} aria-label="Filtrar participantes por grado">
            <option value="all">Todos los grados</option>{availableAcademicYears.map((year) => <option value={year} key={year}>{year}</option>)}
          </select>
          <select value={participantGroupFilter} onChange={(event) => { setParticipantGroupFilter(event.target.value); setParticipantPage(1); }} aria-label="Filtrar participantes por grupo">
            <option value="all">Todos los grupos</option>{STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}
          </select>
          <select value={participantFilter} onChange={(event) => { setParticipantFilter(event.target.value); setParticipantPage(1); }} aria-label="Filtrar participantes por estado">
            <option value="all">Todos los estados</option><option value="active">Activos</option><option value="inactive">Inactivos</option>
          </select>
          <label className="pps-sort-field">Ordenar por
            <select value={participantSort} onChange={(event) => { setParticipantSort(event.target.value); setParticipantPage(1); }} aria-label="Ordenar participantes">
              <option value="group">Grupo</option><option value="name">Nombre</option><option value="grade">Grado</option><option value="status">Estado</option><option value="created_at">Fecha de alta</option>
            </select>
          </label>
          <button type="button" className="pps-sort-direction" onClick={() => { setParticipantSortAscending(value => !value); setParticipantPage(1); }} aria-label={participantSortAscending ? "Cambiar a orden descendente" : "Cambiar a orden ascendente"} aria-pressed={!participantSortAscending}>
            {participantSortAscending ? "Ascendente" : "Descendente"}
          </button>
          <label className="pps-page-size">Filas
            <select value={participantPageSize} onChange={(event) => { setParticipantPageSize(Number(event.target.value)); setParticipantPage(1); }} aria-label="Filas por página">
              <option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
            </select>
          </label>
        </div>
        <div className="pps-directory-meta" role="status" aria-live="polite">
          {participantLoading ? "Actualizando directorio…" : `${moneylessNumber(participantTotalCount)} resultados · ${moneylessNumber(participantActiveCount)} activos · ${moneylessNumber(participantInactiveCount)} inactivos en el padrón coincidente`}
        </div>
        {participantError && <p className="pps-directory-error" role="alert">{participantError}</p>}
        <div
          className="pps-table-wrap pps-participants-table-scroll"
          role="region"
          aria-label="Directorio de participantes; desplázate horizontalmente para ver todas las columnas"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
            event.preventDefault();
            const region = event.currentTarget;
            const maxScrollLeft = Math.max(0, region.scrollWidth - region.clientWidth);
            const direction = event.key === "ArrowRight" ? 1 : -1;
            region.scrollLeft = Math.max(0, Math.min(maxScrollLeft, region.scrollLeft + direction * 48));
          }}
        >
          <table className="pps-table pps-participants-table">
            <thead><tr>
  <th aria-sort={participantSort === "name" ? (participantSortAscending ? "ascending" : "descending") : "none"}><button type="button" className="pps-sort-button" onClick={() => { setParticipantSort("name"); setParticipantSortAscending(participantSort === "name" ? !participantSortAscending : true); setParticipantPage(1); }}>Participante</button></th>
  <th aria-sort={participantSort === "grade" ? (participantSortAscending ? "ascending" : "descending") : "none"}><button type="button" className="pps-sort-button" onClick={() => { setParticipantSort("grade"); setParticipantSortAscending(participantSort === "grade" ? !participantSortAscending : true); setParticipantPage(1); }}>Grado</button></th>
  <th aria-sort={participantSort === "group" ? (participantSortAscending ? "ascending" : "descending") : "none"}><button type="button" className="pps-sort-button" onClick={() => { setParticipantSort("group"); setParticipantSortAscending(participantSort === "group" ? !participantSortAscending : true); setParticipantPage(1); }}>Grupo</button></th>
  <th>Cuenta</th>
  <th aria-sort={participantSort === "status" ? (participantSortAscending ? "ascending" : "descending") : "none"}><button type="button" className="pps-sort-button" onClick={() => { setParticipantSort("status"); setParticipantSortAscending(participantSort === "status" ? !participantSortAscending : true); setParticipantPage(1); }}>Estado</button></th>
  <th aria-sort={participantSort === "created_at" ? (participantSortAscending ? "ascending" : "descending") : "none"}><button type="button" className="pps-sort-button" onClick={() => { setParticipantSort("created_at"); setParticipantSortAscending(participantSort === "created_at" ? !participantSortAscending : true); setParticipantPage(1); }}>Fecha de alta</button></th>
  {(canEditParticipant(authRole, "group_name", authPermissions) || hasPermission("participants:activate") || hasPermission("participants:delete")) && <th>Acciones</th>}
</tr></thead>
            <tbody>
              {searchedParticipants.map((row) => (
                <tr key={row.id}>
                  <td><div className="pps-person-cell"><strong>{participantFullName(row)}</strong><small>{row.email}</small></div></td>
                  <td>{row.academic_year || academicYearFromLegacyGroup(row.group_name) || "Sin definir"}</td>
                  <td><span className="pps-group-chip">{normaliseGroup(row.group_name) || row.group_name}</span></td>
                  <td><span className={row.user_id ? "pps-inline-state is-linked" : "pps-inline-state"}>{row.user_id ? "Vinculada" : "Sin vincular"}</span></td>
                  <td><span className={row.is_active ? "pps-status is-active" : "pps-status is-muted"}><i/>{row.is_active ? "Activo" : "Inactivo"}</span></td>
                  <td><time dateTime={row.created_at}>{dateLabel(row.created_at)}</time></td>
                  {(canEditParticipant(authRole, "group_name", authPermissions) || hasPermission("participants:activate") || hasPermission("participants:delete")) && <td><div className="pps-row-actions">{(canEditParticipant(authRole, "group_name", authPermissions) || hasPermission("participants:activate")) && <button type="button" title="Editar participante" aria-label={`Editar ${[row.first_name,row.second_name,row.last_name,row.second_last_name].filter(Boolean).join(" ")}`} onClick={() => openParticipantEditor(row)}><Glyph name="edit" size={15}/></button>}{hasPermission("participants:delete") && <button type="button" title="Eliminar participante" aria-label={`Eliminar ${[row.first_name,row.second_name,row.last_name,row.second_last_name].filter(Boolean).join(" ")}`} onClick={() => deleteParticipant(row)}><Glyph name="trash" size={15}/></button>}</div></td>}
                </tr>
              ))}
              {participantLoading && !searchedParticipants.length && <tr><td colSpan={(canEditParticipant(authRole, "group_name", authPermissions) || hasPermission("participants:activate") || hasPermission("participants:delete")) ? 7 : 6}><div className="pps-directory-empty">Cargando participantes…</div></td></tr>}
              {!participantLoading && !searchedParticipants.length && <tr><td colSpan={(canEditParticipant(authRole, "group_name", authPermissions) || hasPermission("participants:activate") || hasPermission("participants:delete")) ? 7 : 6}><EmptyPanel icon="users" title={participantError ? "No se pudo cargar el directorio" : "No hay participantes"} text={participantError || "Ajusta la búsqueda o añade el primer registro."}/></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pps-directory-pagination" aria-label="Paginación del directorio de participantes">
          <span>Mostrando {participantTotalCount ? moneylessNumber((participantPage - 1) * participantPageSize + 1) : "0"}–{moneylessNumber(Math.min(participantPage * participantPageSize, participantTotalCount))} de {moneylessNumber(participantTotalCount)}</span>
          <div>
            <button type="button" className="pps-secondary-button" onClick={() => setParticipantPage((page) => Math.max(1, page - 1))} disabled={participantLoading || participantPage <= 1}>Anterior</button>
            <span>Página {participantPage} de {Math.max(1, Math.ceil(participantTotalCount / participantPageSize))}</span>
            <button type="button" className="pps-secondary-button" onClick={() => setParticipantPage((page) => page + 1)} disabled={participantLoading || participantPage >= Math.max(1, Math.ceil(participantTotalCount / participantPageSize))}>Siguiente</button>
          </div>
          <span className="pps-directory-help">{"Puedes ejecutar las acciones del directorio que Owner haya habilitado para tu cuenta."}</span>
        </div>
      </section>}
    </>
  );

  const renderProposals = () => (
    <>
      {hasPermission("proposals:create") && <section className="pps-panel">
        <div className="pps-panel-heading">
          <div>
            <span className="pps-overline">NUEVA PROPUESTA</span>
            <h2>Crear una propuesta</h2>
            <p>Guarda un borrador y habilítalo cuando esté listo. No necesita aprobación del Owner; solo será visible cuando Owner abra la votación.</p>
          </div>
          <span className="pps-panel-mark"><Glyph name="layers"/></span>
        </div>
        <form className="pps-proposal-form" onSubmit={addProposal}>
          <div className="pps-category-choice" role="group" aria-label="Categoría de la propuesta">
            <button type="button" aria-pressed={proposalDraft.category === "prenda"} className={proposalDraft.category === "prenda" ? "is-selected" : ""} onClick={() => setProposalDraft({ ...proposalDraft, category: "prenda", imageFile: null, imagePreview: "" })}>
              <CategoryArtwork category="prenda"/><span>01 · VESTUARIO</span><strong>Prenda</strong><small>Diseños y vestuario</small>
            </button>
            <button type="button" aria-pressed={proposalDraft.category === "nombre"} className={proposalDraft.category === "nombre" ? "is-selected" : ""} onClick={() => setProposalDraft({ ...proposalDraft, category: "nombre", imageFile: null, imagePreview: "" })}>
              <CategoryArtwork category="nombre"/><span>02 · IDENTIDAD</span><strong>Nombre</strong><small>Identidad y conceptos</small>
            </button>
            <button type="button" aria-pressed={proposalDraft.category === "libre"} className={proposalDraft.category === "libre" ? "is-selected" : ""} onClick={() => setProposalDraft({ ...proposalDraft, category: "libre", imageFile: null, imagePreview: "" })}>
              <CategoryArtwork category="libre"/><span>03 · IDEAS</span><strong>Libre</strong><small>Otras ideas</small>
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

            {proposalDraft.category === "prenda" && hasPermission("proposals:images:upload") && (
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
            <p><Glyph name="info" size={14}/> Guardar crea un borrador privado. Habilitarla la deja lista para abrir; no requiere aprobación del Owner.</p>
            <button type="button" className="pps-secondary-button" onClick={() => setProposalPreviewOpen((value) => !value)} disabled={!proposalDraft.title.trim()}>{proposalPreviewOpen ? "Ocultar vista previa" : "Vista previa"}</button>
            <button className="pps-primary-button" type="submit" disabled={busy}><Glyph name="plus" size={16}/> Guardar borrador</button>
          </div>
          {proposalPreviewOpen && (
            <article className="pps-proposal-preview" aria-label="Vista previa de la propuesta">
              <span className="pps-overline">VISTA PREVIA · AÚN NO PUBLICADA</span>
              {proposalDraft.imagePreview && <img src={proposalDraft.imagePreview} alt="Vista previa del material de propuesta"/>}
              <h3>{proposalDraft.title || "Título de la propuesta"}</h3>
              <p>{proposalDraft.description || "Aquí aparecerá la descripción de la propuesta."}</p>
              <small>Estado al guardar: Borrador · No requiere aprobación del Owner</small>
            </article>
          )}
        </form>
      </section>}

      <section className="pps-panel">
        <div className="pps-panel-heading pps-panel-heading-wrap">
          <div><span className="pps-overline">CENTRO DE PROPUESTAS</span><h2>Propuestas individuales <small>{moneylessNumber(data.proposals.length)}</small></h2><p>"Consulta y gestiona las propuestas según los permisos habilitados para tu cuenta. No existe un paso obligatorio de aprobación del Owner."</p></div>
          <div className="pps-toolbar-actions pps-proposal-filter-actions">
            {hasPermission("proposals:export") && <ExportButtons onExport={exportProposals} disabled={busy} size={14} excelLabel="Exportar propuestas a Excel" pdfLabel="Exportar propuestas en PDF"/>}
            <select value={proposalCategoryFilter} onChange={(event) => setProposalCategoryFilter(event.target.value)} aria-label="Filtrar por categoría">
              <option value="all">Todas las categorías</option><option value="prenda">Prendas</option><option value="nombre">Nombres</option><option value="libre">Ideas libres</option>
            </select>
            <select value={proposalFilter} onChange={(event) => setProposalFilter(event.target.value)} aria-label="Filtrar por estado">
              <option value="all">Todos los estados</option>
              <option value="draft">Borrador</option><option value="pending_review">En revisión</option>
              <option value="changes_requested">Devuelta para cambios</option><option value="approved">Aprobada</option>
              <option value="rejected">Rechazada</option><option value="open">Abierta / Publicada</option><option value="closed">Cerrada</option>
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
                    <span className={"pps-status " + (proposalHasExpired(proposal) ? "is-muted" : proposal.status === "open" ? "is-active" : proposal.status === "closed" || proposal.status === "rejected" ? "is-muted" : proposal.status === "pending_review" ? "is-pending" : proposal.status === "approved" ? "is-active" : "is-draft")}><i/>{proposalHasExpired(proposal) ? "Vencida · pendiente de cierre" : ({
                      draft: "Borrador", pending_review: "Lista para habilitar (estado anterior)", changes_requested: "Necesita ajustes (estado anterior)",
                      approved: "Habilitada (estado anterior)", rejected: "Rechazada (estado anterior)", open: "Abierta / Publicada", closed: "Cerrada",
                    })[proposal.status] || "Estado desconocido"}</span>
                    <span className={`pps-category-badge is-${proposal.category || "libre"}`}>{categoryLabel}</span>
                    {proposal.results_published && <span className="pps-published-tag">RESULTADOS PÚBLICOS</span>}
                  </div>
                  {proposal.image_url && <img className="pps-proposal-thumb" src={proposal.image_url} alt={`Imagen de ${proposal.title}`} loading="lazy"/>}
                  <h3>{proposal.title}</h3>
                  {proposal.description && <p>{proposal.description}</p>}
                  {proposal.review_note && <p className="pps-proposal-review-note"><strong>Nota de revisión:</strong> {proposal.review_note}</p>}
                  {proposal.status === "draft" && <p className="pps-proposal-status-help">Borrador privado. Todavía no está publicado ni visible para estudiantes.</p>}
                  {proposal.status === "pending_review" && <p className="pps-proposal-status-help">Estado heredado del flujo anterior. Ya no se requiere aprobación del Owner para habilitar esta propuesta.</p>}
                  {proposal.status === "approved" && <p className="pps-proposal-status-help">Estado heredado. La propuesta está habilitada; la votación se hace visible cuando se abre.</p>}
                  {proposalHasExpired(proposal) && <p className="pps-proposal-status-help">El plazo de votación terminó. No se admiten nuevos votos; Owner debe cerrar el proceso para finalizar su estado.</p>}
                  <div className="pps-proposal-meta">
                    <span><Glyph name="vote" size={13}/>{moneylessNumber(proposalVotes)} votos en esta propuesta</span>
                    <span><Glyph name="calendar" size={13}/>{proposal.ends_at ? (proposalHasExpired(proposal) ? "Venció " : "Cierra ") + dateLabel(proposal.ends_at, true) : "Sin fecha de cierre"}</span>
                  </div>
                </div>
                <div className="pps-proposal-actions">
                  {(hasPermission("proposals:update:any") || (hasPermission("proposals:update:own") && proposal.created_by === authUser.id)) &&
                    (!["open", "closed"].includes(proposal.status) || hasPermission("proposals:edit:live")) && (
                    <button type="button" className="pps-secondary-button" onClick={() => editProposal(proposal)}><Glyph name="edit" size={14}/> Editar</button>
                  )}
                  {hasPermission("proposals:activate") &&
                    (proposal.created_by === authUser.id || hasPermission("proposals:update:any")) &&
                    ["draft", "changes_requested", "rejected", "pending_review"].includes(proposal.status) && (
                    <button type="button" className="pps-primary-button" onClick={() => activateProposal(proposal)} disabled={busy}>Habilitar propuesta</button>
                  )}
                  {hasPermission("proposals:open") && proposal.status !== "open" && <button type="button" className="pps-primary-button" onClick={() => setProposalStatus(proposal, "open")} disabled={busy}>{proposal.status === "closed" ? "Reabrir votación" : "Abrir votación"}</button>}
                  {hasPermission("proposals:close") && proposal.status === "open" && <button type="button" className="pps-secondary-button" onClick={() => setProposalStatus(proposal, "closed")} disabled={busy}>Cerrar votación</button>}
                  {hasPermission("proposals:publish") && proposal.status === "closed" && <button type="button" className={proposal.results_published ? "pps-secondary-button" : "pps-primary-button"} onClick={() => togglePublished(proposal)} disabled={busy}>{proposal.results_published ? "Ocultar resultados" : "Publicar resultados"}</button>}
                  {(hasPermission("proposals:images:delete:any") || (hasPermission("proposals:images:delete:own") && proposal.created_by === authUser.id)) && proposal.image_url && <button type="button" className="pps-secondary-button" onClick={() => deleteProposalImage(proposal)} disabled={busy}>Retirar imagen</button>}
                  {hasPermission("proposals:delete:any") && <button type="button" className="pps-danger-light" onClick={() => deleteProposal(proposal)} disabled={busy}><Glyph name="trash" size={14}/> Eliminar</button>}
                  {!hasPermission("proposals:read:any") && proposal.created_by !== authUser.id && !proposal.results_published && <span className="pps-readonly-note"><Glyph name="lock" size={14}/> Solo consulta</span>}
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
      count: approvedCountByProposal.get(proposal.id) || 0,
    }));
    const visibleVotes = data.votes;
    const reviewedCount = voteSummary.reviewedCount;
    return (
      <>
        <div className="pps-results-toolbar"><div><span className="pps-overline">CONTROL DEL PROCESO</span><h2>{hasPermission("voting:review") ? "Revisión de votos" : "Votos y resultados"}</h2><p>Las operaciones aparecen de acuerdo con los permisos asignados a esta cuenta.</p></div><div>{hasPermission("voting:export") && <ExportButtons onExport={exportVotes} disabled={busy || reviewLoading} excelLabel="Exportar votos a Excel" pdfLabel="Exportar votos en PDF"/>}{hasPermission("results:export") && <ExportButtons onExport={exportResults} disabled={busy} excelLabel="Exportar resultados a Excel" pdfLabel="Exportar resultados en PDF"/>}</div></div>
        {canReadResults && <div className="pps-stat-grid pps-results-stats">
          <StatCard label="Votos aprobados" value={moneylessNumber(voteSummary.approvedCount)} note="Contabilizados oficialmente" icon="vote"/>
          <StatCard label="Pendientes de revisión" value={moneylessNumber(voteSummary.pendingCount)} note="Esperan una decisión" icon="clock" accent={voteSummary.pendingCount ? "gold" : ""}/>
          <StatCard label="Propuestas cerradas" value={moneylessNumber(closedProposals.length)} note="Procesos finalizados" icon="lock"/>
          <StatCard label="Resultados públicos" value={moneylessNumber(data.proposals.filter((proposal) => proposal.results_published).length)} note="Disponibles para la comunidad" icon="eye"/>
        </div>}
        {canReadResults && <section className="pps-panel">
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
                  <div><span className="pps-overline">{categoryLabel} · {proposalHasExpired(proposal) ? "VENCIDA · PENDIENTE DE CIERRE" : proposal.status === "open" ? "EN CURSO" : proposal.status === "closed" ? "CERRADA" : "BORRADOR"}</span><h3>{proposal.title}</h3></div>
                  <strong>{moneylessNumber(count)} <small>votos aprobados</small></strong>
                </div>
                <div className="pps-result-bar">
                  <div><span>Porcentaje de votos aprobados en su categoría</span><b>{percentage}%</b></div>
                  <i><span style={{ width: percentage + "%" }}/></i>
                </div>
                {proposal.status === "closed" && <div className="pps-result-publish-row"><span>{proposal.results_published ? "Los resultados están publicados para todos." : "Los resultados siguen privados."}</span>{hasPermission("proposals:publish") && <button type="button" className={proposal.results_published ? "pps-secondary-button" : "pps-primary-button"} onClick={() => togglePublished(proposal)}>{proposal.results_published ? "Retirar publicación" : "Publicar resultados"}</button>}</div>}
              </div>
            );
          }) : <EmptyPanel icon="chart" title="No hay propuestas todavía" text="Cuando se creen propuestas, podrás supervisar sus resultados aquí."/>}
        </section>}

        {!canReadResults && hasPermission("results:export") && <section className="pps-panel"><h2>Exportación de resultados</h2><p>Esta cuenta puede descargar el informe interno, pero no tiene habilitada la consulta visual de las métricas.</p></section>}

        {canViewVotes && <section className="pps-panel pps-vote-review-panel">
          <div className="pps-panel-heading pps-panel-heading-wrap">
            <div><span className="pps-overline">REVISIÓN ADMINISTRATIVA</span><h2>Votos recibidos <small>{moneylessNumber(voteSummary.totalCount)}</small></h2><p>{moneylessNumber(voteSummary.pendingCount)} pendientes · {moneylessNumber(reviewedCount)} revisados. Los comentarios son privados y solo visibles aquí.</p></div>
            <div className="pps-toolbar-actions">
              <select value={voteFilter} onChange={(event) => { setVoteFilter(event.target.value); setReviewPage(0); }} aria-label="Filtrar votos por estado">
                <option value="pending">Pendientes</option><option value="approved">Aprobados</option><option value="rejected">Rechazados</option><option value="all">Todos</option>
              </select>
            </div>
          </div>
          <div className="pps-table-wrap">
            <table className="pps-table pps-votes-table">
              <thead><tr><th>Estudiante</th><th>Propuesta</th><th>Comentario</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {visibleVotes.map((vote) => {
                  const participant = participantByUserId.get(vote.user_id);
                  const proposal = proposalById.get(vote.proposal_id);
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
                          {vote.status === "pending" && hasPermission("voting:review") ? <>
                            <button type="button" className="pps-primary-button" disabled={busy || reviewLoading} onClick={() => reviewVote(vote, "approved")}><Glyph name="check" size={14}/> Aprobar</button>
                            <button type="button" className="pps-danger-light" disabled={busy || reviewLoading} onClick={() => reviewVote(vote, "rejected")}>Rechazar</button>
                          </> : hasPermission("voting:delete") ? <button className="pps-icon-button" type="button" title="Anular voto" disabled={busy || reviewLoading} onClick={() => deleteVote(vote)}><Glyph name="trash" size={15}/></button> : <span className="pps-readonly-note">Solo consulta</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!visibleVotes.length && <tr><td colSpan="5"><EmptyPanel icon="vote" title={reviewLoading ? "Cargando votos…" : voteFilter === "pending" ? "No hay votos pendientes" : "No hay votos en esta vista"} text={reviewLoading ? "Actualizando la cola de revisión." : voteFilter === "pending" ? "Los votos de los estudiantes aparecerán aquí cuando sean enviados." : "No hay registros que coincidan con este filtro."}/></td></tr>}
              </tbody>
            </table>
          </div>
          {reviewPageCount > 100 && <div className="pps-table-foot pps-vote-pagination">
            <span>Mostrando {moneylessNumber(reviewPage * 100 + 1)}–{moneylessNumber(Math.min((reviewPage + 1) * 100, reviewPageCount))} de {moneylessNumber(reviewPageCount)} votos</span>
            <div className="pps-toolbar-actions">
              <button type="button" className="pps-secondary-button" disabled={reviewPage === 0 || loading || busy || reviewLoading} onClick={() => setReviewPage((page) => Math.max(0, page - 1))}>Anterior</button>
              <button type="button" className="pps-secondary-button" disabled={(reviewPage + 1) * 100 >= reviewPageCount || loading || busy || reviewLoading} onClick={() => setReviewPage((page) => page + 1)}>Siguiente</button>
            </div>
          </div>}
        </section>}
      </>
    );
  };

  const renderTeam = () => (
    <>
      {canInvite && <section className="pps-panel">
        <div className="pps-panel-heading"><div><span className="pps-overline">ACCESO ADMINISTRATIVO</span><h2>Invitar al equipo</h2><p>Cada invitación concede el rol elegido; los permisos operativos se pueden ajustar después desde el panel Owner.</p></div><span className="pps-panel-mark"><Glyph name="shield"/></span></div>
        <form className="pps-form-grid pps-invite-form" onSubmit={addInvite}>
          <label className="pps-span-two">Correo de la persona<input required type="email" value={inviteDraft.email} onChange={(event) => setInviteDraft({ ...inviteDraft, email: event.target.value })} placeholder="Correo institucional verificado"/></label>
          <label>Acceso<select value={inviteDraft.role} onChange={(event) => setInviteDraft({ ...inviteDraft, role: event.target.value })}>
            {hasPermission("invites:create:admin") && <option value="admin">Admin institucional · 2027 PPS Prom</option>}
            {hasPermission("invites:create:coowner") && <option value="coowner">Co-owner</option>}
          </select></label>
          <div className="pps-form-actions"><button className="pps-primary-button" type="submit" disabled={busy}><Glyph name="mail" size={15}/> Crear invitación</button></div>
        </form>
      </section>}
      {(canReadInvites || hasPermission("roles:manage")) && <section className="pps-panel">
        <div className="pps-panel-heading"><div><span className="pps-overline">EQUIPO DE GESTIÓN</span><h2>Invitaciones y accesos <small>{moneylessNumber(managedTeamRows.length)}</small></h2><p>El rol define el tipo de cuenta; los permisos específicos se controlan por separado.</p></div></div>
        <div className="pps-team-list">
          <article className="pps-team-row">
            <div className="pps-team-avatar"><Glyph name="shield" size={18}/></div>
            <div className="pps-team-info"><strong>{authUser.email}</strong><span>{ROLE_LABELS[authRole] || "Cuenta administrativa"}</span><small>Sesión administrativa activa</small></div>
            <div className="pps-team-actions"><span className="pps-status is-active"><i/>En línea</span></div>
          </article>
          {managedTeamRows.map((invite) => {
            const member = invite.claimed_by ? roleByUser.get(invite.claimed_by) : null;
            const currentRole = member?.role || invite.role;
            return <article className="pps-team-row" key={invite.id}>
              <div className="pps-team-avatar"><Glyph name="shield" size={18}/></div>
              <div className="pps-team-info"><strong>{invite.email}</strong><span>{ROLE_LABELS[currentRole] || currentRole}</span><small>{invite.claimed_at ? "Acceso activado · " + dateLabel(invite.claimed_at, true) : "Invitación pendiente · " + dateLabel(invite.created_at, true)}</small></div>
              <div className="pps-team-actions">
                <span className={invite.claimed_at ? "pps-status is-active" : "pps-status is-pending"}><i/>{invite.claimed_at ? "Activo" : "Pendiente"}</span>
                {hasPermission("roles:manage") && invite.claimed_by && <select aria-label={"Cambiar rol de " + invite.email} value={currentRole} onChange={(event) => changeMemberRole(invite, event.target.value)}><option value="admin">Admin institucional · 2027 PPS Prom</option><option value="coowner">Co-owner</option><option value="student">Retirar acceso</option></select>}
                {hasPermission("invites:manage") && !invite.claimed_at && <button className="pps-icon-button" type="button" title="Editar correo de invitación" onClick={() => updateInviteEmail(invite)}><Glyph name="edit" size={15}/></button>}
                {hasPermission("invites:cancel") && !invite.claimed_at && <button className="pps-icon-button" type="button" title="Cancelar invitación" onClick={() => deleteInvite(invite)}><Glyph name="trash" size={15}/></button>}
              </div>
            </article>;
          })}
          {!managedTeamRows.length && <EmptyPanel icon="shield" title="No hay invitaciones ni cuentas de equipo" text="Los accesos administrativos aparecerán aquí cuando se creen."/>}
        </div>
      </section>}
    </>
  );

  const renderAudit = () => (
    <section className="pps-panel">
      <div className="pps-panel-heading pps-audit-heading">
        <div><span className="pps-overline">TRAZABILIDAD</span><h2>Actividad administrativa</h2><p>Historial de acciones realizadas en los registros de la promoción.</p></div>
        {hasPermission("audit:export") && <ExportButtons onExport={exportAudit} disabled={busy} excelLabel="Exportar auditoría a Excel" pdfLabel="Exportar auditoría en PDF"/>}
      </div>
      {hasPermission("audit:read") && <div className="pps-audit-list">
        {data.audit.map((row) => {
          const actor = participantByUserId.get(row.actor_id);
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
      </div>}
    </section>
  );

  const pageInfo = {
    overview: ["CENTRO DE CONTROL", "Resumen general", "Estado de la promoción y actividad de votación."],
    participants: ["REGISTRO ESCOLAR", "Participantes", "Directorio e importación de estudiantes."],
    proposals: ["CONTENIDO DE VOTACIÓN", "Propuestas", "Prepara las propuestas y administra su ciclo de publicación."],
    results: ["SUPERVISIÓN ELECTORAL", "Votaciones y resultados", "Control de aperturas, cierres, recuentos y publicación oficial."],
    permissions: ["CONTROL DEL OWNER", "Permisos del equipo", "Activa o desactiva cada permiso del Admin y Co-owner."],
    team: ["CUENTAS Y PERMISOS", "Administradores", "Gestiona invitaciones y accesos autorizados."],
    audit: ["CONTROL INTERNO", "Registro de actividad", "Trazabilidad de los cambios realizados en la plataforma."],
  };
  const info = pageInfo[activeTab] || pageInfo.overview;
  const renderCurrent = () => {
    if (loading) return <div className="pps-loading"><span/><strong>Sincronizando la información…</strong><small>Consultando la base de datos de la promoción.</small></div>;
    if (activeTab === "overview") return renderOverview();
    if (activeTab === "participants") return renderParticipants();
    if (activeTab === "proposals") return renderProposals();
    if (activeTab === "results" && (canAccessResults || canViewVotes || hasPermission("voting:export"))) return renderResults();
    if (activeTab === "team" && (canReadInvites || canInvite)) return renderTeam();
    if (activeTab === "permissions" && isOwner) return <OwnerPermissionsPanel/>;
    if (activeTab === "audit" && canReadAudit) return renderAudit();
    if (activeTab === "restricted") return <section className="pps-panel"><h2>Sin módulos habilitados</h2><p>Owner todavía no ha activado permisos para esta cuenta.</p></section>;
    return <section className="pps-panel"><h2>Acceso no disponible</h2><p>El módulo no está habilitado para esta cuenta.</p></section>;
  };

  return (
    <div className="pps-admin-shell">
      <aside className="pps-admin-sidebar">
        <div className="pps-admin-brand"><span className="pps-admin-monogram" aria-hidden="true">P</span><div><strong>P.P.S.</strong><small>PROMOCIÓN 2027</small></div></div>
        <div className="pps-sidebar-caption">PLATAFORMA DE GESTIÓN</div>
        <nav className="pps-admin-nav" aria-label="Navegación administrativa">
          {visibleNavItems.map((item) => (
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
          <div className="pps-topbar-right">{isCoowner && <button type="button" className="pps-secondary-button" onClick={reopenTutorial}>Ayuda / Tutorial</button>}<span className="pps-sync-indicator" title="Momento de la última consulta a Supabase">{lastQueriedAt ? "Consultado " + new Intl.DateTimeFormat("es-PA", { hour: "2-digit", minute: "2-digit" }).format(lastQueriedAt) : "Sin consultar"}</span><button type="button" onClick={() => { refreshAll(); loadParticipantsPage(); }} disabled={loading || participantLoading}><Glyph name="refresh" size={15}/> Actualizar</button></div>
        </header>

        <div className="pps-admin-content">
          <div className="pps-page-heading"><div><span className="pps-overline">{info[0]}</span><h1>{info[1]}</h1><p>{info[2]}</p></div><div className="pps-heading-date"><Glyph name="calendar" size={15}/>{dateLabel(new Date().toISOString())}</div></div>
          {notice && <div className={"pps-notice is-" + notice.kind} role="status"><span>{notice.kind === "error" ? "Revisa esta acción" : "Operación registrada"}</span><p>{notice.message}</p><button type="button" aria-label="Cerrar aviso" onClick={() => setNotice(null)}><Glyph name="close" size={15}/></button></div>}
          <div className="pps-admin-module-view" key={activeTab}>{renderCurrent()}</div>
        </div>
        <footer className="pps-admin-footer"><span>P.P.S. · PROMOCIÓN 2027</span><span>Los permisos se validan desde Supabase · {roleLabel}</span></footer>
      </div>

      {isCoowner && tutorialOpen && (
        <div className="pps-modal-backdrop pps-tutorial-backdrop" role="presentation">
          <section className="pps-modal pps-tutorial-modal" role="dialog" aria-modal="true" aria-labelledby="pps-coowner-tutorial-title">
            <div className="pps-modal-heading">
              <div><span className="pps-overline">GUÍA DE INICIO · CO-OWNER</span><h2 id="pps-coowner-tutorial-title">{tutorialSteps[tutorialStep].title}</h2></div>
              <button type="button" aria-label="Cerrar tutorial" onClick={() => closeTutorial(false)}><Glyph name="close"/></button>
            </div>
            <p>{tutorialSteps[tutorialStep].text}</p>
            <div className="pps-tutorial-progress" aria-label={`Paso ${tutorialStep + 1} de ${tutorialSteps.length}`}>
              {tutorialSteps.map((step, index) => <i key={step.title} className={index <= tutorialStep ? "is-active" : ""}/>)}
            </div>
            <div className="pps-tutorial-actions">
              <button type="button" className="pps-secondary-button" onClick={() => { setActiveTab(tutorialSteps[tutorialStep].tab); closeTutorial(false); }}>Ir a esta sección</button>
              <div>
                {tutorialStep > 0 && <button type="button" className="pps-secondary-button" onClick={() => setTutorialStep((step) => step - 1)}>Atrás</button>}
                {tutorialStep < tutorialSteps.length - 1
                  ? <button type="button" className="pps-primary-button" onClick={() => setTutorialStep((step) => step + 1)}>Siguiente</button>
                  : <button type="button" className="pps-primary-button" onClick={() => closeTutorial(true)}>Finalizar tutorial</button>}
              </div>
            </div>
            <p className="pps-tutorial-foot">Puedes volver a abrir esta guía desde Ayuda / Tutorial. Las acciones de aprobación, publicación y revisión de votos requieren Owner.</p>
          </section>
        </div>
      )}
      {pendingImportRows && (
        <div className="pps-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setPendingImportRows(null)}>
          <section className="pps-modal pps-import-preview-modal" role="dialog" aria-modal="true" aria-labelledby="pps-import-preview-title">
            <div className="pps-modal-heading">
              <div><span className="pps-overline">IMPORTACIÓN SEGURA</span><h2 id="pps-import-preview-title">Vista previa de participantes</h2></div>
              <button type="button" aria-label="Cancelar vista previa" data-modal-initial-focus onClick={() => setPendingImportRows(null)}><Glyph name="close"/></button>
            </div>
            <p>Se añadirán {moneylessNumber(pendingImportRows.length)} registros nuevos. No se sobrescriben participantes existentes. Comprueba grado y grupo antes de continuar.</p>
            <div className="pps-import-preview-table-wrap">
              <table className="pps-data-table">
                <thead><tr><th>Participante</th><th>Grado</th><th>Grupo</th><th>Correo</th></tr></thead>
                <tbody>
                  {pendingImportRows.slice(0, 10).map((row, index) => (
                    <tr key={row.email + index}>
                      <td>{participantFullName(row)}</td><td>{row.academic_year}</td><td>{row.group_name}</td><td>{row.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pendingImportRows.length > 10 && <small>Se muestran las primeras 10 filas; el archivo completo contiene {moneylessNumber(pendingImportRows.length)} registros.</small>}
            <div className="pps-modal-actions">
              <button type="button" className="pps-secondary-button" onClick={() => setPendingImportRows(null)} disabled={busy}>Cancelar</button>
              <button type="button" className="pps-primary-button" onClick={confirmImportParticipants} disabled={busy}>{busy ? "Importando…" : "Confirmar importación"}</button>
            </div>
          </section>
        </div>
      )}
      {participantEditor && <div className="pps-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setParticipantEditor(null)}><section className="pps-modal" role="dialog" aria-modal="true" aria-labelledby="pps-participant-edit-title"><div className="pps-modal-heading"><div><span className="pps-overline">EDICIÓN DE REGISTRO</span><h2 id="pps-participant-edit-title">Modificar participante</h2></div><button type="button" aria-label="Cerrar edición de participante" data-modal-initial-focus onClick={() => setParticipantEditor(null)}><Glyph name="close"/></button></div><p className="pps-edit-vote-note">Los campos de identidad autenticada, correo, roles e historial de votos están protegidos y no se editan desde este formulario.</p><form className="pps-form-grid" onSubmit={saveParticipant}>
        <label>Primer nombre<input required maxLength={70} value={participantEditor.first_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, first_name: event.target.value })}/></label>
        <label>Segundo nombre<input maxLength={70} value={participantEditor.second_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, second_name: event.target.value })}/></label>
        <label>Primer apellido<input required maxLength={70} value={participantEditor.last_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, last_name: event.target.value })}/></label>
        <label>Segundo apellido<input maxLength={70} value={participantEditor.second_last_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, second_last_name: event.target.value })}/></label>
        <label>Correo vinculado<input type="email" value={participantEditor.email || ""} readOnly aria-readonly="true"/></label>
        <label>Grado / año<select required value={participantEditor.academic_year || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, academic_year: event.target.value })}>{participantEditor.academic_year && participantEditor.academic_year !== "12°" && <option value={participantEditor.academic_year}>Valor histórico: {participantEditor.academic_year}</option>}<option value="12°">12°</option></select></label>
        <label>Grupo<select required value={participantEditor.group_name || ""} onChange={(event) => setParticipantEditor({ ...participantEditor, group_name: event.target.value })}><option value="">Selecciona un grupo</option>{STUDENT_GROUPS.map((group) => <option value={group} key={group}>{group}</option>)}</select></label>
        {hasPermission("participants:activate") && <label className="pps-toggle-field"><input type="checkbox" checked={participantEditor.is_active} onChange={(event) => setParticipantEditor({ ...participantEditor, is_active: event.target.checked })}/> Participante activo y habilitado</label>}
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
                {proposalEditor.category === "prenda" && hasPermission("proposals:images:upload") && (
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
