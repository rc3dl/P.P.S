# 003 — Remove continuous decorative loops from operational UI

- **Status**: IMPLEMENTED IN CODE — CI passed in #933 and the follow-up regression checks passed in #937. The static 5px gold border is intentional and specified by this plan. Flow D semantic review remains pending.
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


## Follow-up — orphaned landing-template keyframes

An audit compared animation declarations with the current JSX surface. `.hero-copy`, `.hero-art` and `.art-orbit` are still used by public-page components, so their base layout and artwork declarations were preserved. `.placeholder-ring`, `.results-preview`, `.participate-band` and `.access-card-mark` are not rendered by the current route components. The obsolete `rise`/`fadeIn` declarations on login elements were superseded by `cardArrive`/`backdropIn`.

The #937 cleanup removes only unused keyframes and dead references: rise, fadeIn, orbitDrift, ringTurn, cardShimmer, softFloat and backgroundPan. Three empty no-op overrides (`.art-orbit{}`, `.orbit-two{}` and `.access-card-mark{}`) were also left behind by the earlier pass; this follow-up removes them and adds a regression assertion. Current P.P.S motion (revealRise, cardArrive, backdropIn, menuReveal and pps-* transitions) and active artwork geometry remain unchanged. No new animation is introduced and no visible behavior is intentionally changed.

