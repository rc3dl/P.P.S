import { test, expect } from "@playwright/test";
import { mockSupabase } from "./helpers/mock-supabase.js";

async function installRoutePaintObserver(page) {
  await page.addInitScript(() => {
    window.__ppsRoutePaints = [];
    let lastRoute = null;
    const recordRoute = () => {
      const main = document.querySelector("#main-content");
      if (!main) return;
      let route = null;
      if (main.querySelector(".canyon-hero")) route = "home";
      else if (main.querySelector(".pps-voting-page-hero")) route = "voting";
      else if (main.querySelector(".pps-results-hero")) route = "results";
      else if (main.querySelector(".admin-page")) route = "admin";
      if (route && route !== lastRoute) {
        window.__ppsRoutePaints.push(route);
        lastRoute = route;
      }
    };
    const observer = new MutationObserver(recordRoute);
    observer.observe(document, { childList: true, subtree: true });
    document.addEventListener("DOMContentLoaded", recordRoute, { once: true });
  });
}

async function assertDirectRoute(page, hash, expectedRoute, selector) {
  const mock = await mockSupabase(page, {});
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await installRoutePaintObserver(page);
  await page.goto(hash, { waitUntil: "domcontentloaded" });
  await page.locator(selector).waitFor({ state: "visible", timeout: 30000 });
  await page.waitForTimeout(180);
  const routePaints = await page.evaluate(() => window.__ppsRoutePaints || []);
  expect(routePaints.length, "a route surface must be observed for " + hash).toBeGreaterThan(0);
  expect(routePaints[0], "the requested route must be the first painted surface for " + hash).toBe(expectedRoute);
  expect(routePaints, "direct links must not flash the home page for " + hash).not.toContain("home");
  expect(pageErrors).toEqual([]);
  expect(mock.requests.every(request => request.intercepted), "every Supabase request must remain intercepted").toBe(true);
}

test("direct hash #votaciones/prenda paints the voting route first", async ({ page }) => {
  await assertDirectRoute(page, "#votaciones/prenda", "voting", ".pps-voting-page-hero");
});

test("direct hash #resultados/prenda paints the results route first", async ({ page }) => {
  await assertDirectRoute(page, "#resultados/prenda", "results", ".pps-results-hero");
});

test("direct hash #admin paints the admin gateway first", async ({ page }) => {
  await assertDirectRoute(page, "#admin", "admin", ".admin-page");
});
