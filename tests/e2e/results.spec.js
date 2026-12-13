import fs from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { mockSupabase } from "./helpers/mock-supabase.js";

const viewportMatrix = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "mobile-390x844", width: 390, height: 844 },
  { name: "mobile-small-320x700", width: 320, height: 700 },
];

const categories = [
  { id: "prenda", label: "Prendas" },
  { id: "nombre", label: "Nombres" },
  { id: "libre", label: "Ideas libres" },
];

function collectBrowserDiagnostics(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const badResponses = [];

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
  page.on("response", (response) => {
    if (response.status() >= 400) {
      badResponses.push({ url: response.url(), status: response.status() });
    }
  });

  return { consoleErrors, pageErrors, failedRequests, badResponses };
}

async function getCategorySnapshot(page, category, button) {
  const active = page.locator(".pps-results-active-category");
  await expect(active).toHaveCount(1);
  await expect(active).toHaveAttribute("data-category", category.id);
  await expect(active.getByRole("heading", { level: 2, name: category.label })).toBeVisible();

  const publishedCards = active.locator(".public-proposal-card");
  const cardCount = await publishedCards.count();
  const countText = await button.locator(".pps-category-jump-copy small").innerText();
  const advertisedCount = Number(countText.match(/^\s*(\d+)/)?.[1] ?? -1);
  expect(advertisedCount, "El contador de " + category.label + " debe corresponder con sus tarjetas").toBe(cardCount);

  if (cardCount === 0) {
    await expect(active.locator(".pps-category-empty")).toBeVisible();
  } else {
    await expect(active.locator(".pps-category-empty")).toHaveCount(0);
  }

  const titles = await publishedCards.locator(".public-proposal-content > h2").allTextContents();
  const voteTexts = await publishedCards.locator(".public-result-total strong").allTextContents();
  const voteSum = voteTexts.reduce((sum, value) => sum + Number(value.replace(/\D/g, "")), 0);
  const headingVotesText = await active.locator(".public-category-heading > strong").innerText();
  const headingVotes = Number(headingVotesText.match(/[\d.,]+/)?.[0]?.replace(/\D/g, "") ?? 0);
  expect(headingVotes).toBe(voteSum);

  const emptyText = cardCount === 0
    ? await active.locator(".pps-category-empty h3").innerText()
    : null;

  return { cardCount, titles, voteSum, emptyText, countText };
}

for (const viewport of viewportMatrix) {
  test("Resultados · " + viewport.name + " · diseño, categorías y capturas", async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const diagnostics = collectBrowserDiagnostics(page);
    const supabaseMock = await mockSupabase(page);

    await page.goto("#resultados", { waitUntil: "domcontentloaded" });
    const banner = page.locator(".pps-public-page-hero.pps-results-hero");
    const hero = page.locator(".pps-results-hero");
    const activeCategory = page.locator(".pps-results-active-category");
    const heroNumber = page.locator(".pps-results-hero-number");
    const description = page.locator(".pps-results-hero-copy > p");

    await expect(banner).toBeVisible();
    await expect(hero).toBeVisible();
  await expect(activeCategory).toBeVisible();
    await expect(heroNumber.locator("strong")).toHaveText("27");
    await expect(page.locator(".pps-category-jump button")).toHaveCount(3);
    await expect(page.locator(".pps-category-jump")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const designMetrics = await page.evaluate(() => {
      const bannerNode = document.querySelector(".pps-public-page-hero.pps-results-hero");
      const heroNode = document.querySelector(".pps-results-hero");
      const descriptionNode = heroNode.querySelector(".pps-results-hero-copy > p");
      const numberNode = document.querySelector(".pps-results-hero-number");
      const numberText = numberNode.querySelector("strong");
      const titleNode = heroNode.querySelector("h1");
      const highlightNode = titleNode.querySelector("em");
      const rect = (node) => {
        const { x, y, top, right, bottom, left, width, height } = node.getBoundingClientRect();
        return { x, y, top, right, bottom, left, width, height };
      };
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        banner: rect(bannerNode),
        description: rect(descriptionNode),
        numberContainer: rect(numberNode),
        number: rect(numberText),
        titleColor: getComputedStyle(titleNode).color,
        highlightColor: getComputedStyle(highlightNode).color,
        backgroundImage: getComputedStyle(bannerNode).backgroundImage,
        descriptionHeight: descriptionNode.clientHeight,
        descriptionScrollHeight: descriptionNode.scrollHeight,
        numberOverflow: getComputedStyle(numberNode).overflow,
      };
    });

    expect(designMetrics.documentWidth).toBeLessThanOrEqual(viewport.width);
    expect(designMetrics.banner.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(designMetrics.description.bottom).toBeLessThanOrEqual(designMetrics.banner.bottom - 1);
    expect(designMetrics.descriptionScrollHeight).toBeLessThanOrEqual(designMetrics.descriptionHeight + 1);
    expect(designMetrics.number.left).toBeGreaterThanOrEqual(designMetrics.numberContainer.left - 1);
    expect(designMetrics.number.right).toBeLessThanOrEqual(designMetrics.numberContainer.right + 1);
    expect(designMetrics.number.bottom).toBeLessThanOrEqual(designMetrics.numberContainer.bottom + 1);
    expect(designMetrics.numberOverflow).toBe("visible");
    expect(designMetrics.titleColor).toBe("rgb(255, 255, 255)");
    expect(designMetrics.highlightColor).toBe("rgb(244, 225, 27)");
    expect(designMetrics.backgroundImage).toContain("linear-gradient");
    expect(designMetrics.backgroundImage).toContain("radial-gradient");

    const numberAnimation = await heroNumber.evaluate((node) => getComputedStyle(node).animationName);
    expect(numberAnimation).toBe("pps-results-number-enter");

    const summaries = new Map();
    for (const category of categories) {
      const button = page.getByRole("button", { name: new RegExp(category.label) });
      await expect(button).toHaveCount(1);
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(page).toHaveURL(new RegExp("#resultados/"+category.id+"$"));
      await expect(page.locator(".pps-results-active-category")).toHaveCount(1);
      await expect(page).toHaveURL(new RegExp("#resultados/"+category.id+"$"));
      await expect(page.locator(".pps-results-active-category")).toHaveCount(1);
      summaries.set(category.id, await getCategorySnapshot(page, category, button));
    }

    // Revisit categories to ensure changing selection did not mutate the data.
    for (const category of categories) {
      const button = page.getByRole("button", { name: new RegExp(category.label) });
      await button.click();
      expect(await getCategorySnapshot(page, category, button)).toEqual(summaries.get(category.id));
    }

    // Screenshots use the live published-results query; no test proposals or votes are inserted.
    // Reduced motion keeps evidence captures deterministic; result content is visible without a scroll event.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => hero.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
    const screenshotDirectory = path.resolve("artifacts/screenshots");
    await fs.mkdir(screenshotDirectory, { recursive: true });

    for (const category of categories) {
      const button = page.getByRole("button", { name: new RegExp(category.label) });
      await button.click();
      await expect(page.locator(".pps-results-active-category")).toHaveAttribute("data-category", category.id);
      const screenshot = path.join(screenshotDirectory, "resultados-" + viewport.name + "-" + category.id + ".png");
      await page.screenshot({ path: screenshot, fullPage: true, animations: "disabled" });
    }

    expect(diagnostics, "Chromium no debe registrar errores ni solicitudes fallidas").toEqual({
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      badResponses: [],
    });
    expect(supabaseMock.requests.some(request => request.path==="/rest/v1/voting_proposals"), "La fixture publicada debe haberse consultado").toBe(true);
    expect(supabaseMock.requests.every(request => request.intercepted), "Las lecturas de resultados deben resolverse antes de salir del navegador").toBe(true);
    expect(supabaseMock.requests.every(request => ["/rest/v1/voting_proposals","/rest/v1/voting_options","/rest/v1/vote_tallies"].includes(request.path)), "Resultados no debe consultar tablas fuera del fixture público").toBe(true);
  });
}


