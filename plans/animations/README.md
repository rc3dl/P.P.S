# Animation plans

## Current status

| Plan | Focus | Status | Verification |
|---|---|---|---|
| [001 — Results first paint](001-results-first-paint.md) | Keep published result cards visible before scrolling | Implemented and verified | #934 passed |
| [002 — Reduced-motion scrolling](002-reduced-motion-scroll.md) | Use auto for both programmatic scroll APIs when reduced motion is active | Implemented and verified by the existing visual-module-coverage test; redundant guest-flow test removed | #934 passed |
| [003 — Decorative motion budget](003-decorative-motion-budget.md) | Remove continuous decorative loops from operational UI | Implemented; follow-up keyframe cleanup and regression checks passed in #937; independent Flow D semantic review remains pending | #937 success; semantic review pending |

## Dependency and execution order

The three plans have no hard dependency edges. Verify them in this order:

1. 001 — first-paint visibility across 320, 390, 768, 1024 and 1440px.
2. 002 — reduced-motion behavior for both programmatic scroll APIs, while preserving smooth behavior for normal preference.
3. 003 — static resting artwork, approved gold access-card accent, 180ms/2px hover budget and reduced-motion behavior.

## Review decisions

- The 5px gold top border on .canyon-auth-card is intentional and explicitly specified by plan 003 as the static replacement for the previous animated stripe. Keep it; generic one-sided-border heuristics do not override this accepted project decision.
- The duplicate, superseded pageEnter, menuReveal and pps-canyon-enter keyframe definitions were removed in commit adccecbe80a55c70717f7b94348d9ecdca6c4d33. The later effective declarations remain unchanged; this is cascade cleanup, not a new motion design.
- No new animation opportunity passed the frequency, purpose, reduced-motion and interruption gates in the Flow D review. Do not add motion to high-frequency category, navigation or voting controls.

No plan is marked fully verified until its exact Playwright checks pass on the same audited SHA. This directory is planning and decision history, not permission to introduce new animation.
