import test from "node:test";
import assert from "node:assert/strict";
import {
  ROLE_PERMISSIONS,
  canEditOwnDraft,
  canUpdateParticipantGroup,
  hasPermission,
  normalizeStudentGroup,
  STUDENT_GROUPS,
} from "../../src/lib/permissions.js";

test("Owner retains complete administrative capabilities", () => {
  for (const capability of [
    "participants:create", "participants:manage", "participants:group:update",
    "admin_invites:create", "admin_invites:create_coowner",
    "proposals:create", "proposals:manage_all", "proposals:review",
    "voting:manage", "votes:review", "results:manage", "platform:manage",
  ]) {
    assert.equal(hasPermission("owner", capability), true, capability);
  }
});

test("Co-owner keeps operational permissions without Owner-only controls", () => {
  assert.equal(hasPermission("coowner", "participants:create"), true);
  assert.equal(hasPermission("coowner", "participants:group:update"), true);
  assert.equal(hasPermission("coowner", "admin_invites:create"), true);
  assert.equal(hasPermission("coowner", "admin_invites:create_coowner"), false);
  assert.equal(hasPermission("coowner", "proposals:submit_review"), true);
  assert.equal(hasPermission("coowner", "proposals:review"), false);
  assert.equal(hasPermission("coowner", "voting:manage"), false);
  assert.equal(hasPermission("coowner", "platform:manage"), false);
});

test("Admin can correct groups and manage proposal drafts, but not the roster, roles or voting", () => {
  assert.equal(canUpdateParticipantGroup("admin"), true);
  assert.equal(hasPermission("admin", "participants:create"), false);
  assert.equal(hasPermission("admin", "participants:manage"), false);
  assert.equal(hasPermission("admin", "admin_invites:create"), false);
  assert.equal(hasPermission("admin", "proposals:create"), true);
  assert.equal(hasPermission("admin", "proposals:manage_own"), true);
  assert.equal(hasPermission("admin", "proposals:submit_review"), true);
  assert.equal(hasPermission("admin", "proposals:review"), false);
  assert.equal(hasPermission("admin", "voting:manage"), false);
  assert.equal(hasPermission("admin", "votes:review"), false);
  assert.equal(hasPermission("admin", "results:manage"), false);
});

test("Student can edit a profile, but has no administrative capabilities", () => {
  assert.equal(hasPermission("student", "profile:edit"), true);
  assert.equal(hasPermission("student", "proposals:read_open"), true);
  assert.equal(hasPermission("student", "participants:group:update"), false);
  assert.equal(hasPermission("student", "proposals:create"), false);
  assert.equal(hasPermission("student", "voting:manage"), false);
  assert.equal(hasPermission("student", "admin_invites:create"), false);
});

test("admin navigation is derived from the centralized role capabilities", () => {
  for (const role of ["owner", "coowner", "admin"]) {
    assert.equal(hasPermission(role, "admin:access"), true);
    assert.equal(hasPermission(role, "participants:read"), true);
    assert.equal(hasPermission(role, "proposals:create"), true);
  }
  assert.equal(hasPermission("owner", "voting:manage"), true);
  assert.equal(hasPermission("coowner", "voting:manage"), false);
  assert.equal(hasPermission("admin", "voting:manage"), false);
  assert.equal(hasPermission("owner", "platform:manage"), true);
  assert.equal(hasPermission("coowner", "platform:manage"), false);
  assert.equal(hasPermission("admin", "platform:manage"), false);
  assert.equal(hasPermission("owner", "admin_invites:create"), true);
  assert.equal(hasPermission("coowner", "admin_invites:create"), true);
  assert.equal(hasPermission("admin", "admin_invites:create"), false);
});

test("official groups are restricted to A-Y including Ñ", () => {
  assert.equal(STUDENT_GROUPS.length, 26);
  assert.deepEqual(STUDENT_GROUPS, [
    "A","B","C","D","E","F","G","H","I","J","K","L","M",
    "N","Ñ","O","P","Q","R","S","T","U","V","W","X","Y",
  ]);
  assert.equal(normalizeStudentGroup(" ñ "), "Ñ");
  assert.equal(normalizeStudentGroup("12° N"), "");
  assert.equal(normalizeStudentGroup("AA"), "");
  assert.equal(normalizeStudentGroup("Z"), "");
});

test("only an author may edit their own draft; Owner retains oversight", () => {
  const ownDraft = { created_by: "user-a", status: "draft" };
  const otherDraft = { created_by: "user-b", status: "draft" };
  const queued = { created_by: "user-a", status: "pending_review" };
  assert.equal(canEditOwnDraft("admin", ownDraft, "user-a"), true);
  assert.equal(canEditOwnDraft("coowner", ownDraft, "user-a"), true);
  assert.equal(canEditOwnDraft("admin", otherDraft, "user-a"), false);
  assert.equal(canEditOwnDraft("admin", queued, "user-a"), false);
  assert.equal(canEditOwnDraft("owner", queued, "user-a"), true);
  assert.equal(canEditOwnDraft("student", ownDraft, "user-a"), false);
});

test("role capability definitions are immutable", () => {
  assert.equal(Object.isFrozen(ROLE_PERMISSIONS), true);
  assert.equal(Object.isFrozen(ROLE_PERMISSIONS.admin), true);
});
