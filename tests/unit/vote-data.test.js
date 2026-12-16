import test from "node:test";
import assert from "node:assert/strict";
import { buildVoteDashboardSummary, fetchPagedRows } from "../../src/lib/vote-data.js";

test("buildVoteDashboardSummary normalises counts, aggregates proposal tallies and deduplicates users", () => {
  const summary = buildVoteDashboardSummary({
    total_count: "1200",
    pending_count: 100,
    approved_count: "900",
    rejected_count: 200,
    approved_user_ids: ["user-1", "user-2", "user-1", null, ""],
    approved_by_proposal: [
      { proposal_id: "p1", vote_count: "4" },
      { proposal_id: "p1", vote_count: 3 },
      { proposal_id: "p2", vote_count: 0 },
    ],
    weekly_approved: [
      { day: "2026-12-13", count: 12 },
      { day: "2026-12-13", count: "2" },
      { day: "invalid", count: 50 },
    ],
  });

  assert.equal(summary.totalCount, 1200);
  assert.equal(summary.approvedCount, 900);
  assert.equal(summary.pendingCount, 100);
  assert.equal(summary.rejectedCount, 200);
  assert.equal(summary.reviewedCount, 1100);
  assert.deepEqual(summary.approvedUserIds, ["user-1", "user-2"]);
  assert.deepEqual(summary.approvedByProposal, [
    { proposal_id: "p1", vote_count: 7 },
    { proposal_id: "p2", vote_count: 0 },
  ]);
  assert.deepEqual(summary.weeklyVotes, [{ day: "2026-12-13", count: 14 }]);
});

test("buildVoteDashboardSummary fails closed on invalid counts and malformed aggregates", () => {
  const summary = buildVoteDashboardSummary({
    total_count: -1,
    approved_count: "not-a-number",
    pending_count: 1.5,
    approved_user_ids: [123, null, {}],
    approved_by_proposal: [{ proposal_id: null, vote_count: 99 }],
    weekly_approved: [{ day: "2026-99-99", count: 10 }],
  });
  assert.equal(summary.totalCount, 0);
  assert.equal(summary.approvedCount, 0);
  assert.equal(summary.pendingCount, 0);
  assert.deepEqual(summary.approvedUserIds, []);
  assert.deepEqual(summary.approvedByProposal, []);
  assert.deepEqual(summary.weeklyVotes, []);
});

test("fetchPagedRows collects all bounded pages with limited concurrency", async () => {
  const calls = [];
  const source = Array.from({ length: 1201 }, (_, index) => ({ id: index + 1 }));
  const rows = await fetchPagedRows(async (offset, limit) => {
    calls.push({ offset, limit });
    return { data: source.slice(offset, offset + limit), error: null };
  }, source.length, 500, 2);

  assert.equal(rows.length, 1201);
  assert.deepEqual(calls, [
    { offset: 0, limit: 500 },
    { offset: 500, limit: 500 },
    { offset: 1000, limit: 201 },
  ]);
  assert.deepEqual(rows[1200], { id: 1201 });
});

test("fetchPagedRows rejects short pages, query errors and unsafe options", async () => {
  await assert.rejects(
    fetchPagedRows(async () => ({ data: [{ id: 1 }], error: null }), 2, 500, 2),
    /returned 1 rows; expected 2/,
  );
  await assert.rejects(
    fetchPagedRows(async () => ({ data: null, error: new Error("permission denied") }), 1),
    /permission denied/,
  );
  await assert.rejects(fetchPagedRows(async () => ({ data: [], error: null }), -1), /totalCount/);
  await assert.rejects(fetchPagedRows(async () => ({ data: [], error: null }), 0, 1001), /pageSize/);
});

