#!/usr/bin/env python3
"""Exercise the real P.P.S. preview with the original webapp-testing Skill runtime."""
from __future__ import annotations

import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("PPS_PREVIEW_URL", "http://127.0.0.1:4173/P.P.S/")
CHROME_PATH = os.environ.get("CHROME_PATH")
OUTPUT = Path("artifacts/skills-audit/webapp-testing")
OUTPUT.mkdir(parents=True, exist_ok=True)

VIEWPORTS = [
    {"name": "desktop-1440", "width": 1440, "height": 900},
    {"name": "desktop-1366", "width": 1366, "height": 900},
    {"name": "desktop-1024", "width": 1024, "height": 768},
    {"name": "tablet-768", "width": 768, "height": 1024},
    {"name": "mobile-430", "width": 430, "height": 900},
    {"name": "mobile-390", "width": 390, "height": 844},
    {"name": "mobile-360", "width": 360, "height": 800},
    {"name": "mobile-320", "width": 320, "height": 640},
]
results = []
page_errors = []

def wait_for_finite_animations(page) -> None:
    """Wait for finite CSS/Web Animations to finish without sleeping for a fixed duration."""
    page.evaluate("""async () => {
      const pending = document.getAnimations({subtree: true}).filter(animation => {
        const timing = animation.effect?.getComputedTiming?.();
        return timing && Number.isFinite(timing.endTime) && animation.playState !== 'finished';
      });
      await Promise.all(pending.map(animation => animation.finished.catch(() => undefined)));
    }""")