test("Resultados muestra carga, error recuperable y éxito tras reintentar una consulta lenta", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const diagnostics = collectBrowserDiagnostics(page);
  await mockSupabase(page);
  await page.unroute("**/rest/v1/**");

  const proposalId = "00000000-0000-4000-8000-000000000811";
  const optionId = "00000000-0000-4000-8000-000000000812";
  const requestLog = [];
  let proposalRequests = 0;

  await page.route("**/rest/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    requestLog.push({ path, method: route.request().method() });

    if (path === "/rest/v1/voting_proposals") {
      proposalRequests += 1;
      if (proposalRequests === 1) {
        await page.waitForTimeout(350);
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "Respuesta temporalmente no disponible." }),
        });
        return;
      }
      await page.waitForTimeout(650);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{
          id: proposalId,
          title: "Resultado de prueba recuperado",
          description: "Fixture sintético para validar el reintento.",
          category: "prenda",
          image_url: null,
          created_at: "2026-01-06T12:00:00Z",
        }]),
      });
      return;
    }

    if (path === "/rest/v1/voting_options") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{
          id: optionId,
          proposal_id: proposalId,
          label: "Opción recuperada",
          sort_order: 0,
        }]),
      });
      return;
    }

    if (path === "/rest/v1/vote_tallies") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ proposal_id: proposalId, option_id: optionId, vote_count: 12 }]),
      });
      return;
    }

    await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });

  await page.goto("#resultados", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".public-loading")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reintentar consulta" })).toBeVisible();

  await page.getByRole("button", { name: "Reintentar consulta" }).click();
  await expect(page.locator(".public-loading")).toBeVisible();
  await expect(page.locator(".pps-results-active-category")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".public-proposal-card")).toContainText("Resultado de prueba recuperado");
  await expect(page.locator(".public-retry-action")).toHaveCount(0);

  expect(proposalRequests).toBe(2);
  expect(requestLog.map(request => request.path)).toEqual([
    "/rest/v1/voting_proposals",
    "/rest/v1/voting_proposals",
    "/rest/v1/voting_options",
    "/rest/v1/vote_tallies",
  ]);
  expect(diagnostics.consoleErrors).toEqual([]);
  expect(diagnostics.pageErrors).toEqual([]);
  expect(diagnostics.failedRequests).toEqual([]);
  expect(diagnostics.badResponses.map(response => response.status)).toEqual([503]);
});

test("Contenido de resultados visible antes y después del desplazamiento", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const diagnostics = collectBrowserDiagnostics(page);
  await page.goto("#resultados", { waitUntil: "domcontentloaded" });
  const hero = page.locator(".pps-results-hero");
  const firstContent = page.locator(".pps-results-active-category .public-proposal-card, .pps-results-active-category .pps-category-empty").first();
  await expect(page.locator(".pps-category-jump")).toBeVisible();
  await expect(hero).toBeVisible();
  await expect(page.locator("[data-pps-scroll-reveal]")).toHaveCount(0);
  await expect.poll(() => hero.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
  await expect.poll(() => firstContent.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect.poll(() => hero.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
  await expect.poll(() => firstContent.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => hero.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect.poll(() => hero.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
  await expect.poll(() => hero.evaluate((node) => getComputedStyle(node).transform)).toBe("none");

  expect(diagnostics, "La prueba de scroll no debe producir errores de navegador ni de recursos").toEqual({
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    badResponses: [],
  });
});
