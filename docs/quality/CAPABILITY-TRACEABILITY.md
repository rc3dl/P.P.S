# P.P.S capability and test traceability

This is a source-derived inventory. It separates source-observed capabilities from flows that are actually covered by browser tests. Rendering a component is not proof that its backend contract, permission policy or transaction succeeds.

| Capability | Source path / modules | Existing safe test coverage | Remaining validation |
|---|---|---|---|
| Public home and navigation | `src/App.jsx`, `Home`, `PublicPageNav` | `navigation-and-forms.spec.js`; anchor/skip-link/keyboard checks in `accessibility-regressions.spec.js` | Full manual keyboard review in desktop/mobile, including all footer and admin navigation states. |
| Student email OTP request | `Home`, `sendEmailOtp` in `src/App.jsx` | Browser-native invalid email rejection; mocked auth service failure announcement | Positive OTP delivery/verification needs a disposable Supabase Auth project and synthetic accounts. Not run against production. |
| Student OTP verification | `verifyEmailOtp` in `src/App.jsx` | Form fields and error announcement contracts | Successful session creation, expired token and rate limiting need isolated Auth integration fixtures. |
| Student registration | `submitRegistration`, `register_student_participant` RPC | Source and form structure inspected; no live writes | Positive/negative RPC, duplicate identity and policy denial require isolated test database fixtures. |
| Proposal list and category navigation | `VotingPage`, `voting_proposals`, `voting_options` | E2E with synthetic fixtures; loading/error/empty paths, category selection and responsive navigation | Live policy behaviour and expired/open/closed edge cases require a dedicated test backend. |
| Vote submission | `VotingPage.submitVote`, `votes.insert` | Source validation (comment length/whitespace) inspected; no real vote write | Eligible participant, duplicate key, rejected vote, network failure and post-submit persistence need synthetic DB/RLS fixtures. |
| Public results | `ResultsPage`, `vote_tallies` | Synthetic fixture values for multiple categories; cards/totals/empty states; responsive captures; reduced-motion check | Verify published/withdrawn transitions and aggregate view in isolated backend. |
| Admin authentication gateway | `AdminPage`, role lookup in `src/App.jsx` | Invalid email + intercepted OTP errors; live-region association | Positive login, expired session and unprivileged-account denial need Auth/role fixtures. |
| Admin overview and reporting | `src/admin/AdminDashboard.jsx` | Source inventory only | Dashboard data aggregation and exports need seeded test project. |
| Participant management | `AdminDashboard`: create, CSV import, edit and delete | Source inventory only | Create/update/delete, CSV validation, duplicate rows and authorization matrix are not E2E-tested. |
| Proposal administration | `AdminDashboard`: create/edit/delete, open/close/reopen, publish/unpublish, image upload | Source inventory only | Storage errors, cleanup on partial failure, permission denial and lifecycle transitions need isolated storage/database. |
| Vote review | `AdminDashboard.reviewVote` / `review_vote` RPC; vote delete | Source inventory only | Approve/reject, double review, audit row, private comment exposure and role boundaries need isolated fixtures. |
| Team and invitation management | `admin_invites`, `user_roles`, `claim_admin_invite` | Role-conditioned source paths inspected | Owner/co-owner/admin permission matrix, invitation claim/revoke and role changes need an isolated test environment. |
| Admin audit log | `admin_audit_log` | Source inventory only | Assert each permitted mutation produces one appropriate log entry; check private payload boundaries. |
| Engineering approval gate | `.github/scripts/approval_gate.py`, manifest/archive/download helpers | Python gate/manifest/archive tests; real negative gate call; synthetic positive candidate fixture | Explicit deterministic concurrent revoke-vs-deploy harness remains outstanding. Deploy remains disabled. |

## Test layers currently configured

- Application: Playwright Chromium tests under `tests/e2e/`.
- Audit contracts: Python `unittest` tests for approval gate, manifest and candidate ZIP.
- KGE: Node built-in test runner under `tools/knowledge-graph/tests/*.test.mjs`.
- No Vitest/Jest suite is configured in the current `package.json`.
- No test mutates live Supabase data. Public voting/results tests intercept Supabase routes and return in-memory fixtures.
- Admin CRUD, actual Auth session flows, vote insert and role/RLS enforcement are intentionally not simulated as success merely because their UI exists.

## Synthetic fixture boundary

`tests/e2e/helpers/mock-supabase.js` intercepts `/rest/v1/**` and `/auth/v1/**` in the Playwright page before network access. It returns deterministic proposal, option and tally fixtures and rejects unlisted endpoints. It is a browser test harness, not a replacement for database integration tests. The production build remains configured with its normal application environment; the browser tests never execute write requests against real student data.


## Estado de implementación funcional — 12/12/2026

- Registro de estudiante sin aprobación manual; la revisión de votos sigue separada.
- Perfil del estudiante: edición de nombres, apellidos y grupo A–Y incluyendo Ñ mediante una RPC propia; la migración está versionada y requiere prueba en Supabase Preview.
- Directorio: orden español Grupo → Nombre, filtro por grupo y exportación con mitigación CSV formula injection.
- Participantes: edición de nombres, apellidos, grado/año, grupo y activación únicamente por Owner; Admin y Co-owner no modifican correo/identidad ni activación.
- Propuestas: creación atómica con opción inicial, borrador explícito, vista previa, envío a revisión, decisiones de Owner y apertura/cierre mediante RPC. La migración aún no se ha aplicado.
- Co-owner: tutorial persistente por cuenta en el navegador, reabrible desde Ayuda.
- Admin institucional: la migración limita a una cuenta Admin y una invitación pendiente; no se ha asignado ningún rol porque el correo de 2027 PPS Prom aún debe verificarse.
- Integración real de RPC/RLS/Storage pendiente de rama Supabase de pruebas; la producción se mantiene sin escrituras.


