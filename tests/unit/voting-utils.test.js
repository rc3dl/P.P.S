import test from "node:test";
import assert from "node:assert/strict";
import { buildPublishedResults } from "../../src/lib/voting-utils.js";

test("buildPublishedResults joins options and tallies by their stable IDs", () => {
  const result = buildPublishedResults(
    [{ id: "p1", title: "Prenda" }, { id: "p2", title: "Nombre" }],
    [
      { id: "o1", proposal_id: "p1", label: "A" },
      { id: "o2", proposal_id: "p1", label: "B" },
      { id: "o3", proposal_id: "p2", label: "C" },
    ],
    [
      { option_id: "o1", vote_count: 4 },
      { option_id: "o3", vote_count: "2" },
    ],
  );

  assert.deepEqual(result.map((item) => item.totalVotes), [4, 2]);
  assert.deepEqual(result[0].options.map((item) => item.votes), [4, 0]);
  assert.deepEqual(result[1].options.map((item) => item.votes), [2]);
});

test("buildPublishedResults returns zero totals for empty and unmatched data", () => {
  assert.deepEqual(buildPublishedResults([], [], []), []);
  const [result] = buildPublishedResults(
    [{ id: "p1" }],
    [{ id: "o1", proposal_id: "p1" }],
    [{ option_id: "other", vote_count: 99 }],
  );
  assert.equal(result.totalVotes, 0);
  assert.equal(result.options[0].votes, 0);
});

test("buildPublishedResults treats malformed or negative tally values as zero", () => {
  const [result] = buildPublishedResults(
    [{ id: "p1" }],
    [{ id: "o1", proposal_id: "p1" }],
    [{ option_id: "o1", vote_count: "not-a-number" }],
  );
  assert.equal(result.totalVotes, 0);
});
