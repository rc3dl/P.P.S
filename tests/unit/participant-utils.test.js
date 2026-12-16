import test from "node:test";
import assert from "node:assert/strict";
import {
  STUDENT_GROUPS,
  GROUP_INDEX,
  normaliseGroup,
  normaliseAcademicYear,
  academicYearFromLegacyGroup,
  compareParticipants,
} from "../../src/lib/participant-utils.js";
import { can, canEditParticipant } from "../../src/lib/permissions.js";

test("institutional groups include Ñ exactly between N and O", () => {
  assert.equal(STUDENT_GROUPS.length, 26);
  assert.equal(GROUP_INDEX.get("N") + 1, GROUP_INDEX.get("Ñ"));
  assert.equal(GROUP_INDEX.get("Ñ") + 1, GROUP_INDEX.get("O"));
  assert.equal(normaliseGroup("ñ"), "Ñ");
});

test("legacy group values are recognized without changing unknown values", () => {
  assert.equal(normaliseGroup("12 ° A"), "A");
  assert.equal(normaliseGroup("12°Ñ"), "Ñ");
  assert.equal(normaliseGroup("12"), "");
  assert.equal(normaliseGroup("Z"), "");
  assert.equal(academicYearFromLegacyGroup("12 ° A"), "12°");
  assert.equal(academicYearFromLegacyGroup("12"), "12°");
  assert.equal(academicYearFromLegacyGroup("11 B"), "");
});

test("academic year normalizes only the value already established by the product", () => {
  assert.equal(normaliseAcademicYear("12"), "12°");
  assert.equal(normaliseAcademicYear(" 12 º "), "12°");
  assert.equal(normaliseAcademicYear("11"), "11");
  assert.equal(normaliseAcademicYear(""), "");
});

test("participant comparator orders by institutional group then full name in Spanish", () => {
  const rows = [
    { id: "4", group_name: "O", first_name: "Ana", last_name: "Zeta" },
    { id: "3", group_name: "Ñ", first_name: "Ana", last_name: "Zeta" },
    { id: "2", group_name: "N", first_name: "Zoe", last_name: "Mora" },
    { id: "1", group_name: "N", first_name: "Ana", last_name: "Mora" },
  ];
  assert.deepEqual(rows.sort(compareParticipants).map((row) => row.id), ["1", "2", "3", "4"]);
});

test("permissions distinguish delegated staff actions from Owner-only actions", () => {
  assert.equal(can("coowner", "proposals:create"), true);
  assert.equal(can("admin", "proposals:create"), true);
  assert.equal(can("coowner", "proposals:activate"), true);
  assert.equal(can("admin", "proposals:activate"), true);
  assert.equal(can("coowner", "voting:review"), false);
  assert.equal(can("admin", "proposals:publish"), false);
  assert.equal(canEditParticipant("coowner", "academic_year"), true);
  assert.equal(canEditParticipant("admin", "group_name"), true);
  assert.equal(canEditParticipant("admin", "is_active"), false);
  assert.equal(canEditParticipant("student", "group_name"), false);
});
