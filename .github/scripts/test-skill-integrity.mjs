import test from "node:test";
import assert from "node:assert/strict";
import { compareFileManifests } from "./skill-integrity.mjs";

const baseline = [
  { path: "SKILL.md", bytes: 10, sha256: "a".repeat(64) },
  { path: "references/guide.md", bytes: 20, sha256: "b".repeat(64) }
];

test("accepts an exact pinned file manifest", () => {
  const result = compareFileManifests(baseline, structuredClone(baseline));
  assert.equal(result.ok, true);
  assert.equal(result.expected_count, 2);
  assert.equal(result.actual_count, 2);
});

test("rejects modified file hashes and sizes", () => {
  const changed = structuredClone(baseline);
  changed[0].sha256 = "c".repeat(64);
  changed[1].bytes = 21;
  const result = compareFileManifests(baseline, changed);
  assert.equal(result.ok, false);
  assert.deepEqual(result.changed, ["SKILL.md", "references/guide.md"]);
});

test("rejects missing and additional files", () => {
  const actual = [baseline[0], { path: "extra.md", bytes: 1, sha256: "d".repeat(64) }];
  const result = compareFileManifests(baseline, actual);
  assert.deepEqual(result.missing, ["references/guide.md"]);
  assert.deepEqual(result.extra, ["extra.md"]);
});

test("rejects unsafe paths, duplicate paths and symlinks", () => {
  const actual = [
    { path: "../escape", bytes: 1, sha256: "a".repeat(64) },
    { path: "C:/escape", bytes: 1, sha256: "a".repeat(64) },
    { path: "dup.md", bytes: 1, sha256: "a".repeat(64) },
    { path: "dup.md", bytes: 1, sha256: "a".repeat(64) },
    { path: "link", bytes: 0, sha256: "a".repeat(64), type: "symlink" }
  ];
  const result = compareFileManifests([], actual);
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 5);
});

test("rejects malformed manifest records", () => {
  const result = compareFileManifests([{ path: "bad.md", bytes: -1, sha256: "nope" }], []);
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /invalid file record/);
});
