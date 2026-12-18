// SOLO DESARROLLO. Cliente falso con datos sintéticos para verificar pantallas con sesión.
// Se carga únicamente con `import.meta.env.DEV` y `?preview=<modo>`; no entra en `dist/`.
// Todos los nombres son inventados. Nada se envía a la red.
import { STAFF_PERMISSION_KEYS } from "../lib/permissions.js";

const iso = (days, hours = 0) => new Date(Date.now() + days * 864e5 + hours * 36e5).toISOString();

const proposals = [
  { id: "p1", title: "Chaqueta marino con laurel bordado", description: "Chaqueta de algodón marino con el laurel de la insignia bordado en el pecho y el 2027 en la manga.", category: "prenda", image_url: null, status: "open", starts_at: iso(-3), ends_at: iso(9), results_published: false, created_by: "u-admin", created_at: iso(-4), updated_at: iso(-3) },
  { id: "p2", title: "Camiseta amarilla “Llama 2027”", description: "Camiseta amarilla con la llama de la antorcha en el centro y el lema en la espalda.", category: "prenda", image_url: null, status: "open", starts_at: iso(-2), ends_at: null, results_published: false, created_by: "u-admin", created_at: iso(-3), updated_at: iso(-2) },
  { id: "p3", title: "Sudadera gris jaspe", description: "Sudadera sencilla con el escudo pequeño al costado.", category: "prenda", image_url: null, status: "closed", starts_at: iso(-20), ends_at: iso(-10), results_published: true, created_by: "u-admin", created_at: iso(-22), updated_at: iso(-9) },
  { id: "p4", title: "Promoción Antorcha", description: "Un nombre que honra la llama de la insignia.", category: "nombre", image_url: null, status: "open", starts_at: iso(-1), ends_at: iso(14), results_published: false, created_by: "u-admin", created_at: iso(-2), updated_at: iso(-1) },
  { id: "p5", title: "Generación Hormiga Roja", description: "Trabajo en equipo como seña de identidad.", category: "nombre", image_url: null, status: "closed", starts_at: iso(-30), ends_at: iso(-15), results_published: true, created_by: "u-admin", created_at: iso(-31), updated_at: iso(-14) },
  { id: "p6", title: "Mural de la promoción en el patio", description: "Pintar entre todos un mural con la llama y el 2027.", category: "libre", image_url: null, status: "open", starts_at: iso(-1), ends_at: iso(20), results_published: false, created_by: "u-admin", created_at: iso(-2), updated_at: iso(-1) },
];
const options = proposals.map((p, i) => ({ id: `o${i + 1}`, proposal_id: p.id, label: p.title, description: null, sort_order: 1 }));
const tallies = [
  { proposal_id: "p3", option_id: "o3", vote_count: 38, updated_at: iso(-9) },
  { proposal_id: "p5", option_id: "o5", vote_count: 61, updated_at: iso(-14) },
];

const groups = "ABCDEFGHIJKLMNÑOPQRSTUVWXY".split("");
const firstNames = ["Ana", "Luis", "María", "Carlos", "Sofía", "Diego", "Lucía", "Mateo", "Valentina", "Andrés", "Camila", "Julián"];
const participants = firstNames.map((name, i) => ({
  id: `pt${i + 1}`, email: `estudiante${i + 1}@ejemplo.invalid`, first_name: name, second_name: "Demo", last_name: "Estudiante",
  second_last_name: "Prueba", academic_year: "12", group_name: groups[(i * 2) % groups.length], user_id: `u-s${i + 1}`,
  is_active: i !== 7, created_at: iso(-12 + i),
}));

const buildState = (mode) => {
  const base = { roles: [], participant: null, user: null, votes: [], role: null };
  if (mode === "visitante") return base;
  const user = { id: "u-demo", email: "estudiante.demo@ejemplo.invalid" };
  if (mode === "admin") return { ...base, user: { id: "u-owner", email: "equipo.demo@ejemplo.invalid" }, role: "owner" };
  if (mode === "nuevo") return { ...base, user, role: "student" };
  const participant = { id: "pt-demo", user_id: "u-demo", first_name: "Estudiante", second_name: "Demo", last_name: "Prueba", second_last_name: "Ficticio", group_name: "Ñ", is_active: mode !== "inactivo" };
  const votes = mode === "votante" ? [
    { proposal_id: "p3", option_id: "o3", status: "approved", user_id: user.id },
    { proposal_id: "p2", option_id: "o2", status: "pending", user_id: user.id },
  ] : [];
  return { ...base, user, role: "student", participant, votes };
};

