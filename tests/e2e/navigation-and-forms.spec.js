async function waitForWelcome(page){
  await page.locator(".pps-welcome-loader.is-hidden").waitFor({state:"attached",timeout:3500}).catch(()=>{});
}

import { test, expect } from "@playwright/test";
import { mockSupabase } from "./helpers/mock-supabase.js";

const viewports = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "mobile-390x844", width: 390, height: 844 },
];

test("landing hero and navigation remain aligned at tablet width", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("button", { name: "Resultados", exact: true })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Explorar votaciones" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Administración", exact: true })).toBeVisible();
  const layout = await page.evaluate(() => {
    const pitch = document.querySelector(".canyon-pitch").getBoundingClientRect();
    const card = document.querySelector(".canyon-auth-card").getBoundingClientRect();
    return {
      viewport: document.documentElement.clientWidth,
      viewportHeight: window.innerHeight,
      document: document.documentElement.scrollWidth,
      pitchRight: pitch.right,
      cardLeft: card.left,
      cardRight: card.right,
      cardBottom: card.bottom,
      cardWidth: card.width,
    };
  });
  expect(layout.document).toBeLessThanOrEqual(layout.viewport + 1);
  expect(layout.cardLeft).toBeGreaterThan(layout.pitchRight + 16);
  expect(layout.cardLeft).toBeGreaterThanOrEqual(16);
  expect(layout.cardRight).toBeLessThanOrEqual(layout.viewport - 16);
  expect(layout.cardWidth).toBeLessThanOrEqual(360);
  expect(layout.cardBottom).toBeLessThanOrEqual(layout.viewportHeight - 16);
  const tabletCards = await page.locator(".public-hub-grid").evaluate(node => {
    const tracks = getComputedStyle(node).gridTemplateColumns.split(" ").length;
    const cards = [...node.querySelectorAll(".public-hub-card")].map(card => {
      const rect = card.getBoundingClientRect();
      return { width: rect.width, center: rect.left + rect.width / 2 };
    });
    return { tracks, cards };
  });
  expect(tabletCards.tracks).toBe(2);
  const hubEdges = await page.locator(".public-hub-section").evaluate(section => {
    const shell = section.querySelector(".public-hub-shell").getBoundingClientRect();
    const bounds = section.getBoundingClientRect();
    const styles = getComputedStyle(section);
    return {
      shellLeft: shell.left,
      shellRight: shell.right,
      sectionLeft: bounds.left,
      sectionRight: bounds.right,
      paddingLeft: parseFloat(styles.paddingLeft),
      paddingRight: parseFloat(styles.paddingRight),
      viewport: document.documentElement.clientWidth,
    };
  });
  expect(Math.abs(hubEdges.shellLeft - (hubEdges.sectionLeft + hubEdges.paddingLeft))).toBeLessThanOrEqual(1);
  expect(Math.abs(hubEdges.sectionRight - hubEdges.shellRight - hubEdges.paddingRight)).toBeLessThanOrEqual(1);
  expect(hubEdges.paddingLeft).toBeGreaterThanOrEqual(hubEdges.viewport * 0.049);
  expect(hubEdges.paddingRight).toBeGreaterThanOrEqual(hubEdges.viewport * 0.049);

  expect(Math.abs(tabletCards.cards[0].width - tabletCards.cards[2].width)).toBeLessThanOrEqual(2);
  expect(Math.abs(tabletCards.cards[2].center - layout.viewport / 2)).toBeLessThanOrEqual(2);
  const artworkClearance = await page.locator(".public-hub-card").evaluateAll(cards =>
    cards.map(card => {
      const art = card.querySelector(".public-hub-art").getBoundingClientRect();
      const copy = card.querySelector(".public-hub-copy").getBoundingClientRect();
      return copy.left - art.right;
    })
  );
  expect(artworkClearance.every(gap => gap >= 8)).toBe(true);
  const pitchAlignment = await page.locator(".canyon-pitch").evaluate(node => {
    const rect = node.getBoundingClientRect();
    return {
      left: rect.left,
      right: rect.right,
      textAlign: getComputedStyle(node).textAlign,
    };
  });
  expect(pitchAlignment.left).toBeGreaterThanOrEqual(16);
  expect(pitchAlignment.right).toBeLessThan(layout.cardLeft - 16);
  expect(pitchAlignment.textAlign).toBe("left");
  await expect(page.locator(".canyon-footerline")).toBeHidden();
});

