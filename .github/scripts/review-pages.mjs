#!/usr/bin/env node
// Opens pages from paginas/ in Chromium through chatgpt-gratis/revisor.html, so CI and the manual tool apply the same checks.
//   node review-pages.mjs [file.html ...]   defaults to every paginas/**/*.html
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const listed = process.argv.slice(2);
const files = listed.length ? listed : fs.existsSync("paginas")
  ? fs.readdirSync("paginas", { recursive: true }).filter(name => name.endsWith(".html")).map(name => path.join("paginas", name)).sort() : [];
if (!files.length) { console.log("No hay páginas en paginas/."); process.exit(0); }
const shots = path.resolve("artifacts/paginas");
fs.mkdirSync(shots, { recursive: true });
const report = [];
let failed = 0;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  for (const file of files) {
    const tool = await browser.newPage();
    await tool.goto(pathToFileURL(path.resolve("chatgpt-gratis/revisor.html")).href);
    await tool.fill("#code", fs.readFileSync(file, "utf8"));
    await tool.click("#run");
    await tool.waitForFunction(() => document.querySelector("#list p") !== null, null, { timeout: 30000 });
    const items = await tool.locator("#list li").allTextContents();
    // Local images only resolve from the page's own folder, not inside the reviewer's preview.
    const problems = items.filter(text => {
      const src = text.match(/^Esta imagen no carga: (.+)\.$/)?.[1];
      return !src || /^[a-z]+:|^\/\//i.test(src) || !fs.existsSync(path.resolve(path.dirname(file), src.split(/[?#]/)[0]));
    });
    await tool.close();
    for (const [name, width, height] of [["celular", 360, 740], ["computadora", 1280, 800]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(pathToFileURL(path.resolve(file)).href);
      await page.screenshot({ path: path.join(shots, file.replace(/[\\/]/g, "-").replace(/\.html$/, "") + "-" + name + ".png"), fullPage: true });
      await page.close();
    }
    report.push("## " + file, "", ...(problems.length ? problems.map((text, i) => (i + 1) + ". " + text) : ["Sin fallos."]), "");
    if (problems.length) failed++;
  }
} finally { await browser.close(); }
console.log(report.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.join("\n") + "\n");
if (failed) { console.error("PAGINAS_CON_FALLOS " + failed + " de " + files.length); process.exit(1); }
