import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("Google Fonts does not late-swap the product typeface after the first layout", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const link = html.match(/<link[^>]+href="([^"]*fonts\.googleapis\.com\/css2[^"]*)"[^>]*>/);
  assert.ok(link, "index.html must keep the Google Fonts stylesheet");
  assert.match(link[1], /(?:\?|&)display=optional(?:&|$)/);
  assert.doesNotMatch(link[1], /display=swap/);
});
