import fs from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { mockSupabase } from "./helpers/mock-supabase.js";

const proposals = [
  {
    id: "00000000-0000-4000-8000-000000000a01",
    title: "Chaqueta institucional para la Generación 2027",
    description: "Propuesta sintética para comprobar el resumen público con títulos extensos.",
    category: "prenda",
    image_url: null,
    status: "closed",
    results_published: true,
    created_at: "2026-12-14T12:03:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000a02",
    title: "Suéter oficial de la promoción estudiantil 2027",
    description: "Segunda propuesta sintética para provocar un empate en la categoría.",
    category: "prenda",
    image_url: null,
    status: "closed",
    results_published: true,
    created_at: "2026-12-14T12:02:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000a03",
    title: "Hoodie de gala",
    description: "Tercera propuesta sintética con un recuento menor.",
    category: "prenda",
    image_url: null,
    status: "closed",
    results_published: true,
    created_at: "2026-12-14T12:01:00Z",
  },
];
const options = proposals.map((proposal, index) => ({
  id: "00000000-0000-4000-8000-000000000a1" + (index + 1),
  proposal_id: proposal.id,
  label: "Opción publicada " + (index + 1),
  description: null,
  sort_order: 0,
}));
const tallies = [
  { proposal_id: proposals[0].id, option_id: options[0].id, vote_count: 12 },
  { proposal_id: proposals[1].id, option_id: options[1].id, vote_count: 12 },
  { proposal_id: proposals[2].id, option_id: options[2].id, vote_count: 4 },
];
const viewports = [
  { id: "mobile-360", width: 360, height: 640 },
  { id: "mobile-390", width: 390, height: 844 },
  { id: "mobile-430", width: 430, height: 932 },
  { id: "tablet-portrait-768", width: 768, height: 1024 },
  { id: "tablet-landscape-1024", width: 1024, height: 768 },
  { id: "laptop-1366", width: 1366, height: 768 },
  { id: "desktop-1440", width: 1440, height: 900 },
  { id: "desktop-wide-1920", width: 1920, height: 1080 },
  { id: "mobile-narrow-320", width: 320, height: 640 },
];