test("landing navigation fits narrow screens and exposes the admin route in the footer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("button", { name: "Resultados", exact: true })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Explorar votaciones" })).toBeVisible();
  await expect(nav.getByRole("button", { name: "Administración", exact: true })).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
    nav: document.querySelector(".canyon-topbar").scrollWidth,
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.nav).toBeLessThanOrEqual(dimensions.viewport + 1);
  await expect(page.getByRole("navigation", { name: "Enlaces de la plataforma" }).getByRole("button", { name: "Administración" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.locator("#main-content > footer.site-footer")).toHaveCount(0);
});

for (const viewport of viewports) {
  
test("Navegación pública y validación de acceso sin enviar OTP · " + viewport.name, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const supabaseMock = await mockSupabase(page);

    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    const otpRequests = [];

    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("requestfailed", (request) => {
      failedRequests.push({
        url: request.url(),
        error: request.failure()?.errorText ?? "Unknown request failure",
      });
    });
    page.on("request", (request) => {
      if (request.url().includes("/auth/v1/otp")) otpRequests.push(request.url());
    });

    // Home: browser-native email validation must prevent OTP delivery for invalid input.
    await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
    await expect(page.locator(".canyon-pitch h1")).toBeVisible();
    const studentEmail = page.locator("#student-email");
    await expect(studentEmail).toBeVisible();
    await studentEmail.fill("not-an-email");
    const studentValidity = await studentEmail.evaluate((input) => ({
      type: input.type,
      valid: input.validity.valid,
      typeMismatch: input.validity.typeMismatch,
    }));
    expect(studentValidity).toEqual({ type: "email", valid: false, typeMismatch: true });
    await page.getByRole("button", { name: /Enviar código/ }).click();
    await expect(studentEmail).toBeVisible();
    expect(otpRequests, "El navegador debe impedir que un correo inválido llegue al endpoint OTP").toHaveLength(0);

    // Home footer navigation -> voting -> results -> home.
    const footerNavigation = page.getByRole("navigation", { name: "Enlaces de la plataforma" });
    await footerNavigation.getByRole("button", { name: "Votaciones" }).click();
    const publicNavigation = page.getByRole("navigation", { name: "Navegación principal" });
    await expect(publicNavigation).toBeVisible();
    await expect(publicNavigation.getByRole("button", { name: /Votaciones/ })).toHaveAttribute("aria-current", "page");

    await publicNavigation.getByRole("button", { name: "Resultados" }).click();
    await expect(page.locator('[data-testid="results-hero"]')).toBeVisible();
    await expect(publicNavigation.getByRole("button", { name: "Resultados" })).toHaveAttribute("aria-current", "page");

    await publicNavigation.getByRole("button", { name: "Inicio" }).click();
    await expect(page.locator(".canyon-pitch h1")).toBeVisible();

    // Administration: invalid email must not send an OTP or enter the authenticated area.
    await page.getByRole("navigation", { name: "Enlaces de la plataforma" })
      .getByRole("button", { name: "Administración" }).click();
    await expect(page.getByRole("heading", { name: /Acceso administrativo/ })).toBeVisible();
    const adminEmail = page.locator("#gateway-email");
    await expect(adminEmail).toBeVisible();
    await adminEmail.fill("invalid-admin-email");
    const adminValidity = await adminEmail.evaluate((input) => ({
      type: input.type,
      valid: input.validity.valid,
      typeMismatch: input.validity.typeMismatch,
    }));
    expect(adminValidity).toEqual({ type: "email", valid: false, typeMismatch: true });
    await page.getByRole("button", { name: /Enviar código/ }).click();
    await expect(adminEmail).toBeVisible();
    expect(otpRequests, "No debe solicitarse un OTP para un correo administrativo inválido").toHaveLength(0);

    await page.getByRole("button", { name: "Volver al inicio" }).click();
    await expect(page.locator(".canyon-pitch h1")).toBeVisible();

    expect(consoleErrors, "La navegación no debe generar errores de consola").toEqual([]);
    expect(pageErrors, "La navegación no debe generar excepciones JavaScript").toEqual([]);
    expect(failedRequests, "La navegación no debe generar solicitudes fallidas").toEqual([]);
    expect(supabaseMock.requests.length).toBeGreaterThan(0);
    expect(supabaseMock.requests.every(request => request.intercepted), "Todas las peticiones Supabase deben resolverse en la capa de fixtures antes de tocar la red").toBe(true);
    expect(supabaseMock.requests.every(request => ["/rest/v1/voting_proposals","/rest/v1/voting_options","/rest/v1/vote_tallies","/rest/v1/votes","/rest/v1/participants","/rest/v1/user_roles","/rest/v1/rpc/claim_admin_invite"].includes(request.path)), "La navegación solo puede consultar endpoints sintéticos permitidos").toBe(true);
  });
}
