import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../../src/styles.css", import.meta.url), "utf8");

test("application stylesheet defines every keyframe name exactly once", () => {
  const names = [...css.matchAll(/@keyframes\\s+([\\w-]+)/g)].map((match) => match[1]);
  const duplicates = [...new Set(names)].filter((name) => names.filter((item) => item === name).length > 1);
  assert.deepEqual(duplicates, [], "Duplicate keyframes silently replace earlier definitions in the cascade.");
});

test("application stylesheet avoids high-risk animation shortcuts", () => {
  assert.doesNotMatch(css, /transition\\s*:\\s*all\\b/i);
  assert.doesNotMatch(css, /\\bscale\\(\\s*0(?:\\.0+)?\\s*\\)/i);
  assert.doesNotMatch(css, /\\bease-in\\b(?!-out)/i);
});
