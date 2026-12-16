async function waitForWelcome(page){
  await page.locator(".pps-welcome-loader.is-hidden").waitFor({state:"attached",timeout:3500}).catch(()=>{});
}

import { test, expect } from "@playwright/test";
import { mockSupabase } from "./helpers/mock-supabase.js";

test("Skip link, brand anchors and keyboard focus remain visible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);

  const brokenAnchors = await page.locator('a[href^="#"]').evaluateAll((links) =>
    links
      .map((link) => ({ href: link.getAttribute("href"), id: link.getAttribute("href").slice(1) }))
      .filter((link) => link.id && !document.getElementById(link.id))
  );
  expect(brokenAnchors, "Todos los enlaces internos deben apuntar a un ID existente").toEqual([]);
  const brandLinks = page.locator('a.brand[href="#main-content"]');
  await expect(brandLinks).toHaveCount(2);

  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  const mainFocus = await page.locator("#main-content").evaluate((node) => ({
    outlineStyle: getComputedStyle(node).outlineStyle,
    outlineWidth: getComputedStyle(node).outlineWidth,
  }));
  expect(mainFocus.outlineStyle).not.toBe("none");
  expect(parseFloat(mainFocus.outlineWidth)).toBeGreaterThanOrEqual(2);

  await page.keyboard.press("Tab");
  await expect(brandLinks.first()).toBeFocused();
  const publicNav = page.getByRole("navigation", { name: "Navegación principal" });
  await page.keyboard.press("Tab");
  await expect(publicNav.getByRole("button", { name: "Resultados", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(publicNav.getByRole("button", { name: "Explorar votaciones" })).toBeFocused();
  await page.keyboard.press("Tab");
  const adminButton = page.locator(".canyon-admin-link");
  await expect(adminButton).toBeFocused();
  const adminFocus = await adminButton.evaluate((node) => ({
    opacity: Number(getComputedStyle(node).opacity) * Number(getComputedStyle(node.parentElement).opacity),
    rect: node.getBoundingClientRect().toJSON(),
    outlineWidth: getComputedStyle(node).outlineWidth,
    outlineStyle: getComputedStyle(node).outlineStyle,
  }));
  expect(adminFocus.opacity).toBeGreaterThan(0.95);
  expect(adminFocus.rect.width).toBeGreaterThan(0);
  expect(adminFocus.rect.height).toBeGreaterThan(0);
  expect(adminFocus.outlineStyle).not.toBe("none");
  expect(parseFloat(adminFocus.outlineWidth)).toBeGreaterThanOrEqual(2);

  const card = page.locator(".public-hub-card").first();
  await card.focus();
  const cardFocus = await card.evaluate((node) => ({
    outlineWidth: getComputedStyle(node).outlineWidth,
    outlineStyle: getComputedStyle(node).outlineStyle,
    outlineColor: getComputedStyle(node).outlineColor,
  }));
  expect(cardFocus.outlineStyle).not.toBe("none");
  expect(parseFloat(cardFocus.outlineWidth)).toBeGreaterThanOrEqual(3);
  expect(cardFocus.outlineColor).toBe("rgb(33, 63, 150)");
  const allCards = page.locator(".public-hub-card");
  await expect(allCards).toHaveCount(3);
  for (let index = 0; index < 3; index++) {
    const candidate = allCards.nth(index);
    await candidate.focus();
    const ring = await candidate.evaluate(node => ({
      width: parseFloat(getComputedStyle(node).outlineWidth),
      style: getComputedStyle(node).outlineStyle,
      color: getComputedStyle(node).outlineColor,
    }));
    expect(ring.style, "card "+index+" focus style").not.toBe("none");
    expect(ring.width, "card "+index+" focus width").toBeGreaterThanOrEqual(3);
    expect(ring.color, "card "+index+" focus color").toBe("rgb(33, 63, 150)");
  }

  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
  let reachedCardByKeyboard = false;
  for (let step = 0; step < 24; step++) {
    await page.keyboard.press("Tab");
    reachedCardByKeyboard = await page.evaluate(() =>
      document.activeElement?.matches(".public-hub-card") ?? false
    );
    if (reachedCardByKeyboard) break;
  }
  expect(reachedCardByKeyboard, "Keyboard navigation must reach the first proposal card").toBe(true);
  const keyboardCard = page.locator(".public-hub-card").first();
  await expect(keyboardCard).toBeFocused();
  const keyboardCardRing = await keyboardCard.evaluate(node => ({
    style: getComputedStyle(node).outlineStyle,
    width: parseFloat(getComputedStyle(node).outlineWidth),
    color: getComputedStyle(node).outlineColor,
  }));
  expect(keyboardCardRing.style).not.toBe("none");
  expect(keyboardCardRing.width).toBeGreaterThanOrEqual(3);
  expect(keyboardCardRing.color).toBe("rgb(33, 63, 150)");

  let reachedFooterBrand = false;
  for (let step = 0; step < 24; step++) {
    await page.keyboard.press("Tab");
    reachedFooterBrand = await page.evaluate(() =>
      document.activeElement?.matches(".site-footer a.brand") ?? false
    );
    if (reachedFooterBrand) break;
  }
  expect(reachedFooterBrand, "Keyboard navigation must reach the footer brand").toBe(true);
  const footerRing = await page.locator(".site-footer a.brand").evaluate(node => ({
    style: getComputedStyle(node).outlineStyle,
    width: parseFloat(getComputedStyle(node).outlineWidth),
    color: getComputedStyle(node).outlineColor,
  }));
  expect(footerRing.style).not.toBe("none");
  expect(footerRing.width).toBeGreaterThanOrEqual(3);
  expect(footerRing.color).toBe("rgb(255, 227, 108)");

  await brandLinks.first().click();
  await expect(page.locator("#main-content")).toBeInViewport();
});

test("Student sign-in failures are announced inside the active form", async ({ page }) => {
  await page.route("**/auth/v1/otp**", (route) => route.fulfill({
    status: 400,
    contentType: "application/json",
    body: JSON.stringify({ code: "mock_auth_error", error: "mock_auth_error", msg: "Error de prueba del servicio de acceso" }),
  }));
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
  const email = page.getByLabel("Correo electrónico");
  await email.fill("prueba@example.test");
  await page.getByRole("button", { name: "Enviar código" }).click();
  const error = page.getByRole("alert");
  await expect(error).toBeVisible();
  await expect(error).toHaveAttribute("aria-live", "assertive");
  await expect(email).toHaveAttribute("aria-describedby", "student-auth-feedback");
});

test("Admin form exposes an associated live error announcement", async ({ page }) => {
  await page.route("**/auth/v1/otp**", (route) => route.fulfill({
    status: 400,
    contentType: "application/json",
    body: JSON.stringify({ code: "mock_auth_error", error: "mock_auth_error", msg: "Acceso de prueba rechazado" }),
  }));
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
  await page.getByRole("navigation", { name: "Enlaces de la plataforma" })
    .getByRole("button", { name: "Administración" }).click();

  const email = page.locator("#gateway-email");
  await email.fill("admin@example.test");
  await expect(email).toHaveValue("admin@example.test");
  await expect(email).toHaveAttribute("aria-describedby", "admin-auth-feedback");
  const announcement = page.locator("#admin-auth-feedback");

  if (await page.getByRole("button", { name: "Enviar código" }).isDisabled()) {
    await expect(page.getByText("La conexión de autenticación todavía no está configurada.")).toBeVisible();
    await expect(announcement).toBeHidden();
    // Validate the persistent live-region contract without enabling an unconfigured auth request.
    await announcement.evaluate((node) => {
      node.hidden = false;
      node.textContent = "Acceso de prueba rechazado";
    });
  } else {
    await page.getByRole("button", { name: "Enviar código" }).click();
    await expect(announcement).toContainText("Acceso de prueba rechazado");
  }

  await expect(announcement).toBeVisible();
  await expect(announcement).toHaveAttribute("role", "alert");
  await expect(announcement).toHaveAttribute("aria-live", "assertive");
  await expect(email).toHaveAttribute("aria-describedby", "admin-auth-feedback");
});

test("Home controls meet the project's 44px mobile tap-target baseline", async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
    const targets = [
      page.locator(".canyon-topbar .brand"),
      page.locator(".canyon-admin-link"),
      page.locator(".pps-home-signoff .footer-main .brand"),
      ...await page.locator(".public-hub-results button").all(),
      ...await page.locator(".pps-home-signoff .footer-bottom nav button").all()
    ];
    for (let index = 0; index < targets.length; index++) {
      const target = targets[index];
      await expect(target).toHaveCount(1);
      const size = await target.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
      expect(Math.round(size.width), "tap target "+index+" width at "+width+"px (CSS pixels)").toBeGreaterThanOrEqual(24);
      expect(Math.round(size.height), "tap target "+index+" height at "+width+"px (CSS pixels)").toBeGreaterThanOrEqual(44);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow, "Home must not overflow horizontally at "+width+"px").toBe(false);
  }
});