def wait_for_welcome_loader(page, label: str, timeout_ms: int = 5000) -> dict:
    """Wait for the one-time welcome overlay to finish before inspecting or capturing the page."""
    loader = page.locator(".pps-welcome-loader")
    if loader.count() == 0:
        return {"status": "not-present", "label": label}

    # Match the product's own welcome contract: the overlay must reach is-hidden,
    # then be non-visible. Merely waiting for the app shell is not sufficient.
    page.wait_for_function("""() => {
      const node = document.querySelector(".pps-welcome-loader");
      return !node || node.classList.contains("is-hidden");
    }""", timeout=timeout_ms)
    loader.wait_for(state="hidden", timeout=timeout_ms)

    state = page.evaluate("""() => {
      const node = document.querySelector(".pps-welcome-loader");
      if (!node) return {present: false, visible: false, className: null};
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      const visible = style.display !== "none" && style.visibility !== "hidden" &&
        Number(style.opacity) > 0.01 && rect.width > 0 && rect.height > 0;
      return {
        present: true,
        visible,
        className: node.className,
        display: style.display,
        visibility: style.visibility,
        opacity: Number(style.opacity),
        width: rect.width,
        height: rect.height
      };
    }""")
    if state["visible"]:
        raise AssertionError(f"{label}: welcome overlay still covers the page: {state}")
    return {"status": "hidden", "label": label, **state}


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        headless=True,
        executable_path=CHROME_PATH or playwright.chromium.executable_path,
    )
    for viewport in VIEWPORTS:
        page = browser.new_page(
            viewport={"width": viewport["width"], "height": viewport["height"]},
            device_scale_factor=1,
            is_mobile=viewport["width"] <= 430,
            has_touch=viewport["width"] <= 430,
        )
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        response = page.goto(BASE_URL, wait_until="domcontentloaded", timeout=30000)
        if response is None or response.status >= 400:
            raise AssertionError(f"{viewport['name']}: preview did not return a successful document")
        page.locator(".canyon-auth-card").wait_for(state="visible", timeout=15000)
        page.get_by_role("heading", level=1).wait_for(state="visible")
        welcome_state = wait_for_welcome_loader(page, viewport["name"])
        page.wait_for_function("""() => {
          const nodes = [...document.querySelectorAll('.canyon-pitch .rv, .canyon-auth-card')];
          return nodes.length > 0 && nodes.every(node =>
            node.getAnimations().every(animation =>
              animation.playState === 'finished' || animation.playState === 'idle'
            )
          );
        }""", timeout=10000)
        # CSS animation delays can leave not-yet-started reveal animations idle.
        # Wait through the longest hero/card delay so captures reflect the settled UI.
        wait_for_finite_animations(page)
        if viewport["width"] > 560:
            page.locator(".canyon-quote").wait_for(state="visible", timeout=5000)
        if viewport["width"] >= 900:
            page.locator(".canyon-footerline").wait_for(state="visible", timeout=5000)
        if page.locator(".public-hub-card").count() != 3:
            raise AssertionError(f"{viewport['name']}: expected the three public voting categories")

        metrics = page.evaluate("""() => {
          const bounds = (selector) => {
            const node = document.querySelector(selector);
            if (!node) return null;
            const rect = node.getBoundingClientRect();
            return {x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom,
              width: rect.width, height: rect.height};
          };
          const paintState = (selector) => {
            const node = document.querySelector(selector);
            if (!node) return null;
            const style = getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            return {
              display: style.display,
              visibility: style.visibility,
              opacity: Number(style.opacity),
              animationName: style.animationName,
              transform: style.transform,
              width: rect.width,
              height: rect.height
            };
          };
          return {
            viewportWidth: document.documentElement.clientWidth,
            documentWidth: document.documentElement.scrollWidth,
            heroTitle: bounds('.canyon-pitch h1'),
            accessCard: bounds('.canyon-auth-card'),
            accessAction: bounds('.canyon-auth-card .canyon-email-submit'),
            publicCards: document.querySelectorAll('.public-hub-card').length,
            heroQuote: bounds('.canyon-quote'),
            heroFooterline: bounds('.canyon-footerline'),
            heroQuoteStyle: paintState('.canyon-quote'),
            heroFooterlineStyle: paintState('.canyon-footerline')
          };
        }""")
        if metrics["documentWidth"] > metrics["viewportWidth"] + 1:
            raise AssertionError(f"{viewport['name']}: horizontal overflow {metrics}")
        if not metrics["heroTitle"] or not metrics["accessCard"] or not metrics["accessAction"]:
            raise AssertionError(f"{viewport['name']}: required landing content is missing")
        def fully_painted(state):
            return bool(
                state
                and state["display"] != "none"
                and state["visibility"] == "visible"
                and state["opacity"] >= 0.95
                and state["width"] > 0
                and state["height"] > 0
            )
        if viewport["width"] > 560 and not fully_painted(metrics["heroQuoteStyle"]):
            raise AssertionError(f"{viewport['name']}: hero quote exists but is not visibly painted: {metrics['heroQuoteStyle']}")
        if viewport["width"] >= 900 and not fully_painted(metrics["heroFooterlineStyle"]):
            raise AssertionError(f"{viewport['name']}: desktop hero footerline is not visibly painted: {metrics['heroFooterlineStyle']}")
        if viewport["width"] <= 390 and metrics["accessAction"]["bottom"] > viewport["height"] + 1:
            raise AssertionError(f"{viewport['name']}: student access action falls below the first screen")

        if viewport["width"] == 1440:
            (OUTPUT / "rendered-home.html").write_text(page.content(), encoding="utf-8")
        page.screenshot(
            path=str(OUTPUT / f"app-{viewport['name']}.png"),
            full_page=True,
        )
        results.append({"viewport": viewport, "status": "passed", "metrics": metrics,
                        "welcome_overlay": welcome_state})
        page.close()

    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.emulate_media(reduced_motion="reduce")
    page.goto(BASE_URL, wait_until="domcontentloaded", timeout=30000)
    page.locator(".canyon-auth-card").wait_for(state="visible", timeout=15000)
    reduced_welcome_state = wait_for_welcome_loader(page, "mobile-390-reduced-motion", timeout_ms=3000)
    motion = page.locator(".canyon-pitch .rv").evaluate_all("""nodes => nodes.map(node => ({
      opacity: getComputedStyle(node).opacity,
      animationName: getComputedStyle(node).animationName,
      transform: getComputedStyle(node).transform
    }))""")
    if not motion or any(item["opacity"] != "1" or item["animationName"] != "none" for item in motion):
        raise AssertionError(f"Reduced-motion hero state is not static and readable: {motion}")
    hub_motion = page.locator(".public-hub-art").evaluate_all("""nodes => nodes.flatMap(node => [
      getComputedStyle(node).animationName,
      getComputedStyle(node, '::before').animationName,
      getComputedStyle(node, '::after').animationName,
      ...[...node.querySelectorAll('*')].map(child => getComputedStyle(child).animationName)
    ])""")
    if len(hub_motion) < 3 or any(name != "none" for name in hub_motion):
        raise AssertionError(f"Reduced-motion category artwork still animates: {hub_motion}")
    page.screenshot(path=str(OUTPUT / "app-mobile-reduced-motion.png"), full_page=True)
    page.close()

    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.goto(BASE_URL, wait_until="domcontentloaded", timeout=30000)
    page.locator(".canyon-auth-card").wait_for(state="visible", timeout=15000)
    keyboard_welcome_state = wait_for_welcome_loader(page, "desktop-1440-keyboard", timeout_ms=5000)
    page.locator(".skip-link").wait_for(state="attached", timeout=10000)
    page.keyboard.press("Tab")
    focused = page.evaluate("""() => ({
      href: document.activeElement?.getAttribute('href'),
      text: document.activeElement?.textContent?.trim()
    })""")
    if focused.get("href") != "#main-content" or focused.get("text") != "Saltar al contenido":
        raise AssertionError(f"First keyboard stop should be the skip link, got {focused!r}")
    page.keyboard.press("Enter")
    page.wait_for_function("document.activeElement?.id === 'main-content'", timeout=5000)
    main_id = page.evaluate("document.activeElement?.id")
    if main_id != "main-content":
        raise AssertionError(f"Skip link should focus #main-content, got {main_id!r}")
    page.close()

