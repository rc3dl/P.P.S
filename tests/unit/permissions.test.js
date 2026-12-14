import test from "node:test";
import assert from "node:assert/strict";
import {
  STAFF_PERMISSION_GROUPS,
  STAFF_PERMISSION_KEYS,
  ROLE_PERMISSIONS,
  can,
  canEditParticipant,
  defaultPermissionsForRole,
} from "../../src/lib/permissions.js";

test("staff permission catalog is complete, unique and grouped", () => {
  const grouped = STAFF_PERMISSION_GROUPS.flatMap((group) => group.permissions);
  const keys = grouped.map((permission) => permission.key);
  assert.ok(keys.length >= 35, "The matrix must cover the complete staff capability set.");
  assert.deepEqual(STAFF_PERMISSION_KEYS, keys);
  assert.equal(new Set(keys).size, keys.length, "Permission keys must not be duplicated.");
  assert.ok(STAFF_PERMISSION_GROUPS.some((group) => group.id === "participants" &&
    group.permissions.some((permission) => permission.key === "participants:update:any")));
  assert.ok(STAFF_PERMISSION_GROUPS.some((group) => group.id === "voting" &&
    group.permissions.some((permission) => permission.key === "voting:review")));
  assert.ok(STAFF_PERMISSION_GROUPS.some((group) => group.id === "voting" &&
    group.permissions.some((permission) => permission.key === "voting:export")));
  assert.ok(STAFF_PERMISSION_GROUPS.some((group) => group.id === "audit" &&
    group.permissions.some((permission) => permission.key === "audit:export")));
  assert.ok(STAFF_PERMISSION_GROUPS.some((group) => group.id === "team" &&
    group.permissions.some((permission) => permission.key === "roles:manage")));
});

test("Owner capabilities are complete and cannot be delegated to staff", () => {
  assert.ok(STAFF_PERMISSION_KEYS.every((permission) => can("owner", permission, [])));
  assert.equal(can("owner", "permissions:manage", []), true);
  assert.equal(STAFF_PERMISSION_KEYS.includes("permissions:manage"), false);
  assert.equal(can("coowner", "permissions:manage", [...STAFF_PERMISSION_KEYS]), false);
  assert.equal(can("admin", "roles:manage:owner", [...STAFF_PERMISSION_KEYS]), false);
});

test("effective permission overrides are exact and fail closed", () => {
  assert.equal(can("coowner", "participants:read", ["participants:read"]), true);
  assert.equal(can("coowner", "participants:delete", ["participants:read"]), false);
  assert.equal(can("admin", "voting:review", []), false);
  assert.equal(can("admin", "voting:review", null), ROLE_PERMISSIONS.admin.includes("voting:review"));
});

test("role defaults match their documented baseline", () => {
  assert.deepEqual(defaultPermissionsForRole("coowner"), ROLE_PERMISSIONS.coowner);
  assert.deepEqual(defaultPermissionsForRole("admin"), ROLE_PERMISSIONS.admin);
  assert.ok(ROLE_PERMISSIONS.coowner.includes("invites:create:admin"));
  assert.equal(ROLE_PERMISSIONS.admin.includes("invites:create:admin"), false);
  assert.equal(ROLE_PERMISSIONS.coowner.includes("proposals:update:any"), false);
  assert.equal(ROLE_PERMISSIONS.admin.includes("participants:update:any"), false);
});

test("participant edits distinguish operational, global and activation capabilities", () => {
  assert.equal(canEditParticipant("admin", "group_name", ["participants:update:operational"]), true);
  assert.equal(canEditParticipant("admin", "group_name", ["participants:update:any"]), true);
  assert.equal(canEditParticipant("admin", "group_name", []), false);
  assert.equal(canEditParticipant("coowner", "is_active", ["participants:update:operational"]), false);
  assert.equal(canEditParticipant("coowner", "is_active", ["participants:activate"]), true);
  assert.equal(canEditParticipant("owner", "is_active", []), true);
});
