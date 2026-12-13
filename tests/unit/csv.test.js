import test from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "../../src/lib/csv.js";

test("CSV cells quote and escape embedded quotes", () => {
  assert.equal(csvCell('Ana "P.P.S."'), '"Ana ""P.P.S."""');
});

test("CSV cells neutralize spreadsheet formulas after whitespace", () => {
  assert.equal(csvCell("=1+1"), '"\'=1+1"');
  assert.equal(csvCell("  +SUM(A1:A2)"), '"\'  +SUM(A1:A2)"');
  assert.equal(csvCell("-2+3"), '"\'-2+3"');
  assert.equal(csvCell("@SUM(A1)"), '"\'@SUM(A1)"');
});

test("CSV cells preserve harmless text and Unicode", () => {
  assert.equal(csvCell("Niña Ñandú"), '"Niña Ñandú"');
  assert.equal(csvCell("12°"), '"12°"');
});
