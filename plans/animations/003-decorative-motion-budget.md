# 003 — Remove continuous decorative loops from operational UI

- **Status**: IMPLEMENTED IN CODE — CI passed in #933; the static 5px gold border is an intentional replacement specified by this plan. Independent Flow D semantic review remains required.
- **Commit at plan authoring**: 1e0d7b6
- **Severity**: MEDIUM
- **Category**: Motion budget / performance

## Problem

Access cards, repeated category artwork and inner pages used continuous decorative loops. The auth card used an 8-second animated stripe; the admin access card used a shine sweep and 5px lift; persistent will-change hints were applied at rest.

## Target

- Replace the auth-card pseudo stripe with a static 5px gold border.
- Remove goldFlow, heroGoldBreathe, adminEntryBreathe, hub-art loops and inner-page float, including the decorative Votaciones hero ring.
- Remove persistent will-change from the two access cards.
- Keep hover/press feedback with 2px maximum lift and 180ms transitions.
- Preserve hero entrance and category-change feedback.

## Boundaries

Do not remove functional state feedback, focus rings, modal transitions or form validation. Add no motion libraries.

## Verification

Review the diff with review-animations; inspect home, admin access and category artwork at 320/768/1440px; verify reduced motion. The Votaciones hero ring must remain static at normal motion preference and is asserted by the public-hero E2E test.