## Landing-page quality iteration — run #305 findings

The run #305 Skills probe recorded visual issues rather than failing the workflow. The follow-up changes unify the main CTA treatment, integrate the administration route into the primary navigation instead of leaving it as a detached header action (the footer route remains available), prevent the brand monogram badge from colliding with its letter, clarify the hero headline as a two-line student-voting proposition, add a persistent form status hint and strengthen keyboard focus visibility. A mobile navigation regression test now checks the 390px layout and document overflow.

The Skills suite also reports generic structural heuristics (full-screen section rhythm, root wrapper and footer nesting) that are not accepted blindly where they conflict with the actual single-page application structure. Those checks remain visible for human review; the product should not be distorted to satisfy arbitrary geometry at the expense of a compact, usable landing page.


## Student-only vote authorization migration contract

The migration `20261212230000_require_student_role_for_voting.sql` now has a CI static contract suite at `.github/scripts/test_student_vote_role_migration.py`. It checks the exact function signature, hardened execution context, Student role, active participant, open proposal/option/time window, grants, non-destructive scope and matching SQL database assertion. Passing this suite verifies the migration source shape only. The live SQL contract and positive/negative RLS/RPC behaviour still require the isolated P.P.S. Preview database; production remains read-only.


## Migration ledger drift — production read-only comparison

The P.P.S. production ledger contains 18 migrations. The current repository contains seven SQL migration files: six share names with remote entries but use different local version prefixes, twelve older remote migration names have no source file in the current tree, and the new Student-role migration is not recorded remotely. No migration push, repair, reset or production write was performed. The connected P.P.S. project has no existing Preview branches; runtime validation remains blocked until a separately authorized Preview environment is available.


## Landing-page refinement — run #312

Run #312 completed the full validation chain successfully: 32 Chromium E2E tests, nine Student-role migration source-contract tests, Graph Explorer, KGE, Skills integrity, Skills probes and candidate validation all passed. The visual consistency probe reduced its findings from 32 FAIL / 19 WARN in #305 to 24 FAIL / 16 WARN in #312.

The remaining FAIL set includes generic heuristics that are not adopted blindly (forcing every compact section to a full viewport, imposing a single-heading-per-screen rule, treating the React root div as a layout defect, and demanding one universal page grid). The next implementation pass addresses actionable issues: brand lockup wrapping, primary button consistency, visible keyboard focus, semantic footer placement, and Spanish probe metadata.


## Landing-page keyboard navigation — run #313 findings

Run #313 passed the full pipeline and reduced the design-taste report to 23 FAIL / 15 WARN. The remaining actionable issues are the email CTA's distinct border token, logo badge text participating in the brand link's line-wrap heuristic, a narrow-screen Administration label, and keyboard focus visibility during smooth scrolling. The next patch aligns the primary button border, moves the 27 mark into a decorative pseudo-element, shortens the mobile admin label while preserving its accessible name, and tests actual Tab navigation to proposal cards and the footer brand.


## Header wordmark heuristic refinement — run #314

The #314 Skills report reduced to 17 FAIL / 15 WARN. The only remaining non-structural FAIL was the wordmark link's line-wrap heuristic, even though the screenshot showed the logo and descriptor visually aligned. The header now renders the descriptor as a decorative CSS label while the linked wordmark text remains a single line; the footer retains its full semantic brand label.


## Desktop hero typography — run #315

Run #315 completed successfully. The Skills probe now reports 15 FAIL / 15 WARN, with zero FAIL at the 390px mobile viewport. All remaining FAILs are structural heuristics about section height, one-heading-per-screen, one universal container grid and top-aligned split columns; these are intentionally not forced where they would add empty space or damage the established editorial layout. The desktop hero headline is being tightened to two lines for better balance against the access card.


## Tablet viewport coverage — run #316

Run #316 passed the complete audit and retained 15 structural-only FAIL / 15 WARN, with zero mobile FAIL. The layout adapter now uses an explicit desktop 1440px, tablet 768px and mobile 390px matrix. A Chromium regression test checks tablet navigation, no horizontal overflow, and vertical separation of the hero copy and student access card.


## Tablet layout correction — run #317

The new 768px probe identified six real tablet-only issues: the stacked hero copy was left-aligned instead of centered, the footerline labels were spread across the row, the three public entry cards used a two-column grid with a stretched final card, and the hub section margin did not match the page grid. The follow-up aligns the stacked hero and card, centers the footerline, uses a balanced three-card tablet grid, and aligns section gutters to 5vw. The layout adapter now also captures 768px.


## Tablet grid refinement — run #318

The first 768px pass exposed two issues caused by the initial three-column tablet experiment: the artwork collided with the category labels, and the footerline's two labels were individually off-center. The grid now retains two columns and centers the third card at the same width as the first two; the footerline stacks and centers both labels. The tablet E2E test asserts equal card widths, centered placement, no overlap, and the page's horizontal bounds.


## Tablet artwork collision correction — run #319

The 768px visual evidence showed a genuine collision: `.public-hub-art` kept its 76px artwork while the tablet grid track was reduced to 56px (the earlier override mistakenly targeted `.public-hub-icon`, which these cards do not use). The tablet grid track now reserves 78px and the actual `.public-hub-art` keeps its 76×82px composition. The E2E regression test now measures the rendered artwork-to-copy gap on all three cards and requires at least 8px, in addition to equal card widths and centered placement.
