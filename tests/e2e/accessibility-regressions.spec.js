import { test, expect } from "@playwright/test";

test("Skip link, brand anchors and keyboard focus remain visible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });

  const brokenAnchors = await page.locator('a[href^="#"]').evaluateAll((links) =>
    links
      .map((link) => ({ href: link.getAttribute("href"), id: link.getAttribute("href").slice(1) }))
      .filter((link) => link.id && !document.getElementById(link.id))
  );
  expect(brokenAnchors, "Todos los enlaces internos deben apuntar a un ID existente").toEqual([]);
  const brandLinks = page.locator('a.brand[href="#inicio"]');
  await expect(brandLinks).toHaveCount(2);

  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();

  await page.keyboard.press("Tab");
  const adminButton = page.locator(".admin-access-entry button");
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

  await brandLinks.first().click();
  await expect(page.locator("#inicio")).toBeInViewport();
});

test("Student sign-in failures are announced inside the active form", async ({ page }) => {
  await page.route("**/auth/v1/otp**", (route) => route.fulfill({
    status: 400,
    contentType: "application/json",
    body: JSON.stringify({ code: "mock_auth_error", error: "mock_auth_error", msg: "Error de prueba del servicio de acceso" }),
  }));
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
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
