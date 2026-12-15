import { test, expect } from "@playwright/test";
import { mockSupabase } from "./helpers/mock-supabase.js";

async function installScrollRecorder(page) {
  await page.addInitScript(() => {
    window.__ppsScrollCalls = [];
    const originalScrollTo = window.scrollTo.bind(window);
    window.scrollTo = (...args) => {
      const options = args[0];
      window.__ppsScrollCalls.push({
        kind: "window",
        behavior: typeof options === "object" ? options?.behavior ?? "auto" : "auto",
      });
      return originalScrollTo(...args);
    };

    const originalScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (options) {
      window.__ppsScrollCalls.push({
        kind: "element",
        behavior: typeof options === "object" ? options?.behavior ?? "auto" : "auto",
      });
      return originalScrollIntoView?.call(this, options);
    };
  });
}

for (const preference of ["reduce", "no-preference"]) {
  test(`programmatic route and login scrolling respects ${preference} motion preference`, async ({ page }) => {
    const expectedBehavior = preference === "reduce" ? "auto" : "smooth";
    await page.emulateMedia({ reducedMotion: preference });
    const mock = await mockSupabase(page, {});
    await installScrollRecorder(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });

    await page.getByRole("button", { name: /Votaciones/ }).first().click();
    await expect(page.locator(".public-list-page")).toBeVisible();
    const loginButton = page.getByRole("button", { name: /Iniciar sesión para votar/ }).first();
    await expect(loginButton).toBeVisible();
    await loginButton.click();
    await expect(page.locator(".student-profile-card")).toBeVisible();

    await expect.poll(() => page.evaluate(() =>
      window.__ppsScrollCalls.some((call) => call.kind === "element")
    ), { timeout: 5000 }).toBe(true);

    const calls = await page.evaluate(() => window.__ppsScrollCalls);
    const windowCalls = calls.filter((call) => call.kind === "window");
    const elementCalls = calls.filter((call) => call.kind === "element");
    expect(windowCalls.length).toBeGreaterThan(0);
    expect(elementCalls.length).toBeGreaterThan(0);
    expect([...windowCalls, ...elementCalls].every((call) =>
      call.behavior === expectedBehavior
    )).toBe(true);
    expect(mock.requests.every((request) => request.intercepted)).toBe(true);
  });
}
