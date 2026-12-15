import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const cssPaths = [
  "../../src/styles.css",
  "../../src/admin/AdminDashboard.css",
  "../../src/admin/OwnerPermissionsPanel.css",
];
const css = (await Promise.all(
  cssPaths.map((file) => readFile(new URL(file, import.meta.url), "utf8")),
)).join("\n");

test("application stylesheets define every keyframe name exactly once", () => {
  const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((match) => match[1]);
  const duplicates = [...new Set(names)].filter((name) => names.filter((item) => item === name).length > 1);
  assert.deepEqual(duplicates, [], "Duplicate keyframes silently replace earlier definitions in the cascade.");
});

test("application stylesheets avoid high-risk animation shortcuts", () => {
  assert.doesNotMatch(css, /transition\s*:\s*all\b/i);
  assert.doesNotMatch(css, /\bscale\(\s*0(?:\.0+)?\s*\)/i);
  assert.doesNotMatch(css, /\bease-in\b(?!-out)/i);
});

test("application stylesheets do not ship orphaned landing-template keyframes", () => {
  const orphaned = ["rise", "fadeIn", "orbitDrift", "ringTurn", "cardShimmer", "softFloat", "backgroundPan"];
  for (const name of orphaned) {
    const keyframe = new RegExp(`@keyframes\\s+${name}\\b`);
    const reference = new RegExp(`animation(?:-name)?\\s*:[^;{}]*\\b${name}\\b`);
    assert.doesNotMatch(css, keyframe, `Orphaned keyframe ${name} should not remain.`);
    assert.doesNotMatch(css, reference, `Orphaned animation reference ${name} should not remain.`);
  }
});


test("application stylesheets do not retain empty motion override rules", () => {
  const selectors = [".art-orbit", ".orbit-two", ".access-card-mark"];
  for (const selector of selectors) {
    const escaped = selector.replace(".", "\\\\.");
    assert.doesNotMatch(css, new RegExp(`${escaped}\\\\s*\\\\{\\\\s*\\\\}`), `Empty override ${selector} should not remain.`);
  }
});