test("Public published-results tie insight stays readable with multiple proposals across reference and stress viewports", async ({ page }) => {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const badResponses = [];
  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => failedRequests.push({
    url: request.url(),
    error: request.failure()?.errorText ?? "Unknown request failure",
  }));
  page.on("response", response => {
    if (response.status() >= 400) badResponses.push({ url: response.url(), status: response.status() });
  });

  const mock = await mockSupabase(page, {
    fixtures: { proposals, options, tallies },
  });
  const screenshotRoot = path.resolve("test-results/visual-module-coverage");
  await fs.mkdir(screenshotRoot, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.goto("#resultados", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-results-active-category")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.evaluate(() => document.fonts.ready);
    const active = page.locator(".pps-results-active-category");
    const insight = active.locator(".public-category-insight");
    const cards = active.locator(".public-proposal-card");
    await expect(active).toBeVisible();
    await expect(active).toHaveAttribute("data-category", "prenda");
    await expect(active).not.toHaveAttribute("aria-live");
    await expect(active.locator(".public-category-heading")).toHaveAttribute("aria-live", "polite");
    await expect(active.locator(".public-category-heading")).toHaveAttribute("aria-atomic", "true");
    await expect(insight).toBeVisible();
    await expect(insight).toContainText("Empate en el mayor recuento publicado");
    await expect(insight).toContainText(proposals[0].title);
    await expect(insight).toContainText(proposals[1].title);
    await expect(cards).toHaveCount(3);
    await expect(active.locator(".public-category-heading > strong")).toContainText("28");
    await expect(cards.locator('[role="progressbar"]')).toHaveCount(3);

    const metrics = await page.evaluate(() => {
      const activeNode = document.querySelector(".pps-results-active-category");
      const insightNode = activeNode.querySelector(".public-category-insight");
      const rect = node => {
        const r = node.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
      };
      const insightStyle = getComputedStyle(insightNode);
      const cardRects = [...activeNode.querySelectorAll(".public-proposal-card")].map(rect);
      const bars = [...activeNode.querySelectorAll('[role="progressbar"]')].map(node => ({
        width: node.getBoundingClientRect().width,
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
        value: Number(node.getAttribute("aria-valuenow")),
      }));
      return {
        viewportWidth: innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        active: rect(activeNode),
        insight: rect(insightNode),
        insightScrollWidth: insightNode.scrollWidth,
        insightClientWidth: insightNode.clientWidth,
        insightScrollHeight: insightNode.scrollHeight,
        insightClientHeight: insightNode.clientHeight,
        insightBorderRadius: insightStyle.borderRadius,
        insightBorderLeftWidth: insightStyle.borderLeftWidth,
        cardRects,
        bars,
      };
    });
    expect(metrics.documentWidth, viewport.id + " no document overflow").toBeLessThanOrEqual(viewport.width + 1);
    expect(metrics.insight.left, viewport.id + " insight within active category").toBeGreaterThanOrEqual(metrics.active.left - 1);
    expect(metrics.insight.right, viewport.id + " insight within active category").toBeLessThanOrEqual(metrics.active.right + 1);
    expect(metrics.insightScrollWidth, viewport.id + " insight text does not overflow").toBeLessThanOrEqual(metrics.insightClientWidth + 1);
    expect(metrics.insightScrollHeight, viewport.id + " insight text is not clipped").toBeLessThanOrEqual(metrics.insightClientHeight + 1);
    expect(metrics.bars.every(bar => bar.scrollWidth <= bar.clientWidth + 1 && bar.width > 0), viewport.id + " progress tracks fit their cards").toBe(true);
    expect(metrics.bars.map(bar => bar.value)).toEqual([43, 43, 14]);
    expect(metrics.cardRects.every(card => card.left >= metrics.active.left - 1 && card.right <= metrics.active.right + 1), viewport.id + " result cards stay within the active category").toBe(true);

    await page.screenshot({
      path: path.join(screenshotRoot, "guest-results-multi-proposal-insight-" + viewport.id + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("navigation", { name: "Saltar a una categoría" })
    .getByRole("button", { name: /Nombres/ }).click();
  const changedCategory = page.locator(".pps-results-active-category");
  await expect(changedCategory).toHaveAttribute("data-category", "nombre");
  await expect(changedCategory.locator(".public-category-heading")).toContainText("Nombres");
  await expect(changedCategory).not.toHaveAttribute("aria-live");
  await expect(changedCategory.locator(".public-category-heading")).toHaveAttribute("aria-live", "polite");
  await expect(changedCategory.locator(".public-category-heading")).toHaveAttribute("aria-atomic", "true");

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
  expect(badResponses).toEqual([]);
  expect(mock.publicProposalSuccessRequests).toBe(1);
  expect(mock.requests.every(request => request.intercepted)).toBe(true);
  expect(mock.requests.every(request => [
    "/rest/v1/voting_proposals",
    "/rest/v1/voting_options",
    "/rest/v1/vote_tallies",
  ].includes(request.path))).toBe(true);
});


test("published results stay visible on first paint before scrolling at mobile and desktop widths", async ({ page }) => {
  const mock = await mockSupabase(page, { fixtures: { proposals, options, tallies } });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("#resultados", { waitUntil: "domcontentloaded" });

  const cards = page.locator(".pps-results-active-category .public-proposal-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toBeVisible();

  const viewports = [
    { id: "320", width: 320, height: 720 },
    { id: "390", width: 390, height: 844 },
    { id: "768", width: 768, height: 1024 },
    { id: "1024", width: 1024, height: 900 },
    { id: "1440", width: 1440, height: 900 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const inspectCards = async () => cards.evaluateAll((nodes) => nodes.map((node) => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return {
        opacity: style.opacity,
        visibility: style.visibility,
        display: style.display,
        width: rect.width,
        height: rect.height,
      };
    }));

    const beforeFonts = await inspectCards();
    expect(beforeFonts.length, viewport.id + " cards exist before scroll").toBe(3);
    expect(beforeFonts.every((card) =>
      card.opacity === "1" && card.visibility === "visible" &&
      card.display !== "none" && card.width > 0 && card.height > 0
    ), viewport.id + " published cards are not hidden behind a scroll reveal").toBe(true);
    expect(await page.evaluate(() => window.scrollY), viewport.id + " remains at the top").toBe(0);

    await page.evaluate(() => document.fonts.ready);
    const afterFonts = await inspectCards();
    expect(afterFonts.every((card) =>
      card.opacity === "1" && card.visibility === "visible" &&
      card.display !== "none" && card.width > 0 && card.height > 0
    ), viewport.id + " cards remain visible after font readiness").toBe(true);
    expect(await page.evaluate(() => window.scrollY), viewport.id + " does not require a scroll to reveal results").toBe(0);
  }

  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});
