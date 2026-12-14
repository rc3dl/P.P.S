#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const coreRoot = path.dirname(require.resolve("playwright-core"));
const packageInfo = JSON.parse(fs.readFileSync(path.join(coreRoot, "package.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(coreRoot, "browsers.json"), "utf8"));
const browserInfo = manifest.browsers.find(item => item.name === "chromium");
if (!browserInfo?.browserVersion || !browserInfo?.revision) {
  throw new Error("Playwright Chromium revision metadata is missing");
}

const executable = chromium.executablePath();
if (!fs.existsSync(executable) || !fs.statSync(executable).isFile()) {
  throw new Error("Playwright Chromium executable is missing: " + executable);
}
const versionOutput = execFileSync(executable, ["--version"], { encoding: "utf8", timeout: 15000 }).trim();
if (!versionOutput.includes(browserInfo.browserVersion)) {
  throw new Error("Chromium version mismatch: expected " + browserInfo.browserVersion + ", got " + versionOutput);
}

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.setContent("<!doctype html><title>pps-playwright-cache-check</title><main>ready</main>");
  if (await page.title() !== "pps-playwright-cache-check") {
    throw new Error("Headless Chromium smoke check failed");
  }
} finally {
  if (browser) await browser.close();
}
console.log(JSON.stringify({
  status: "verified",
  playwright_version: packageInfo.version,
  chromium_revision: browserInfo.revision,
  chromium_version: browserInfo.browserVersion,
  executable_path: executable,
  headless_launch: true
}, null, 2));
