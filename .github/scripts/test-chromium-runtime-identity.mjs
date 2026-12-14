import test from "node:test";
import assert from "node:assert/strict";
import { parseInstalledChromiumVersion } from "./chromium-runtime-identity.mjs";

test("parses the exact GitHub Chrome for Testing executable output", () => {
  assert.equal(parseInstalledChromiumVersion("Google Chrome for Testing 159.0.8154.6"), "159.0.8154.6");
});
test("parses Chromium and Google Chrome branded executable output", () => {
  assert.equal(parseInstalledChromiumVersion("Chromium 122.0.6261.0"), "122.0.6261.0");
  assert.equal(parseInstalledChromiumVersion("Google Chrome 123.0.6312.4"), "123.0.6312.4");
  assert.equal(parseInstalledChromiumVersion("Chrome for Testing 124.0.6367.8"), "124.0.6367.8");
});
test("does not guess browser versions from unknown output", () => {
  assert.throws(() => parseInstalledChromiumVersion("Chrome is not installed"), /Could not parse/);
  assert.throws(() => parseInstalledChromiumVersion(""), /non-empty string/);
});
