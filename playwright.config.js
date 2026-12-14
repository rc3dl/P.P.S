import { chromium, defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const playwrightCoreRoot = path.dirname(require.resolve("playwright-core"));
const playwrightCorePackage = JSON.parse(fs.readFileSync(path.join(playwrightCoreRoot, "package.json"), "utf8"));
const browserManifest = JSON.parse(fs.readFileSync(path.join(playwrightCoreRoot, "browsers.json"), "utf8"));
const chromiumManifest = browserManifest.browsers.find(item => item.name === "chromium");
if (!chromiumManifest || !String(chromiumManifest.revision ?? "").trim()) {
  throw new Error("Playwright Chromium revision is missing from browsers.json");
}
const chromiumExecutable = chromium.executablePath();
const chromiumVersionOutput = execFileSync(chromiumExecutable, ["--version"], {
  encoding: "utf8",
  timeout: 10_000,
  stdio: ["ignore", "pipe", "pipe"],
}).trim();
const chromiumVersionMatch = chromiumVersionOutput.match(/^(?:Chromium|Google Chrome(?: for Testing)?|Chrome for Testing)\\s+([0-9.]+)/i);
if (!chromiumVersionMatch) {
  throw new Error("Could not read the installed Chromium version: " + chromiumVersionOutput);
}
const ppsRuntime = Object.freeze({
  playwright_version: playwrightCorePackage.version,
  chromium_version: chromiumVersionMatch[1],
  chromium_revision: String(chromiumManifest.revision),
});

const basePath = process.env.GITHUB_ACTIONS === "true" ? "/P.P.S/" : "/";
const baseURL = "http://127.0.0.1:4173" + basePath;

export default defineConfig({
  metadata: { ppsRuntime },
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.js",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 3 : undefined,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["json", { outputFile: "test-results/results.json" }],
  ],
  outputDir: "test-results",
  use: {
    baseURL,
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], browserName: "chromium" },
    },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
