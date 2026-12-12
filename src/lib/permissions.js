export const STUDENT_GROUPS = Object.freeze([
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "Ñ", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y",
]);

// Single UI capability map. Supabase remains the enforcement boundary.
export const ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze([
    "admin:access",
    "participants:read",
    "participants:create",
    "participants:manage",
    "participants:group:update",
    "admin_invites:create",
    "admin_invites:create_coowner",
    "proposals:create",
    "proposals:manage_all",
    "proposals:review",
    "voting:manage",
    "votes:review",
    "results:manage",
    "platform:manage",
  ]),
  coowner: Object.freeze([
    "admin:access",
    "participants:read",
    "participants:create",
    "participants:group:update",
    "admin_invites:create",
    "proposals:create",
    "proposals:manage_own",
    "proposals:submit_review",
  ]),
  admin: Object.freeze([
    "admin:access",
    "participants:read",
    "participants:group:update",
    "proposals:create",
    "proposals:manage_own",
    "proposals:submit_review",
  ]),
  student: Object.freeze([
    "profile:edit",
    "proposals:read_open",
    "votes:create",
    "results:read",
  ]),
});

export function hasPermission(role, permission) {
  return ROLE_PERMISSIONS[role]?.includes(permission) === true;
}

export function isStaffRole(role) {
  return ["owner", "coowner", "admin"].includes(role);
}

export function canEditOwnDraft(role, proposal, userId) {
  if (!proposal || !userId) return false;
  if (hasPermission(role, "proposals:manage_all")) return true;
  return hasPermission(role, "proposals:manage_own")
    && proposal.created_by === userId
    && proposal.status === "draft";
}

export function canUpdateParticipantGroup(role) {
  return hasPermission(role, "participants:group:update");
}

export function normalizeStudentGroup(value) {
  const group = String(value ?? "").trim().toLocaleUpperCase("es");
  return STUDENT_GROUPS.includes(group) ? group : "";
}