if page_errors:
    raise AssertionError(f"Uncaught browser exceptions: {page_errors}")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        headless=True,
        executable_path=CHROME_PATH or playwright.chromium.executable_path,
    )
    public_page_results = []
    for viewport in VIEWPORTS:
        for route, hero_selector, expected_nav, screenshot_prefix in [
            ("votaciones", ".pps-public-page-hero.pps-voting-page-hero", "Votaciones", "votaciones"),
            ("resultados", ".pps-public-page-hero.pps-results-hero", "Resultados", "resultados"),
        ]:
            page = browser.new_page(
                viewport={"width": viewport["width"], "height": viewport["height"]},
                device_scale_factor=1,
                is_mobile=viewport["width"] <= 430,
                has_touch=viewport["width"] <= 430,
            )
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            response = page.goto(f"{BASE_URL}#{route}", wait_until="domcontentloaded", timeout=30000)
            if response is None or response.status >= 400:
                raise AssertionError(f"{viewport['name']} {route}: preview did not return a successful document")
            page.locator(hero_selector).wait_for(state="visible", timeout=15000)
            page.locator(".pps-welcome-loader").wait_for(state="hidden", timeout=5000)
            page.wait_for_function(
                "() => document.querySelector('.public-category-section') || document.querySelector('.content-panel:not(.public-loading)') || document.querySelector('.public-retry-action')",
                timeout=15000,
            )
            if page.locator(".public-retry-action").count():
                raise AssertionError(f"{viewport['name']} {route}: public Supabase query returned an error state")
            wait_for_finite_animations(page)
            metrics = page.evaluate("""(selector) => {
              const hero = document.querySelector(selector);
              const rect = hero.getBoundingClientRect();
              const style = getComputedStyle(hero);
              const title = hero.querySelector('h1');
              return {
                viewportWidth: window.innerWidth,
                documentWidth: document.documentElement.scrollWidth,
                heroLeft: rect.left,
                heroRight: rect.right,
                heroWidth: rect.width,
                heroRadius: style.borderRadius,
                heroPadding: style.padding,
                titleFontSize: title ? getComputedStyle(title).fontSize : null,
                activeNavigation: document.querySelector('.public-page-nav button.is-active span:last-child')?.textContent?.trim() || null,
                emptyArtwork: [...document.querySelectorAll('.pps-category-empty .pps-category-art')].map(node =>
                  [...node.classList].find(name => name.startsWith('pps-category-art-')) || null
                )
              };
            }""", hero_selector)
            if metrics["documentWidth"] > metrics["viewportWidth"] + 1:
                raise AssertionError(f"{viewport['name']} {route}: horizontal overflow {metrics}")
            if metrics["heroLeft"] < -1 or metrics["heroRight"] > viewport["width"] + 1:
                raise AssertionError(f"{viewport['name']} {route}: hero is clipped by viewport {metrics}")
            if metrics["activeNavigation"] != expected_nav:
                raise AssertionError(f"{viewport['name']} {route}: incorrect active navigation {metrics['activeNavigation']!r}")
            page.screenshot(
                path=str(OUTPUT / f"{screenshot_prefix}-{viewport['name']}.png"),
                full_page=True,
            )
            public_page_results.append({"viewport": viewport, "route": route, "status": "passed", "metrics": metrics})
            page.close()

        # The administrative gateway is a real, unauthenticated production-build view.
        page = browser.new_page(
            viewport={"width": viewport["width"], "height": viewport["height"]},
            device_scale_factor=1,
            is_mobile=viewport["width"] <= 430,
            has_touch=viewport["width"] <= 430,
        )
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        response = page.goto(f"{BASE_URL}#admin", wait_until="domcontentloaded", timeout=30000)
        if response is None or response.status >= 400:
            raise AssertionError(f"{viewport['name']} admin access: preview did not return a successful document")
        page.locator(".admin-gateway-card").wait_for(state="visible", timeout=15000)
        page.locator(".pps-welcome-loader").wait_for(state="hidden", timeout=5000)
        page.locator("#gateway-email").wait_for(state="visible", timeout=5000)
        admin_metrics = page.evaluate("""() => {
          const gateway = document.querySelector('.admin-gateway');
          const card = document.querySelector('.admin-gateway-card');
          const rect = card.getBoundingClientRect();
          return {
            viewportWidth: window.innerWidth,
            documentWidth: document.documentElement.scrollWidth,
            cardLeft: rect.left,
            cardRight: rect.right,
            cardWidth: rect.width,
            pageBefore: getComputedStyle(gateway, '::before').display,
            pageAfter: getComputedStyle(gateway, '::after').display,
            cardAfter: getComputedStyle(card, '::after').display,
            backgroundImage: getComputedStyle(gateway).backgroundImage
          };
        }""")
        if admin_metrics["documentWidth"] > admin_metrics["viewportWidth"] + 1:
            raise AssertionError(f"{viewport['name']} admin access: horizontal overflow {admin_metrics}")
        if admin_metrics["cardLeft"] < -1 or admin_metrics["cardRight"] > viewport["width"] + 1:
            raise AssertionError(f"{viewport['name']} admin access: form is clipped by viewport {admin_metrics}")
        if any(admin_metrics[key] != "none" for key in ["pageBefore", "pageAfter", "cardAfter"]):
            raise AssertionError(f"{viewport['name']} admin access: obsolete decorative ring remains {admin_metrics}")
        page.screenshot(path=str(OUTPUT / f"admin-access-{viewport['name']}.png"), full_page=True)
        public_page_results.append({"viewport": viewport, "route": "admin-access", "status": "passed", "metrics": admin_metrics})
        page.close()

    results_reduced_motion = {}
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.emulate_media(reduced_motion="reduce")
    page.goto(f"{BASE_URL}#resultados", wait_until="domcontentloaded", timeout=30000)
    page.locator(".pps-welcome-loader").wait_for(state="hidden", timeout=5000)
    page.locator(".pps-results-hero-number").wait_for(state="visible", timeout=15000)
    page.wait_for_function(
        "() => document.querySelector('.public-category-section') || document.querySelector('.content-panel:not(.public-loading)') || document.querySelector('.public-retry-action')",
        timeout=15000,
    )
    if page.locator(".public-retry-action").count():
        raise AssertionError("Reduced-motion Results page could not load its public data")
    results_reduced_motion = page.locator(".pps-results-hero-number").evaluate("""node => ({
      animationName: getComputedStyle(node).animationName,
      opacity: Number(getComputedStyle(node).opacity),
      transform: getComputedStyle(node).transform
    })""")
    if results_reduced_motion["animationName"] != "none" or results_reduced_motion["opacity"] < 0.95:
        raise AssertionError(f"Results hero is not static and visible with reduced motion: {results_reduced_motion}")
    page.screenshot(path=str(OUTPUT / "resultados-mobile-reduced-motion.png"), full_page=True)
    page.close()


