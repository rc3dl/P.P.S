import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { mockSupabase } from "./helpers/mock-supabase.js";

const FLOW_D_SCREENSHOTS = path.resolve("artifacts/skills-audit/flow-d/playwright");

test("Flow D verifies responsive hero hierarchy and the hero-to-hub boundary", async ({ page }) => {
  const mock = await mockSupabase(page, {});
  mkdirSync(FLOW_D_SCREENSHOTS, { recursive: true });
  const viewports = [
    { name: "desktop-1440", width: 1440, height: 900 },
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "mobile-390", width: 390, height: 844 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("#inicio", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });
    await expect(page.locator(".canyon-hero")).toBeVisible();
    await expect(page.locator(".student-profile-card")).toBeVisible();
    await expect(page.locator(".canyon-pitch h1")).toBeVisible();
    await expect(page.locator(".public-hub-section")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const layout = await page.evaluate(() => {
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { top: box.top, right: box.right, bottom: box.bottom, left: box.left, width: box.width, height: box.height };
      };
      const hero = rect(".canyon-hero");
      const access = rect(".student-profile-card");
      const heading = rect(".canyon-pitch h1");
      const hub = rect(".public-hub-section");
      const hubHeading = rect(".public-hub-heading h2");
      const cta = document.querySelector(".canyon-auth-card .canyon-email-submit");
      return {
        hero, access, heading, hub, hubHeading,
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
        ctaBackground: cta ? getComputedStyle(cta).backgroundColor : "",
        ctaColor: cta ? getComputedStyle(cta).color : "",
      };
    });

    expect(layout.hero).not.toBeNull();
    expect(layout.access).not.toBeNull();
    expect(layout.heading).not.toBeNull();
    expect(layout.hub).not.toBeNull();
    expect(layout.hubHeading).not.toBeNull();
    expect(layout.documentWidth, viewport.name + " must not introduce horizontal page overflow").toBeLessThanOrEqual(layout.viewportWidth + 1);
    expect(layout.hub.top, viewport.name + " public hub must start after the hero").toBeGreaterThanOrEqual(layout.hero.bottom - 1);
    expect(layout.hubHeading.top - layout.hero.bottom, viewport.name + " needs a deliberate visual pause between the hero and the next section").toBeGreaterThanOrEqual(20);

    if (viewport.width <= 600) {
      expect(layout.access.bottom, "mobile prioritizes the student access action before campaign copy").toBeLessThanOrEqual(layout.heading.top + 1);
      expect(layout.ctaBackground, "mobile primary action retains the established gold visual token").toBe("rgb(255, 227, 108)");
      expect(layout.ctaColor).toBe("rgb(23, 42, 120)");
    } else {
      expect(layout.heading.right, viewport.name + " campaign copy must remain distinct from the access card").toBeLessThanOrEqual(layout.access.left + 1);
    }

    await page.screenshot({
      path: path.join(FLOW_D_SCREENSHOTS, "home-" + viewport.name + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  }

  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});

test("Flow D confirms card artwork transitions can be retargeted mid-flight", async ({ page }) => {
  const mock = await mockSupabase(page, {});
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });

  const card = page.locator(".public-hub-card").first();
  const artwork = card.locator(".public-hub-art");
  await expect(card).toBeVisible();

  const configured = await artwork.evaluate((element) => {
    const style = getComputedStyle(element);
    const descendants = [element, ...element.querySelectorAll("*")];
    const animationNames = descendants.map((node) => getComputedStyle(node).animationName);
    animationNames.push(getComputedStyle(element, "::before").animationName, getComputedStyle(element, "::after").animationName);
    return {
      animationName: style.animationName,
      properties: style.transitionProperty.split(",").map((value) => value.trim()),
      durations: style.transitionDuration.split(",").map((value) => Number.parseFloat(value) * (value.trim().endsWith("ms") ? 1 : 1000)),
      animationNames,
    };
  });
  expect(configured.properties).toContain("filter");
  expect(configured.durations.some((duration) => duration <= 200 && duration > 0)).toBe(true);
  expect(configured.animationName).toBe("none");
  expect(configured.animationNames).toContain("hub-shirt-float");

  // Lengthen only this test's transition window so pointer retargeting is observable
  // under CI scheduling variance; production remains at its measured 180ms.
  await page.addStyleTag({ content: ".public-hub-card .public-hub-art { transition-duration: 900ms !important; }" });
  await card.hover();
  await page.waitForTimeout(45);
  const firstFlight = await artwork.evaluate((element) => ({
    transitionRunning: element.getAnimations().some((animation) =>
      animation.constructor.name === "CSSTransition" &&
      animation.playState === "running" &&
      animation.transitionProperty === "filter"
    ),
  }));
  expect(firstFlight.transitionRunning, "hover must use a real CSS transition, not a restarted keyframe").toBe(true);

  await page.mouse.move(1, 1);
  await page.waitForTimeout(35);
  await card.hover();
  await page.waitForTimeout(35);
  const retargeted = await artwork.evaluate((element) => ({
    filter: getComputedStyle(element).filter,
    transitions: element.getAnimations().filter((animation) =>
      animation.constructor.name === "CSSTransition" && animation.playState === "running"
    ).length,
  }));
  expect(retargeted.transitions, "a second state change must retarget from the current rendered value").toBeGreaterThan(0);
  expect(retargeted.filter).not.toBe("");

  await page.waitForTimeout(1000);
  const settled = await artwork.evaluate((element) => ({
    transitions: element.getAnimations().filter((animation) =>
      animation.constructor.name === "CSSTransition" && animation.playState === "running"
    ).length,
  }));
  expect(settled.transitions).toBe(0);
  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});

test("Flow D keeps the high-frequency voting illustrations static when motion is reduced", async ({ page }) => {
  const mock = await mockSupabase(page, {});
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });
  const artwork = page.locator(".public-hub-art").first();
  const style = await artwork.evaluate((element) => {
    const descendants = [element, ...element.querySelectorAll("*")];
    const animations = descendants.map((node) => getComputedStyle(node).animationName);
    animations.push(
      getComputedStyle(element, "::before").animationName,
      getComputedStyle(element, "::after").animationName,
    );
    return {
      animations,
      transitionDurations: descendants.map((node) => getComputedStyle(node).transitionDuration),
    };
  });
  expect(style.animations.every((name) => name === "none"), "all card-art elements and pseudo-elements must remain static").toBe(true);
  expect(style.transitionDurations.every((value) => value.split(",").every((duration) => duration.trim() === "0s" || duration.trim() === "0ms"))).toBe(true);
  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});
