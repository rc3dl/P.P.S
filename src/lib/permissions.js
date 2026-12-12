export const ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze([
    "participants:read",
    "participants:create",
    "participants:update:any",
    "participants:activate",
    "participants:delete",
    "proposals:create",
    "proposals:update:any",
    "proposals:review",
    "proposals:publish",
    "voting:review",
    "results:manage",
    "roles:manage",
    "invites:manage",
    "audit:read",
  ]),
  coowner: Object.freeze([
    "participants:read",
    "participants:create",
    "participants:update:operational",
    "proposals:create",
    "proposals:update:own",
    "proposals:submit",
    "invites:create:admin",
  ]),
  admin: Object.freeze([
    "participants:read",
    "participants:create",
    "participants:update:operational",
    "proposals:create",
    "proposals:update:own",
    "proposals:submit",
  ]),
  student: Object.freeze([
    "profile:read:own",
    "profile:update:own",
    "votes:create",
  ]),
});

export function can(role, capability) {
  return ROLE_PERMISSIONS[role]?.includes(capability) ?? false;
}

export function canEditParticipant(role, field) {
  if (role === "owner") {
    return [
      "first_name", "second_name", "last_name", "second_last_name",
      "academic_year", "group_name", "is_active",
    ].includes(field);
  }
  if (role === "coowner" || role === "admin") {
    return [
      "first_name", "second_name", "last_name", "second_last_name",
      "academic_year", "group_name",
    ].includes(field);
  }
  return false;
}
