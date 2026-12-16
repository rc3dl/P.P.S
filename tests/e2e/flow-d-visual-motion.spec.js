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
    { name: "mobile-narrow-320", width: 320, height: 740 },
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
      const fontSize = (selector) => {
        const element = document.querySelector(selector);
        return element ? Number.parseFloat(getComputedStyle(element).fontSize) : null;
      };
      return {
        hero, access, heading, hub, hubHeading,
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
        ctaBackground: cta ? getComputedStyle(cta).backgroundColor : "",
        ctaColor: cta ? getComputedStyle(cta).color : "",
        textSizes: {
          admin: fontSize(".canyon-topbar .canyon-admin-link"),
          brandWordmark: fontSize(".canyon-topbar .brand-copy strong"),
          brandDescriptor: Number.parseFloat(getComputedStyle(document.querySelector(".canyon-topbar .brand-copy"), "::after").fontSize),
          formLabel: fontSize(".canyon-auth-card label"),
          formDivider: fontSize(".canyon-divider"),
          terms: fontSize(".canyon-auth-card .canyon-terms"),
          quoteSmall: fontSize(".canyon-quote p small"),
          footerBrandDescriptor: fontSize(".pps-home-signoff .brand-copy small"),
          footerMicrocopy: fontSize(".pps-home-signoff .footer-bottom span"),
        },
      };
    });

    expect(layout.hero).not.toBeNull();
    expect(layout.access).not.toBeNull();
    expect(layout.heading).not.toBeNull();
    expect(layout.hub).not.toBeNull();
    expect(layout.hubHeading).not.toBeNull();
    for (const [label, fontSize] of Object.entries(layout.textSizes)) {
      expect(fontSize, viewport.name + " " + label + " must remain readable").toBeGreaterThanOrEqual(11);
    }
    expect(layout.textSizes.terms, viewport.name + " terms must meet the 12px body-text floor").toBeGreaterThanOrEqual(12);
    expect(layout.textSizes.quoteSmall, viewport.name + " quote context must meet the 12px body-text floor").toBeGreaterThanOrEqual(12);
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

test("Flow D retargets card artwork transitions when interrupted around 30% and 70%", async ({ page }) => {
  const mock = await mockSupabase(page, {});
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });

  const card = page.locator(".public-hub-card").first();
  const artwork = card.locator(".public-hub-art");
  await expect(card).toBeVisible();
  await page.addStyleTag({
    content: ".public-hub-card .public-hub-art { transition-duration: 3000ms !important; }",
  });

  const initialFilter = await artwork.evaluate((element) => getComputedStyle(element).filter);
  const transition = () => artwork.evaluate((element) => {
    const active = element.getAnimations().find((animation) =>
      animation.constructor.name === "CSSTransition" &&
      animation.transitionProperty === "filter" &&
      animation.playState === "running"
    );
    const timing = active?.effect?.getComputedTiming();
    const duration = Number(timing?.duration);
    const elapsed = Number(active?.currentTime);
    // getComputedTiming().progress includes easing; measure elapsed time directly.
    return {
      running: Boolean(active),
      progress: Number.isFinite(elapsed) && Number.isFinite(duration) && duration > 0
        ? elapsed / duration
        : null,
      easedProgress: timing?.progress ?? null,
      filter: getComputedStyle(element).filter,
    };
  });
  const captureTransitionAt = (threshold) => artwork.evaluate((element, target) => new Promise((resolve) => {
    const sample = () => {
      const active = element.getAnimations().find((animation) =>
        animation.constructor.name === "CSSTransition" &&
        animation.transitionProperty === "filter" &&
        animation.playState === "running"
      );
      if (!active) {
        requestAnimationFrame(sample);
        return;
      }
      const timing = active.effect?.getComputedTiming();
      const duration = Number(timing?.duration);
      const elapsed = Number(active.currentTime);
      const progress = Number.isFinite(elapsed) && Number.isFinite(duration) && duration > 0
        ? elapsed / duration
        : null;
      if (progress !== null && progress >= target) {
        // Freeze at the observed frame so the test runner cannot overshoot the
        // intended checkpoint while crossing the browser/Playwright boundary.
        active.pause();
        resolve({
          wasRunning: true,
          playState: active.playState,
          progress,
          easedProgress: timing?.progress ?? null,
          filter: getComputedStyle(element).filter,
        });
        return;
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }), threshold);

  await card.hover();
  const atThirtyPercent = await captureTransitionAt(0.3);
  expect(atThirtyPercent.progress).toBeLessThan(0.55);
  expect(atThirtyPercent.wasRunning).toBe(true);
  expect(atThirtyPercent.playState).toBe("paused");

  await page.mouse.move(1, 1);
  await expect.poll(async () => (await transition()).running, {
    timeout: 1500,
    intervals: [16, 32, 64],
  }).toBe(true);
  expect((await transition()).filter).not.toBe("");

  await card.hover();
  const atSeventyPercent = await captureTransitionAt(0.7);
  expect(atSeventyPercent.progress).toBeLessThanOrEqual(0.95);
  expect(atSeventyPercent.wasRunning).toBe(true);
  expect(atSeventyPercent.playState).toBe("paused");

  await page.mouse.move(1, 1);
  await expect.poll(async () => (await transition()).running, {
    timeout: 1500,
    intervals: [16, 32, 64],
  }).toBe(true);
  expect((await transition()).filter).not.toBe("");

  await page.waitForTimeout(3050);
  expect((await transition()).running).toBe(false);
  expect(await artwork.evaluate((element) => getComputedStyle(element).filter)).toBe(initialFilter);
  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});

