import { test, expect } from "@playwright/test";

const viewports = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "mobile-390x844", width: 390, height: 844 },
];

for (const viewport of viewports) {
  test("Navegación pública y validación de acceso sin enviar OTP · " + viewport.name, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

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
    await expect(publicNavigation.getByRole("button", { name: "Votaciones" })).toHaveAttribute("aria-current", "page");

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
  });
}
