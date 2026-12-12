# P.P.S capability and test traceability

This is a source-derived inventory. It separates source-observed capabilities from flows that are actually covered by browser tests. Rendering a component is not proof that its backend contract, permission policy or transaction succeeds.

| Capability | Source path / modules | Existing safe test coverage | Remaining validation |
|---|---|---|---|
| Public home and navigation | `src/App.jsx`, `Home`, `PublicPageNav` | `navigation-and-forms.spec.js`; anchor/skip-link/keyboard checks in `accessibility-regressions.spec.js` | Full manual keyboard review in desktop/mobile, including all footer and admin navigation states. |
| Student email OTP request | `Home`, `sendEmailOtp` in `src/App.jsx` | Browser-native invalid email rejection; mocked auth service failure announcement | Positive OTP delivery/verification needs a disposable Supabase Auth project and synthetic accounts. Not run against production. |
| Student OTP verification | `verifyEmailOtp` in `src/App.jsx` | Form fields and error announcement contracts | Successful session creation, expired token and rate limiting need isolated Auth integration fixtures. |
| Student registration | `submitRegistration`, `register_student_participant` RPC | Source and form structure inspected; no live writes | Positive/negative RPC, duplicate identity and policy denial require isolated test database fixtures. |
| Student profile update | `src/profile/StudentProfile.jsx`, `App.updateStudentProfile`, `participants` update | Seven-scenario `tests/e2e/admin-proposals-profiles.spec.js` suite includes five allowed profile fields, own-row ID/user filters, Ñ group and same-session display using intercepted synthetic responses; Playwright run #38 passed | Verify RLS self-row enforcement, immutable email/user_id/role and field constraints with synthetic Supabase Auth identities. |
| Proposal list and category navigation | `VotingPage`, `voting_proposals`, `voting_options` | E2E with synthetic fixtures; loading/error/empty paths, category selection and responsive navigation | Live policy behaviour and expired/open/closed edge cases require a dedicated test backend. |
| Vote submission | `VotingPage.submitVote`, `votes.insert` | Source validation (comment length/whitespace) inspected; no real vote write | Eligible participant, duplicate key, rejected vote, network failure and post-submit persistence need synthetic DB/RLS fixtures. |
| Public results | `ResultsPage`, `vote_tallies` | Synthetic fixture values for multiple categories; cards/totals/empty states; responsive captures; reduced-motion check | Verify published/withdrawn transitions and aggregate view in isolated backend. |
| Admin authentication gateway | `AdminPage`, role lookup in `src/App.jsx` | Invalid email + intercepted OTP errors; live-region association | Positive login, expired session and unprivileged-account denial need Auth/role fixtures. |
| Admin overview and reporting | `src/admin/AdminDashboard.jsx` | Source inventory only | Dashboard data aggregation and exports need seeded test project. |
| Participant management | `AdminDashboard` full Owner edit; group-only Admin/Co-owner edit; `participants` update trigger | Unit permission matrix; seven-scenario `tests/e2e/admin-proposals-profiles.spec.js` covers Admin group-only PATCH and Owner full-field edit on a synthetic unlinked record; Playwright run #38 passed | Real RLS field-boundary, audit trigger, linked-email guard and student cross-row denial require isolated Supabase identities; no live write executed. |
| Proposal administration | `AdminDashboard`: atomic create, own draft edit/submit, Owner review/approve/return/reject, open/close/reopen, publish, image upload/cleanup | Unit capability matrix and static migration contract; seven-scenario `tests/e2e/admin-proposals-profiles.spec.js` covers Admin draft save/edit/submit, Owner approve/open, return-to-draft and reject with intercepted synthetic data; Playwright run #38 passed | Run RPC/Storage/unique-option and lifecycle transitions against isolated Postgres/Supabase; browser mocks do not verify RLS or Storage authorization. |
| Vote review | `AdminDashboard.reviewVote` / `review_vote` RPC; vote delete | Source inventory only | Approve/reject, double review, audit row, private comment exposure and role boundaries need isolated fixtures. |
| Team and invitation management | `admin_invites`, `user_roles`, `claim_admin_invite`; Owner/Co-owner invitation boundary | Unit permission matrix and static migration contract | Verify legacy invite claim ordering, owner immutability and all role transitions against isolated Supabase Auth/Postgres. |
| Admin audit log | `admin_audit_log` | Source inventory only | Assert each permitted mutation produces one appropriate log entry; check private payload boundaries. |
| Engineering approval gate | `.github/scripts/approval_gate.py`, manifest/archive/download helpers | Python gate/manifest/archive tests; real negative gate call; synthetic positive candidate fixture | Explicit deterministic concurrent revoke-vs-deploy harness remains outstanding. Deploy remains disabled. |

## Test layers currently configured

- Application: Playwright Chromium tests under `tests/e2e/`.
- Audit contracts: Python `unittest` tests for approval gate, manifest and candidate ZIP.
- KGE: Node built-in test runner under `tools/knowledge-graph/tests/*.test.mjs`.
- No Vitest/Jest suite is configured in the current `package.json`. A Node built-in suite is available through `npm run test:unit` for the role capability matrix and static migration contracts.
- No test mutates live Supabase data. Public voting/results tests intercept Supabase routes and return in-memory fixtures.
- Admin CRUD, actual Auth session flows, vote insert and role/RLS enforcement are intentionally not simulated as success merely because their UI exists.

## Synthetic fixture boundary

`tests/e2e/helpers/mock-supabase.js` intercepts `/rest/v1/**` and `/auth/v1/**` in the Playwright page before network access. It returns deterministic proposal, option and tally fixtures and rejects unlisted endpoints. It is a browser test harness, not a replacement for database integration tests. The production build remains configured with its normal application environment; the browser tests never execute write requests against real student data.


## Administrative changes on the isolated feature branch

The following source changes are present on `feature/admin-proposals-profiles-permissions`:
- Student **Mi perfil** screen and session state update.
- Centralized UI capability map for Owner, Co-owner, Admin and Student; admin navigation now filters directly from the same capability map.
- Admin/Co-owner group-only participant editing; Owner full participant management.
- Proposal lifecycle states and review controls.
- Atomic proposal + technical option creation RPC, single-option unique index and proposal image path tracking.
- Draft authoring, submission to Owner, Owner review decisions and Owner-only voting lifecycle controls.
- Prepared RLS, trigger, Storage and audit migration.

**Verification boundary:** the final branch-only validation run #38 passed on SHA `83488378e1cf27a2893a88fc9f53ed55e4578c22`: 19 Node unit/contract tests, Vite build and all 22 Playwright Chromium tests. The 7 new administrative/profile scenarios use synthetic fixtures and intercepted HTTP requests; they do not execute PostgreSQL or prove RLS/RPC/Storage authorization. The Supabase project could not be inspected through the available connection, no migration was applied, and real RLS/RPC/Storage behaviour remains unverified.