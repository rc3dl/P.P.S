# 002 — Respect reduced motion in programmatic scrolling

- **Status**: IMPLEMENTED — reduced-motion verification passed in #934 through the existing visual-module-coverage.spec.js test at line 443; it captures both window.scrollTo and Element.scrollIntoView and asserts auto behavior.
- **Commit at plan authoring**: 1e0d7b6
- **Severity**: MEDIUM
- **Category**: Accessibility / scrolling

## Problem

App.jsx explicitly passed smooth behavior to window.scrollTo and Element.scrollIntoView. CSS scroll-behavior:auto cannot override an explicit JavaScript smooth behavior.

## Target

Use one helper that returns `auto` when `prefers-reduced-motion: reduce` is active and `smooth` otherwise. Apply it at all four programmatic scroll call sites.

## Boundaries

Keep route navigation and category targets unchanged; add no dependencies.

## Verification

Spy on both scroll APIs in Playwright with reduced motion enabled. Only `auto` may be recorded.