test("Flow D keeps home artwork static and clips the gold access-card accent to its rounded surface", async ({ page }) => {
  const mock = await mockSupabase(page, {});
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });

  const motion = await page.locator(".public-hub-art").evaluateAll((cards) => {
    const animations = [];
    for (const card of cards) {
      const targets = [card, ...card.querySelectorAll("*")];
      for (const target of targets) {
        for (const pseudo of [null, "::before", "::after"]) {
          const style = getComputedStyle(target, pseudo);
          if (style.animationName !== "none") {
            animations.push({
              name: style.animationName,
              pseudo,
              target: target.tagName,
            });
          }
        }
      }
    }
    return { cardCount: cards.length, animations };
  });
  const readAccent = (element) => {
    const style = getComputedStyle(element);
    return {
      borderWidth: style.borderTopWidth,
      borderColor: style.borderTopColor,
      image: style.backgroundImage,
      size: style.backgroundSize,
      radius: style.borderTopLeftRadius,
    };
  };
  const desktopAccent = await page.locator(".canyon-auth-card").evaluate(readAccent);

  expect(motion.cardCount).toBe(3);
  expect(motion.animations).toEqual([]);
  expect(desktopAccent).toEqual({
    borderWidth: "1px",
    borderColor: "rgba(231, 190, 67, 0.55)",
    image: "linear-gradient(rgb(231, 190, 67), rgb(231, 190, 67))",
    size: "100% 4px",
    radius: "24px",
  });

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileAccent = await page.locator(".canyon-auth-card").evaluate(readAccent);
  expect(mobileAccent.borderWidth).toBe("1px");
  expect(mobileAccent.size).toBe("100% 4px");
  expect(mobileAccent.radius).toBe("18px");
  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});

test("Flow D enforces the 180ms and 2px public-card motion budget", async ({ page }) => {
  const mock = await mockSupabase(page, {});
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });

  const card = page.locator(".public-hub-card").first();
  await expect(card).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  const cardMotion = await card.evaluate((element) => {
    const style = getComputedStyle(element);
    const durations = style.transitionDuration.split(",").map((value) => {
      const duration = Number.parseFloat(value);
      return value.trim().endsWith("ms") ? duration : duration * 1000;
    });
    return { durations, top: element.getBoundingClientRect().top };
  });
  expect(cardMotion.durations).toEqual([180, 180, 180]);

  await card.hover();
  const readLift = () => card.evaluate((element) => element.getBoundingClientRect().top);
  await expect.poll(async () => cardMotion.top - await readLift(), {
    timeout: 1500,
    intervals: [16, 32, 64],
  }).toBeGreaterThanOrEqual(1.7);
  const lift = cardMotion.top - await readLift();
  expect(lift).toBeLessThanOrEqual(2.3);
  await page.mouse.move(1, 1);

  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });
  const categoryArt = page.locator(".pps-category-art").first();
  await expect(categoryArt).toBeVisible();
  const categoryDurations = await categoryArt.evaluate((element) =>
    getComputedStyle(element).transitionDuration.split(",").map((value) => {
      const duration = Number.parseFloat(value);
      return value.trim().endsWith("ms") ? duration : duration * 1000;
    })
  );
  expect(categoryDurations).toEqual([180, 180]);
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

test("Flow D preserves non-spatial public feedback when motion is reduced", async ({ page }) => {
  const mock = await mockSupabase(page, {});
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-welcome-loader")).toBeHidden({ timeout: 10000 });

  const card = page.locator(".public-hub-card").first();
  await expect(card).toBeVisible();
  const readFeedback = (locator) => locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      properties: style.transitionProperty.split(",").map((item) => item.trim()),
      durationsMs: style.transitionDuration.split(",").map((value) => {
        const duration = Number.parseFloat(value);
        return value.trim().endsWith("ms") ? duration : duration * 1000;
      }),
      transform: style.transform,
    };
  });
  const cardFeedback = await readFeedback(card);
  expect(cardFeedback.properties).toEqual(expect.arrayContaining(["background-color", "border-color", "color", "opacity"]));
  expect(cardFeedback.durationsMs.length).toBeGreaterThan(0);
  expect(cardFeedback.durationsMs.every((duration) => Math.abs(duration - 120) < 0.01)).toBe(true);
  expect(cardFeedback.transform).toBe("none");
  await card.hover();
  expect((await readFeedback(card)).transform).toBe("none");

  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });
  const navButton = page.locator(".public-page-nav button").filter({ hasText: "Votaciones" }).first();
  await expect(navButton).toBeVisible();
  const navFeedback = await readFeedback(navButton);
  expect(navFeedback.properties).toContain("color");
  expect(navFeedback.durationsMs.length).toBeGreaterThan(0);
  expect(navFeedback.durationsMs.every((duration) => Math.abs(duration - 120) < 0.01)).toBe(true);
  expect(navFeedback.transform).toBe("none");
  await navButton.hover();
  expect((await readFeedback(navButton)).transform).toBe("none");
  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});