export function createPreviewClient(mode) {
  const state = buildState(mode);
  const adminVotes = Array.from({ length: 30 }, (_, i) => ({
    id: `v${i}`, proposal_id: ["p1", "p2", "p4", "p6"][i % 4], option_id: `o${[1, 2, 4, 6][i % 4]}`, user_id: `u-s${(i % 12) + 1}`,
    status: ["approved", "pending", "approved", "rejected"][i % 4], comment: i % 3 === 0 ? "Me gusta el diseño." : null,
    reviewed_at: null, reviewed_by: null, created_at: iso(-i / 4),
  }));
  const tables = {
    voting_proposals: proposals,
    voting_options: options,
    vote_tallies: tallies,
    votes: mode === "admin" ? adminVotes : state.votes,
    participants: mode === "admin" ? participants : state.participant ? [state.participant] : [],
    user_roles: state.role ? [{ user_id: state.user?.id, role: state.role }] : [],
    admin_invites: [{ id: "i1", email: "coowner.demo@ejemplo.invalid", role: "coowner", created_by: "u-owner", created_at: iso(-5), claimed_by: "u-co", claimed_at: iso(-4) }],
    admin_audit_log: [{ id: "a1", actor_id: "u-owner", action: "INSERT", table_name: "voting_proposals", record_id: "p1", record_data: {}, created_at: iso(-3) }],
  };

  const query = (table) => {
    let rows = [...(tables[table] ?? [])];
    let count = null; let head = false; let single = false;
    const result = () => ({
      data: head ? null : single ? (rows[0] ?? null) : rows,
      error: null,
      count: count === "exact" ? rows.length : null,
    });
    const builder = {
      select(_cols, options = {}) { count = options.count ?? null; head = Boolean(options.head); return builder; },
      eq(field, value) { rows = rows.filter((row) => row[field] === value); return builder; },
      in(field, values) { rows = rows.filter((row) => values.includes(row[field])); return builder; },
      order(field, { ascending = true } = {}) { rows.sort((a, b) => (a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0) * (ascending ? 1 : -1)); return builder; },
      limit(n) { rows = rows.slice(0, n); return builder; },
      range(from, to) { rows = rows.slice(from, to + 1); return builder; },
      maybeSingle() { single = true; return builder; },
      single() { single = true; return builder; },
      insert(payload) { (tables[table] ??= []).push(...[].concat(payload)); rows = []; return builder; },
      update() { return builder; },
      delete() { return builder; },
      neq(field, value) { rows = rows.filter((row) => row[field] !== value); return builder; },
      is(field, value) { rows = rows.filter((row) => (row[field] ?? null) === value); return builder; },
      gt() { return builder; }, gte() { return builder; }, lt() { return builder; }, lte() { return builder; },
      not() { return builder; }, or() { return builder; }, ilike() { return builder; }, filter() { return builder; }, match() { return builder; },
      then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
    };
    return builder;
  };

  const rpc = async (name, args = {}) => {
    switch (name) {
      case "get_my_permissions":
        return { data: state.role === "owner" ? [...STAFF_PERMISSION_KEYS, "permissions:manage", "roles:manage:owner"] : [], error: null };
      case "admin_list_participants":
        return { data: { items: participants, total_count: participants.length }, error: null };
      case "admin_vote_dashboard_summary":
        return { data: {
          total_count: 30, approved_count: 15, pending_count: 8, rejected_count: 7,
          approved_user_ids: participants.slice(0, 9).map((p) => p.user_id),
          approved_by_proposal: [{ proposal_id: "p1", vote_count: 6 }, { proposal_id: "p2", vote_count: 4 }, { proposal_id: "p4", vote_count: 5 }],
          weekly_approved: [-6, -5, -4, -3, -2, -1, 0].map((d, i) => ({ day: new Date(Date.now() + d * 864e5).toISOString().slice(0, 10), count: [1, 3, 2, 4, 2, 5, 3][i] })),
        }, error: null };
      case "register_student_participant":
        state.participant = { id: "pt-demo", first_name: args.p_first_name, second_name: args.p_second_name, last_name: args.p_last_name, second_last_name: args.p_second_last_name, group_name: args.p_group_name, is_active: true };
        return { data: state.participant, error: null };
      case "owner_list_staff_roles": case "owner_list_staff_permissions": case "find_existing_participant_emails":
        return { data: [], error: null };
      default:
        return { data: null, error: null };
    }
  };

  const session = state.user ? { user: state.user } : null;
  return {
    from: query,
    rpc,
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => { window.location.search = "?preview=visitante"; return { error: null }; },
      signInWithOAuth: async () => ({ error: new Error("Modo de vista previa: no hay autenticación real.") }),
      signInWithOtp: async () => ({ error: null }),
      verifyOtp: async () => ({ error: new Error("Modo de vista previa: no hay autenticación real.") }),
    },
    storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: "" } }), upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) },
  };
}