if page_errors:
    raise AssertionError(f"Uncaught browser exceptions across public/admin routes: {page_errors}")

report = {
    "skill": "webapp-testing",
    "target": "real P.P.S. production-build preview",
    "base_url": BASE_URL,
    "status": "executed-and-passed",
    "runtime": "Python Playwright with the exact CI Chromium executable",
    "viewports": results,
    "public_pages_and_admin_access": public_page_results,
    "welcome_overlay": {
        "initial_home_viewports": [item.get("welcome_overlay") for item in results],
        "reduced_motion_home": reduced_welcome_state,
        "keyboard_navigation_home": keyboard_welcome_state,
        "contract": "is-hidden class and non-visible state required before home screenshots"
    },
    "reduced_motion": "passed",
    "category_art_reduced_motion": "passed",
    "results_reduced_motion": results_reduced_motion,
    "keyboard_skip_link": "passed",
    "page_errors": page_errors,
}
(OUTPUT / "app-result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"status": report["status"], "viewports": [r["viewport"]["name"] for r in results],
                  "public_pages_and_admin_access": len(public_page_results),
                  "reduced_motion": report["reduced_motion"],
                  "category_art_reduced_motion": report["category_art_reduced_motion"],
                  "results_reduced_motion": report["results_reduced_motion"],
                  "keyboard_skip_link": report["keyboard_skip_link"],
                  "page_errors": page_errors}, ensure_ascii=False))
