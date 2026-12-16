import test from "node:test";
import assert from "node:assert/strict";
import { filterRowsByPostgrestParams } from "../e2e/helpers/mock-supabase.js";

test("the Supabase mock honours an equality filter before maybeSingle queries", () => {
  const ownerId = "owner-1";
  const rows = [
    { id: "linked", user_id: ownerId },
    { id: "unlinked-1", user_id: null },
    { id: "unlinked-2", user_id: null },
    { id: "other-user", user_id: "student-1" },
  ];
  const url = new URL("http://mock/rest/v1/participants?select=id%2Cuser_id&user_id=eq.owner-1");

  assert.deepEqual(filterRowsByPostgrestParams(rows, url), [rows[0]]);
});

test("the Supabase mock honours IN and null filters used by relationship queries", () => {
  const rows = [
    { id: "a", user_id: "owner-1" },
    { id: "b", user_id: "student-1" },
    { id: "c", user_id: null },
  ];

  const inUrl = new URL("http://mock/rest/v1/participants?select=id&user_id=in.(owner-1,student-1)");
  const nullUrl = new URL("http://mock/rest/v1/participants?select=id&user_id=is.null");
  const notNullUrl = new URL("http://mock/rest/v1/participants?select=id&user_id=not.is.null");

  assert.deepEqual(filterRowsByPostgrestParams(rows, inUrl), [rows[0], rows[1]]);
  assert.deepEqual(filterRowsByPostgrestParams(rows, nullUrl), [rows[2]]);
  assert.deepEqual(filterRowsByPostgrestParams(rows, notNullUrl), [rows[0], rows[1]]);
});