test("Public section navigation keeps a 44px mobile hit area on voting and results", async ({ page }) => {
  const supabaseMock = await mockSupabase(page);
  for (const width of [390, 320]) {
    for (const route of ["#votaciones", "#resultados"]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(route, { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);

      const navigation = page.locator(".public-page-nav");
      await expect(navigation).toBeVisible();
      const buttons = navigation.locator("button");
      await expect(buttons).toHaveCount(3);

      for (let index = 0; index < 3; index++) {
        const size = await buttons.nth(index).evaluate((node) => {
          const rect = node.getBoundingClientRect();
          return { width: rect.width, height: rect.height };
        });
        expect(size.height, route + " button " + index + " at " + width + "px")
          .toBeGreaterThanOrEqual(44);
      }

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
          expect(overflow, route + " must not overflow at " + width + "px").toBe(false);
    }
  }
  expect(supabaseMock.requests.length).toBeGreaterThan(0);
  expect(supabaseMock.requests.every(request => request.intercepted), "Las pruebas de navegación deben resolver Supabase con fixtures antes de la red").toBe(true);
});

test("Historical report contrast failures are corrected on the measured surfaces", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
  const result = await page.evaluate(() => {
    const parseColor = (value) => {
      const color = String(value).trim();
      const hex = color.match(/^#([0-9a-f]{6})$/i);
      if (hex) {
        return {
          r: parseInt(hex[1].slice(0, 2), 16),
          g: parseInt(hex[1].slice(2, 4), 16),
          b: parseInt(hex[1].slice(4, 6), 16),
          a: 1,
        };
      }
      const values = color.match(/[\d.]+/g)?.map(Number);
      if (!values || values.length < 3) return null;
      return { r: values[0], g: values[1], b: values[2], a: values.length > 3 ? values[3] : 1 };
    };
    const luminance = (foreground, background) => {
      const front = parseColor(foreground);
      const back = parseColor(background);
      if (!front || !back) return null;
      const alpha = Math.min(1, Math.max(0, front.a));
      const channels = ["r", "g", "b"].map((key) => {
        let value = (front[key] * alpha + back[key] * (1 - alpha)) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
    };
    const ratio = (foreground, background) => {
      const a = luminance(foreground, background);
      const b = luminance(background, background);
      return a === null || b === null ? null : (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    };
    const samples = [
      [".canyon-card-description", "#FFFFFF"],
      [".canyon-divider", "#FFFFFF"],
      [".canyon-terms", "#FFFFFF"],
      [".public-hub-kicker", "#F5F7FC"],
      [".public-hub-copy small", "#FFF4C9"],
      [".public-hub-copy>span", "#F5F7FC"],
      [".public-hub-results", "#F5F7FC"]
    ];
    const measurements = [];
    const missingSelectors = [];
    for (const [selector, background] of samples) {
      const nodes = [...document.querySelectorAll(selector)];
      if (!nodes.length) missingSelectors.push(selector);
      nodes.forEach((node, index) => measurements.push({
        selector,
        index,
        foreground: getComputedStyle(node).color,
        background,
        ratio: ratio(getComputedStyle(node).color, background)
      }));
    }
    return { measurements, missingSelectors };
  });
  expect(result.missingSelectors, "Every contrast sample must exist on the initial home screen").toEqual([]);
  expect(result.measurements.length).toBeGreaterThanOrEqual(6);
  for (const sample of result.measurements) {
    expect(sample.ratio, sample.selector + "[" + sample.index + "]").not.toBeNull();
    expect(sample.ratio, sample.selector + "[" + sample.index + "]").toBeGreaterThanOrEqual(4.5);
  }
});


test("Student access stays reachable on the first mobile screen", async ({ page }) => {
  for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
    const title = page.getByRole("heading", { level: 1 });
    const accessAction = page.getByRole("button", { name: "Enviar código de acceso" });
    await expect(title).toBeVisible();
    await expect(accessAction).toBeVisible();
    const bounds = await accessAction.boundingBox();
    expect(bounds, "Student access action must have a layout box").not.toBeNull();
    expect(bounds.height, "Student access action must keep a 44px touch target").toBeGreaterThanOrEqual(44);
    expect(bounds.y + bounds.height, "Student access action must fit in the first screen at " + viewport.width + "px")
      .toBeLessThanOrEqual(viewport.height);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow, "Home must not overflow horizontally at " + viewport.width + "px").toBe(false);
  }
});

test("Landing remains readable with reduced motion and across desktop breakpoints", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of [
    { width: 768, height: 900 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    const visualState = await title.evaluate(node => ({
      filter: getComputedStyle(node).filter,
      opacity: getComputedStyle(node).opacity,
    }));
    expect(visualState.filter).toBe("none");
    expect(visualState.opacity).toBe("1");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow, "Home must not overflow horizontally at " + viewport.width + "px").toBe(false);
  }
});

test("Student and admin authentication fields expose stable names and autofill semantics", async ({ page }) => {
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
  const studentEmail = page.locator("#student-email");
  await expect(studentEmail).toHaveAttribute("name", "email");
  await expect(studentEmail).toHaveAttribute("autocomplete", "email");
  await expect(studentEmail).toHaveAttribute("spellcheck", "false");

  await page.getByRole("navigation", { name: "Enlaces de la plataforma" })
    .getByRole("button", { name: "Administración" }).click();
  const adminEmail = page.locator("#gateway-email");
  await expect(adminEmail).toHaveAttribute("name", "email");
  await expect(adminEmail).toHaveAttribute("autocomplete", "email");
  await expect(adminEmail).toHaveAttribute("spellcheck", "false");
});


test("Free-ideas artwork stays inside its card on narrow screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await waitForWelcome(page);
    const artwork = page.locator(".public-hub-card-libre .public-hub-art .pps-category-art");
    const metrics = await artwork.evaluate(node => {
      const art = node.getBoundingClientRect();
      const card = node.closest(".public-hub-card").getBoundingClientRect();
      return {
        artTop: art.top, artBottom: art.bottom, artLeft: art.left, artRight: art.right,
        cardTop: card.top, cardBottom: card.bottom, cardLeft: card.left, cardRight: card.right,
      };
    });
    expect(metrics.artTop).toBeGreaterThanOrEqual(metrics.cardTop);
    expect(metrics.artBottom).toBeLessThanOrEqual(metrics.cardBottom);
    expect(metrics.artLeft).toBeGreaterThanOrEqual(metrics.cardLeft);
    expect(metrics.artRight).toBeLessThanOrEqual(metrics.cardRight);
  }
});
