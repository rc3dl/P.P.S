# 001 — Keep published results visible on first paint

- **Status**: IMPLEMENTED — first-paint E2E verification passed in #934 across 320, 390, 768, 1024 and 1440px.
- **Commit at plan authoring**: 1e0d7b6
- **Severity**: HIGH
- **Category**: Scroll reveal / content visibility

## Problem

ResultsPage enabled a document reveal class and an IntersectionObserver for result cards. CSS reduced offscreen cards to 12% opacity and translated them. A 320px full-page screenshot showed published proposals nearly invisible until a scroll event.

## Target

- Remove the reveal effects, classes, data attributes and hidden-opacity CSS.
- Keep results visible on first paint.
- Preserve a 220ms category-change transition by keying the active section to its category id.

## Boundaries

Do not change results queries, vote totals, publication visibility, category filtering, RLS or dependencies.

## Verification

Capture results at 320, 390, 768, 1024 and 1440px. Verify opacity 1 before scrolling and category switching remains animated once.
