# Historical quality baseline — audit #107

## Exact provenance

- Repository: `rc3dl/P.P.S`
- Historical audited SHA: `0a141c1aa7368a608b7f5bb71e4ee5cc832075ba`
- Workflow run: `48986644884` (#107)
- Candidate artifact: `16622157004`
- Evidence artifact: `16621489798` (`pps-skills-evidence-107.zip`)
- Archived source report: `P.P.S/P.P.S/artifacts/skills-audit/taste-consistency/report.json` inside the evidence artifact.

This is a historical baseline. It is not a statement of the current `main` state. Re-run evidence from a current commit is required before a current claim is made.

## What the source report actually measured

The archived Taste report reports `FAIL: 45` and `WARN: 31`. Those are mixed visual-tool findings: contrast heuristics, layout, copy, animation and structural assumptions. They are **not** counts of WCAG failures. In particular, the probe uses 7:1 as one of its text contrast preferences. That is stricter than WCAG 2.2 AA's 4.5:1 minimum for normal text.

Recovered measured pairs include:

| Text surface | Recovered ratio | WCAG AA interpretation for normal text |
|---|---:|---|
| Step indicator muted text `#8B93B3` on white | 3.03:1 | Fail |
| Canyon divider `#838DB5` on white | 3.26:1 | Fail |
| Terms text `#747A96` on white | 4.22:1 | Fail |
| Public hub kicker `#9A790B` on `#F5F7FC` | 3.83:1 | Fail |
| Public hub results muted text `#74809B` on `#F5F7FC` | 3.69:1 | Fail |
| Public hub card body copy over the card/effect surface | 4.3:1 worst recorded sample | Fail |
| Canyon card description `#525A7D` on white | 6.73:1 | **Pass** AA; the Taste probe flagged it only under its stricter 7:1 preference |

The archive groups repeated selector hits and reports some measurements as repeated/related findings. It does not contain a separate machine-readable WCAG/axe report proving the briefing's historical “15 AA failures” total. The exact historical total of 15 WCAG AA failures is therefore **NO VERIFICABLE** from the recovered artifact. The individual pairs above are supported by the archived measurements.

## Focus, navigation and touch findings in the recovered report

The historical capture identified:
- An administrative access button that received focus while its visual content was hidden.
- Three public category cards with missing or weak focus indication (the report distinguishes one invisible state and weak changes around 1.39:1).
- Two brand anchors with `href="#inicio"` where the target was absent in the captured state.
- The home experience did not expose a skip link as the first keyboard stop.
- The student form did not have a reliable live announcement/status relationship in the measured markup.
- On mobile, the report measured the brand hit area around 119×35px, the results link around 147×25px and footer nav buttons around 25×25px; it also noted a clipped heading at the narrow 320px capture.

The briefing summarised three focus defects; the raw Taste report lists four affected focusable controls (admin access plus three category cards). This discrepancy is retained rather than collapsed into a single unqualified count.

## Current remediation/tests added since the baseline

The current source contains:
- A skip link to `#main-content`, a focusable main region, and the current home route target.
- Visible keyboard focus styling for the administrative access control and public cards.
- Live `role=status` / `role=alert` announcements and `aria-describedby` wiring in the student and admin OTP forms.
- Measured contrast regressions for the recovered text surfaces at 4.5:1.
- A project ergonomic 45px hit-area baseline for selected home, admin-entry, result and footer controls; the regression asserts at least 44 CSS pixels. This is a project comfort baseline, **not** a claim that WCAG 2.2 AA universally specifies 44px.
- Responsive checks at 1440px, 390px and 320px, including overflow assertions.
- Results and navigation E2E using browser-intercepted synthetic Supabase fixtures rather than production data.

The latest full audit must decide whether these remediations pass on the exact current SHA. A sampled test does not establish complete WCAG conformance across all authenticated dashboard states, every dynamic data value, every component, all browsers or assistive technologies. Screen-reader and permission-sensitive review still require dedicated manual or isolated integration testing.

## Historical browser evidence

The report and screenshots are in the archived evidence artifact; the original screenshots are not copied into this document. Look for:
- `1440-02-text-contrast.jpg`
- `1440-24-focus-visible.jpg`
- `390-04-tap-size.jpg`

All references to these images describe the #107 SHA above, not the current main branch.
