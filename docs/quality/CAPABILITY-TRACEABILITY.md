> **Actualización de vigencia — 15/12/2026:** última auditoría integral exitosa: #933, SHA `adccecbe80a55c70717f7b94348d9ecdca6c4d33`, 73/73 E2E, 24/24 unitarias y 65 baselines limpios con 3 decisiones `REVIEW_REQUIRED`. El intento #934 sobre `35870012552bd48133c2b1f328e3e72488f4b021` no fue elegible: App Quality falló únicamente en dos pruebas nuevas de invitado con fixture sin `status=open`; 74 E2E pasaron, incluida la prueba existente de reduced-motion, y la nueva prueba de first-paint pasó. Skills Probes y el planificador Flow D pasaron (13/28 Skills, workflow D); Candidate Validation quedó skipped. No hubo publicación. Los bloques históricos no describen automáticamente el HEAD actual.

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
| Vote review | `AdminDashboard.reviewVote` / `review_vote` RPC; `voting:review` permission | Synthetic E2E coverage of surrounding product flows; backend authorization is checked by Supabase | Verify delegated read/review/delete/export separately with isolated RLS fixtures; these are distinct capabilities. |
| Team, invitations and permission center | `admin_invites`, `user_roles`, `owner_list_staff_permissions`, `owner_set_staff_permissions`, `owner_reset_staff_permissions` | Owner can manage staff permissions in E2E; full permission/RLS matrix still needs isolated backend fixtures | Test every delegated permission against Supabase RLS/RPC, invitation claim/revoke and immutable Owner invariants in an isolated environment. |
| Admin audit log | `admin_audit_log` | Source inventory only | Assert each permitted mutation produces one appropriate log entry; check private payload boundaries. |
| Engineering publication gate | GitHub Environment + `.github/scripts/deployment_preflight.py`, manifest/archive/download helpers | 16 preflight tests, exact candidate provenance, audit attempt binding, reviewer/admin-bypass/main-only and duplicate-deployment contracts | Environment settings are rechecked by preflight; no deployment was triggered. |

| Owner permission center | `src/admin/OwnerPermissionsPanel.jsx`, `src/lib/permissions.js` and owner staff-permission RPCs | Owner permission panel interaction and basic delegated-role flow covered by E2E | Full adversarial permission matrix, cross-account denial, dangerous grants and revocation propagation require isolated Supabase integration fixtures. |

## Test layers currently configured

- Application: Playwright Chromium tests under `tests/e2e/`.
- Audit contracts: Python `unittest` tests for modular evidence, manifest, candidate ZIP and Environment-only deployment preflight.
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

The migration `20261213161552_require_student_role_for_voting.sql` has a CI static contract suite at `.github/scripts/test_student_vote_role_migration.py`. It checks the exact function signature, hardened execution context, Student role, active participant, open proposal/option/time window, grants, non-destructive scope and matching SQL database assertion. Passing this suite verifies the migration source shape only. The migration is applied to the authorized P.P.S. project; read-only SQL confirms Student guard and EXECUTE grants. No Preview branch exists, so no isolated preview was created.


## Migration ledger drift — production read-only comparison

The current P.P.S. production ledger contains 22 migrations. The repository contains ten SQL migration files, and all ten are present in the remote ledger; twelve older remote migration entries have no source file in the current tree. The four relevant recent migrations for ACL, Student-only voting and participant-directory security appear applied. No migration push, repair, reset or production write was performed in this reactivation. The connected P.P.S. project has no Preview branches; creating one requires separate cost approval.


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

## Tablet access completion and full quality cycle — runs #320–#322

### Changes on main

- `986f527` changes the student landing hero between 740px and 900px to a two-column layout. At 768×1024 the access card now fits in the first viewport, to the right of the campaign copy, without horizontal overflow.
- Run #321 initially exposed one obsolete E2E assertion that still required the hero copy to be horizontally centered. The screenshot showed the new layout was correct; the failing condition described the old design.
- `79fa668` updates the tablet E2E contract to assert the intended two-column geometry, left-aligned campaign copy, horizontal margins, 360px maximum card width, and full card visibility in the viewport.

### Validation evidence

- Run #320 (`49040783030`, SHA `505ef4d`): completed successfully. Its visual evidence identified the tablet auth-card clipping that was corrected by `986f527`.
- Run #321 (`49042153165`, SHA `986f527`): application E2E failed only at the obsolete centering assertion; syntax diagnostics passed. The failure was corrected in `79fa668`.
- Run #322 (`49042748325`, SHA `79fa668`): all jobs passed — app quality, security contracts, Skills integrity, KGE core, Graph Explorer, Skills probes, candidate validation, and final review. Workflow syntax diagnostics #75 also passed.
- The complete Chromium E2E suite recorded 33 passed, 0 skipped, 0 unexpected and 0 flaky tests. Build and unit tests passed.
- Candidate validation verified the exact built dist and its SHA-256 digest, then blocked four adversarial mismatches (wrong SHA, run, producer job and manifest hash). This was a candidate-only verification: no deployment was triggered and no publication occurred.

### Visual and Skills findings

- The layout adapter reported no page errors and no horizontal overflow at 1440×900, 768×1024 and 390×844. At tablet width the hero is exactly 1024px tall and the access form is visible in the first viewport.
- Taste consistency reported 15 desktop FAILs, 3 tablet WARNs and 7 mobile WARNs. The desktop FAILs are predominantly structural rules that require the starter template's `.wrap`, a one-heading-per-screen pattern, and fixed one- or two-viewport section heights. Those contracts do not describe this React SPA; screenshots do not confirm the proposed full-section resizing as a product defect, so no layout change was made merely to satisfy the checker.
- The remaining tablet/mobile warnings are low-severity scale, grid-rhythm and CTA-placement heuristics. The visual evidence does not show clipping, overlapping controls or broken reading order. Taste's layout-check probe still reports partial compatibility because its original checker assumes the starter template structure; the test-only adapter does not modify application files.
- UI/UX Pro Max data validation, React guidance and UX guideline probes passed. Webapp-testing helper validation passed. Impeccable continues to flag several deliberate accent/callout borders and a background-grid advisory; these are recorded for contextual review rather than removed indiscriminately.

## Supabase P.P.S audit — read-only, 2026-12-13

The Supabase project was identified by exact ref `arkojjyaqufiztrycksl`, project name `PPS`, in the Escuelas connection. Its URL matches `src/lib/supabase.js`. The Fia’O and unrelated projects in the Primary connection were not accessed. The P.P.S project is healthy; it has 18 recorded migrations and no development branches. No SQL DDL, DML, migration or Auth setting was changed.

Important grant semantics were checked at both table and column level. The app's public proposal and option queries are correctly supported by the narrow column-level SELECT grants in the applied proposal-access migration; the false table-level `has_table_privilege(..., 'SELECT')` result is intentional and is not a confirmed application defect. Owner result publication is likewise restricted to the `results_published` column. The private review columns are not selectable by `anon`.

The historical least-privilege finding was remediated by the applied migration `20261213161548_revoke_excess_public_table_privileges.sql`. The current security contracts and read-only verification found no excess API table privileges in the audited scope. RLS remains enabled; `registration_requests` intentionally has no policies and no anon/authenticated grants.

The Security Advisor reports leaked-password protection disabled (WARN). `registration_requests` has RLS enabled without policies (INFO), so row access is denied by RLS. The later read-only ACL inspection found separate excessive table-level grants (`TRUNCATE`, `REFERENCES`, `TRIGGER`) to `anon` and `authenticated` on public tables and in PostgreSQL default privileges. RLS does not govern `TRUNCATE`; the prepared ACL migration revokes these unnecessary grants. Twelve unused indexes are informational only and have not been removed. The current applied migration ledger contains 22 entries while this repository contains ten SQL migration files; all ten local files are represented in the ledger and twelve older remote entries have no source in the current tree. Do not fabricate the missing historical SQL.

### External controls and blockers

- GitHub reports `main.protected = false` and no repository rulesets. The branch-protection endpoint returned HTTP 403 to this integration, so required checks, force-push restrictions and branch deletion controls could not be configured or independently inspected.
- `.github/workflows/deploy.yml` remains an intentional fail-closed placeholder with no Pages write permission or deployment action. No deployment or publication was attempted.
- The P.P.S Supabase project has no isolated development branch. A branch quote was `$0.01344/hour`; creating one requires explicit cost approval. Until a preview database is available, no ACL migration or pending voting-role migration can be marked as tested.


## Public Data API table privilege remediation — prepared, not applied

The #323 read-only P.P.S audit found excess `TRUNCATE`, `REFERENCES`, `TRIGGER` and PostgreSQL 17 `MAINTAIN` privileges for `anon` and/or `authenticated` on public tables, plus matching default privileges for tables created by the `postgres` migration owner.

The remediation is applied and versioned in `supabase/migrations/20261213161548_revoke_excess_public_table_privileges.sql`. It revokes only those four unused administrative privileges from existing public base/partitioned tables and from future public tables created by `postgres`. It does not change ordinary row-level grants, RLS policies, RPCs or application data.

The matching runtime assertion is `supabase/tests/20261213005200_public_table_acl_contract.sql`; the CI static source contract is `.github/scripts/test_public_table_acl_migration.py`. The migration is recorded as applied in the exact P.P.S project. The current reactivation performed read-only verification only; no DDL/DML or migration operation was issued.


## Quality continuation — runs #324–#326

Run #324 (`49047938239`, source `3b7002c`) verified the 33-test Chromium suite (33 passed, 0 failed, 0 flaky, 0 skipped), but the Skills probe exposed a timing defect in its new keyboard check: it ran before React had mounted the skip link. Its screenshots also captured the finite hero entrance mid-animation. The probe is being corrected to wait for the app mount and animation completion.

The original copy-lint input was `dist/index.html`, which contains no rendered React copy (0 words). It is being changed to inspect a Playwright-captured rendered home document instead. The UI/UX Pro Max exploratory query was narrowed to student elections after its first search classified P.P.S. as Citizen Science; no suggested green palette or typography was adopted, preserving the established blue/gold identity.

Run #325 exposed a file-path mapping error between the new SQL ACL contract and this traceability document. Both files are being restored to their intended paths. The public-table ACL migration remains source-only and unapplied; no Supabase project or database was accessed.


## Iteración #326 — ejecución completa y revisión visual

- Commit auditado: `f7c1131e0d7a17bcd30be95199da8aa86675e3c8`.
- Workflow #326: `49048508212`, resultado global `success`; siete unidades verificadas.
- E2E de aplicación: 34 pasadas, 0 fallidas, 0 flaky, 0 omitidas.
- `webapp-testing`: cinco viewports, reduced-motion, skip-link, overflow y errores JS: todo pasó.
- `copy-lint` ahora inspecciona el DOM React renderizado: 197 palabras, cero hallazgos.
- Candidato Pages: `candidate_eligible=true`; ZIP, manifiesto y digest verificados. Simulación de gate aprobada con ocho casos negativos. No hubo despliegue ni publicación.
- La revisión visual encontró un único ajuste de contenido real: 92 palabras en el hero. Se acortó el texto redundante sin alterar identidad, institución, grado, ubicación ni propósito.
- Los avisos restantes de `design-taste-frontend` y `impeccable` se clasificaron: reglas de altura de sección y una-sección-por-pantalla no corresponden a este landing; el tamaño de títulos refleja jerarquía card/sección; los verbos españoles no son reconocidos por el linter inglés; las alertas de franjas/grilla corresponden a selectores legacy o a la tarjeta de acceso. No se ocultaron ni se desactivaron las comprobaciones.
- Pendientes externos: no se confirmó un proyecto Supabase Preview; las variables Supabase de CI permanecen vacías. La migración ACL sigue sin aplicar. La rama `main` no tiene protección confirmada (el endpoint de protección no está autorizado para lectura y no se encontraron rulesets).


## Iteración #327 — refinamiento de copy y verificación visual

- Commit: `159ab0d594ab156d2d93531bd22076fa4f14d2b1`.
- E2E: 34/34 pasadas; KGE core, Graph Explorer y contratos de seguridad pasaron.
- `copy-lint` inspeccionó el DOM React renderizado: 182 palabras, cero hallazgos. El aviso de longitud del hero desapareció tras reducir texto redundante.
- UI/UX Pro Max clasificó el producto como Government/Public Service y recomendó Accessible & Ethical. Se conservó la identidad P.P.S. azul/dorada; no se importó su paleta genérica.
- El verificador real volvió a fallar por una aserción demasiado amplia: `.canyon-footerline` se oculta deliberadamente en el breakpoint tablet de 768px. La cita del hero sí se mostró; se ajusta la aserción para exigir el footerline solo desde 900px. No es un defecto de la interfaz.
- El resto de avisos de ritmo/altura siguen clasificados como heurísticas incompatibles con una landing compacta; no se aumentará artificialmente el alto de secciones para silenciar el linter.


## Knowledge Graph review — snapshot #326

The actual repository snapshot was queried, not only the fixture graph used by the Graph Explorer UI tests:

- 4 capability nodes were discovered.
- 4 were counted as unimplemented because route-to-capability edges were marked `inferred`, despite an explicit route mapping in `src/App.jsx`.
- 451 nodes were unvalidated; capability test suites were only connected with low-confidence `related_to` edges, so the `tests` query returned no direct test suites for those capabilities.
- The snapshot had 0 `artifact` nodes and 0 `evidence`-type nodes; 20 evidence-dimension nodes represented execution history, not actual GitHub workflow artifacts.
- Spanish suite titles beginning `Resultados ·` were missed by the previous `/results/i` matcher.

The next graph iteration adds observed route implementation edges and explicit source-only E2E mappings. Those mappings deliberately remain `observed`, not `verified`; they do not assert that a run passed or that live Supabase/RLS was tested. The query report will execute node, connections, deps, tests, artifacts, evidence, path, unvalidated, unimplemented, impact and diff against the actual snapshot and its parent-commit baseline. Missing artifact ingestion will remain an explicit finding until it is connected safely.


## Iteraciones #328–#329 — verificación y correcciones pendientes

- #328, ejecución `49049748072`: las ocho unidades terminaron en `success`; 34/34 E2E, cinco viewports, reduced-motion, skip-link y cero errores de navegador. El candidato pasó su validación; no se desplegó.
- La inspección manual de las capturas #328 detectó que `.canyon-quote` y `.canyon-footerline` seguían transparentes por su estado de revelado, aunque Playwright los consideraba visibles por tener caja geométrica. Se retira únicamente la clase de revelado de esos dos elementos de apoyo; se conservan las animaciones del titular, descripción, tarjeta y demás microinteracciones. El probe ahora exige opacidad, visibilidad, tamaño y pintura efectiva.
- #329, ejecución `49049998943`: el nuevo mapeo del Knowledge Graph llegó a generar el snapshot, pero el informe de consultas falló porque asumía que `src/App.jsx` era un nodo `module`. El adaptador representa ese archivo como `file` y sus componentes como `component`; el script ahora consulta el componente `App` real. No se considera #329 una auditoría aprobada.


## Iteración #330 — hallazgos del Knowledge Graph y estado visual

- El cambio visual elimina el reveal defectuoso solo de la cita y la línea de identificación del hero; el titular, la descripción y la tarjeta conservan sus animaciones.
- El probe ahora verifica opacidad efectiva, visibilidad, anchura y altura, no solo que el elemento tenga un bounding box.
- La ejecución #330 encontró otro contrato real del CLI: `query node/connections/tests/deps/artifacts/evidence/path` devuelve objetos envoltorio (`node`, `connections`, `validatingTests`, `dependencies`, `artifacts`, `evidence`, `path`). El informe asumía arrays/objetos sin desenvolver y marcó falsamente suites como ausentes. Se corrige el consumidor respetando el contrato real.
- Para que `deps` tenga contenido verificable, la consulta usa el nodo `package.json`, que posee relaciones `depends_on`; no se inventan dependencias para el componente App.
- Hasta que #331 complete el ciclo, #330 no se considera aprobado ni candidato elegible.


## Iteración #332 — ampliación de cobertura visual de módulos

- Se añadió `tests/e2e/visual-module-coverage.spec.js` para capturar los seis módulos administrativos Owner y las pantallas de perfil, edición de perfil, votaciones y resultados del estudiante en 320, 390, 768, 1024 y 1440 px.
- La ejecución #332 (`49052839280`) falló antes de entrar al panel: los contextos creados con `browser.newPage` no heredan el `baseURL` del fixture `page`, por lo que `goto("#admin")` permanecía en `about:blank`. Es un defecto del test nuevo, no evidencia de un defecto del producto. Se corrigen todas las navegaciones para usar la URL de preview absoluta.
- El resto de unidades de #332 (seguridad, integridad de Skills, KGE y Graph Explorer) pasaron; candidate-validation quedó bloqueado por el fallo de app-quality. La suite visual de módulos aún no produjo capturas válidas; no se contabiliza como cobertura completada hasta que pase.


## Iteración #334 — correcciones de consistencia visual y hallazgos Impeccable

- Se retiraron reglas de pseudo-elementos de acento lateral obsoletas o ya ocultas: `.login-modal:before`, `.hero-access-card:before`, las franjas de módulos administrativos y la franja de tarjeta Owner. La línea horizontal de acento superior de la tarjeta Canyon se conserva deliberadamente: no es una barra lateral y funciona como detalle de identidad.
- Los avisos `.setup-note` y comentarios de revisión `.pps-vote-comment` pasan de una barra lateral a un borde completo, manteniendo su contraste y jerarquía.
- El contenedor `.public-hub-results` elimina 2px de padding lateral que causaban una desviación real de alineación. El icono de verificación de `.canyon-terms` se posiciona en el borde del bloque para centrar el texto sobre el eje real del contenedor.
- Se conserva el fondo de cuadrícula tenue del hero: es una textura exclusiva de la portada, de baja intensidad y alineada con la identidad de campaña; no es una cuadrícula aplicada a módulos de datos.
- La revisión de Taste clasifica como falsos positivos estructurales sus reglas SR-2/SR-4/SR-5/SR-6/SR-8: exigen secciones de 1–2 pantallas, una sola sección visible por viewport, un único `.wrap` y columnas top-aligned. P.P.S es una landing compacta con hero split centrado y shell propio; forzar esas reglas rompería el diseño y la jerarquía semántica. Se mantiene como mejora aplicable la alineación del bloque de resultados y del texto de verificación.
- Los avisos de botones por verbo inicial son una limitación de heurística inglesa ante los infinitivos de CTA habituales en español (`Acceder con Google`, `Enviar código de acceso`); no se altera el copy natural sin evidencia de confusión.


## Iteración #333 — autenticación sintética del panel

- La URL absoluta corrigió el primer defecto del test, pero #333 mostró que el fixture global `roles` devolvía dos filas a la consulta `maybeSingle()`. Supabase simulado respondió sin rol (PGRST116) y el panel correctamente rechazó la sesión.
- Se elimina el array de roles compartido: `mockSupabase({role})` ya crea exactamente una fila para el usuario de la sesión. Esto reproduce el contrato real de `user_roles.maybeSingle()` y evita falsos fallos de autorización.
- #333: app-quality falló solo en la nueva prueba de cobertura; seguridad, Skills integrity, KGE y Graph Explorer pasaron. La prueba no llegó a capturar módulos. Se repetirá con fixture de identidad corregido.


## Iteración #336 — navegación duplicada en contextos responsive

- La sesión de Owner ya se autentica correctamente tras eliminar el fixture de roles duplicado. #336 avanzó por el panel y capturó los primeros módulos, pero se detuvo al encontrar dos elementos con nombre accesible `Actividad`.
- La causa es la presencia de dos variantes responsive del menú administrativo en el DOM. El selector del test abarcaba ambas y violaba el modo estricto de Playwright; no es un error de navegación de la aplicación.
- El test ahora selecciona explícitamente el `nav[aria-label="Navegación administrativa"]` visible en el viewport actual, lo que también comprueba el menú real presentado en cada breakpoint.


## Iteración #337 — inspección visual de módulos administrativos

La ejecución #336 produjo capturas reales de los módulos Owner en móvil y tablet. La inspección visual encontró un defecto responsive que las comprobaciones de overflow no detectaban:

- En 320/390 px, la navegación horizontal auto-desplazaba el menú hasta el módulo activo. En Actividad, por ejemplo, los destinos iniciales quedaban fuera de pantalla y el usuario veía solo el final de "Votaciones y resultados", Administradores y Actividad, sin señal clara de desplazamiento.
- En 768 px, el sidebar de escritorio ocupaba 226 px y dejaba 542 px para formularios y tablas. El formulario de propuestas tenía campos y el control de imagen demasiado comprimidos; la tabla de revisión de votos también quedaba apretada.
- Se introduce un shell administrativo de tablet a 900 px: navegación en la franja superior y contenido a ancho completo. En teléfonos de hasta 560 px, los seis destinos se muestran en una cuadrícula estable de tres columnas y dos filas, evitando el menú oculto por scroll.
- La corrección conserva las seis rutas y los permisos por rol; no altera la lógica ni el backend. Debe verificarse con las capturas #338 en 320, 390, 768, 1024 y 1440 px.


## Iteración #338 — selector exacto de destinos administrativos

- #337 confirmó que incluso el menú visible contiene controles adicionales cuyo nombre accesible también incluye "Actividad"; el selector por texto seguía siendo ambiguo. Se cambia a una selección por el atributo `title` descriptivo definido en `NAV_ITEMS`, que identifica inequívocamente cada destino sin depender del texto anidado.
- La corrección visual de navegación móvil y el shell tablet de #338 siguen en evaluación; el selector del test no cambia la interfaz.


## Iteración #341 — resultados legibles, movimiento y tablas administrativas

### Hallazgos confirmados en #340

- La auditoría integral de 50 capturas pasó en cinco viewports, pero la página pública de resultados muestra el contenido de propuestas con opacidad 0.12 antes de que el usuario desplace hasta ellas. La captura completa del viewport de 320 px lo demuestra. El mecanismo de IntersectionObserver no es necesario para comprender el contenido y contradice la guía de no ocultar tarjetas en scroll.
- La tabla de revisión administrativa sigue superponiendo el nombre del estudiante con la columna de propuesta en 768 y 1024 px. Se convertirá en tarjetas con etiquetas explícitas hasta 1100 px; la tabla densa solo se conserva en escritorio amplio.
- El detector Impeccable aún reporta una franja pseudo-elemento superior en la tarjeta de acceso. Se sustituye por un borde superior dorado real, conservando el acento de marca sin un pseudo-elemento animado.
- El movimiento de desplazamiento explícito no respetaba `prefers-reduced-motion`: `scrollIntoView({behavior:"smooth"})` ignora el CSS `scroll-behavior:auto`. Se centraliza la preferencia y se añade prueba E2E que intercepta ambas APIs.
- Se reducen las animaciones decorativas continuas en la tarjeta de acceso, la tarjeta administrativa y las ilustraciones de categorías. Se mantienen la entrada inicial del hero, el movimiento por hover/press y la transición breve al cambiar de categoría.

### Planes de animación (según improve-animations)

- `plans/animations/001-results-first-paint.md`: eliminar el reveal por scroll y mantener una transición breve al cambiar categoría.
- `plans/animations/002-reduced-motion-scroll.md`: aplicar `auto` a scroll programático cuando el sistema solicita movimiento reducido.
- `plans/animations/003-decorative-motion-budget.md`: retirar bucles decorativos continuos y reducir elevaciones/tiempos de hover.

### Cobertura adicional

Se amplía la auditoría a los permisos reales del rol Co-owner y a las tres categorías de votación y resultados del estudiante en los cinco tamaños. El rol Admin ya está cubierto por la prueba de módulos agregada en #340.


## Iteración #350 — correcciones posteriores a la auditoría #349

- La prueba E2E heredada de `results.spec.js` todavía exigía la clase `.is-visible` y la reversibilidad del reveal por scroll. Esa expectativa quedó obsoleta al corregir el defecto visual. Se reemplaza por una aserción más fuerte: hero y tarjeta publicada mantienen opacidad 1 antes, durante y después del desplazamiento, sin atributos de reveal.
- La nueva cobertura Co-owner encontró overflow real a 320 px (documento 394 px). La cabecera del panel intentaba mostrar simultáneamente título, Ayuda/Tutorial, estado de sincronización y Actualizar. Se conserva el acceso a Ayuda y Actualizar y se oculta únicamente el texto redundante de sincronización en teléfonos estrechos.
- #349: Owner y Admin completaron los cinco viewports; Co-owner falló por ese overflow. El test de resultados falló por la expectativa antigua del reveal. Los módulos de estudiante y el test de movimiento reducido quedaron sin ejecutar por el modo serial. No se consideran aprobados hasta #350.


## Iteración #351 — ajustar la prueba de primera pintura al fixture público real

- #350 completó las cinco matrices de módulos: Owner, Admin, Co-owner y Estudiante; también pasó el test directo de movimiento reducido.
- La prueba de resultados dejó de fallar por el reveal, pero su selector de tarjeta asumía que la categoría inicial tenía propuestas publicadas. El fixture público de `results.spec.js` representa correctamente el estado "Aún no hay resultados de prendas"; no se debe inventar contenido ni alterar ese fixture para esta prueba.
- Se cambia la aserción a la región activa de categoría, que siempre existe y representa tanto el estado vacío como los resultados publicados. Se mantiene la comprobación de opacidad 1 antes y después del scroll.


## Iteración #358 — cierre visual, Skills y auditoría Supabase de solo lectura

### Código y evidencia visual

- Rama autorizada: `main`. Commit auditado: `f29a6322469cb7e9a2d3c7c9791706bc587f5a5b`. No se crearon ramas ni PR.
- La ejecución #358 (`49056618228`) terminó con todos los trabajos en `success`: `graph-explorer`, `kge-core`, `skills-integrity`, `security-contracts`, `app-quality`, `skills-probes`, `candidate-validation` y `finalize-review`.
- App-quality: 39/39 E2E, cero flaky, cinco tamaños (320, 390, 768, 1024 y 1440 px). La matriz conserva capturas de Owner (6 módulos), Admin (3), Co-owner (4) y Estudiante (perfil, edición, tres categorías de votación y tres de resultados).
- El candidato `pps-pages-candidate-358` fue descargado y verificado independientemente: manifiesto schema 2, identidad del productor, SHA-256 del ZIP y hashes de archivos. Las cuatro simulaciones negativas (SHA incorrecto, run incorrecto, productor incorrecto y manifiesto incorrecto) fueron rechazadas. `deployment_triggered=false`; `issue_1_modified=false`.
- Impeccable: cero hallazgos después de retirar el borde dorado de 5 px de la tarjeta redondeada. Se conserva el borde fino, la sombra y la jerarquía de la tarjeta.
- Webapp-testing y reduced-motion pasan. UI-UX Pro Max valida 12 archivos de dominio, 23 de stack y `ui-reasoning.csv`. Copy-lint no presenta hallazgos.
- Design-taste-frontend mantiene hallazgos estructurales: 20 a 1440 px, 2 a 768 px y 5 a 390 px. El adaptador de layout es exclusivamente de prueba (`injectedOnlyIntoTestDom=true`, `applicationFilesModified=false`) y no reporta overflow horizontal ni errores de página. Las reglas SR-2/SR-4/SR-5/SR-6/SR-8 se aceptan como incompatibilidades de la heurística con una SPA de contenido: exigen secciones de 1–2 pantallas, una sola sección visible, un único `.wrap`, encabezados sin subencabezados y columnas top-aligned. Forzarlas rompería la jerarquía del formulario, el hero split centrado y la estructura real del portal.
- Los avisos restantes también quedan clasificados, no ocultos: infinitivos de CTA españoles (`Acceder con Google`, `Enviar código de acceso`) aceptados por idioma y copy-lint limpio; escala H2 distinta por contexto de tarjeta/sección; contenedor público de ancho editorial intencional; CTA de resultados compacto y adyacente a su texto; diferencias de 5–6 px en filas; espacio inferior del hero como respiración de una portada de altura completa; ausencia de animación de entrada deliberada para evitar movimiento no necesario. Las capturas del probe acompañan estas decisiones.

### Auditoría real de Supabase — solo lectura

- Se inspeccionó el proyecto P.P.S conectado a la cuenta Escuelas. Estado `ACTIVE_HEALTHY`, PostgreSQL 17.12. No existe ninguna rama Preview.
- No se consultaron filas de usuarios, participantes, votos, invitaciones ni auditoría. Las consultas SQL fueron exclusivamente `SELECT` sobre metadatos, políticas, funciones, privilegios, propietarios y configuración.
- Las nueve tablas del esquema `public` tienen RLS habilitado. `registration_requests` no tiene políticas, por lo que las operaciones de fila quedan denegadas por RLS.
- Hallazgo crítico de autorización: la función activa `private.can_cast_vote` comprueba participante activo y propuesta/opción habilitadas, pero no exige `user_roles.role = 'student'`. La política de inserción de `votes` delega en esa función. Por tanto, un usuario de staff vinculado a un participante activo podría superar la autorización de base de datos aunque la interfaz oculte el botón. La migración fuente `20261212230000_require_student_role_for_voting.sql` incorpora la comprobación explícita; el contrato estático pasa, pero la migración no está aplicada ni validada en una base aislada.
- Hallazgo de hardening: `anon` y `authenticated` conservan privilegios innecesarios `TRUNCATE`, `REFERENCES` y `TRIGGER` en varias tablas públicas. El esquema `public` no concede `CREATE` a esos roles y no se encontró `EXECUTE` anónimo en las funciones RPC inspeccionadas. La migración fuente `20261213005200_revoke_excess_public_table_privileges.sql` revoca esos privilegios en tablas existentes y privilegios por defecto del propietario PostgreSQL. Su contrato estático pasa; no está aplicada.
- Supabase Security Advisor: protección de contraseñas filtradas desactivada (WARN); 12 índices sin uso (INFO). No se modificó la configuración Auth ni se eliminaron índices.
- El historial remoto tiene 18 migraciones; el repositorio contiene ocho fuentes SQL, seis con nombres equivalentes pero prefijos de versión distintos y doce migraciones antiguas sin fuente local. Las dos migraciones nuevas citadas arriba no aparecen en el ledger remoto.
- No se ejecutó SQL de escritura, reparación del historial, migración, reset, cambio de Auth ni despliegue.

### Bloqueo y siguiente paso autorizado

La validación real de las dos migraciones requiere una rama Preview aislada. El proyecto no tiene ninguna; crearla genera coste medido. No se crea sin autorización humana explícita. Hasta entonces, la autorización de voto Student-only y el hardening de privilegios quedan como riesgos confirmados de la base activa, con correcciones fuente preparadas y contratos estáticos aprobados. No se debe ejecutar ninguna de las dos migraciones en producción sin autorización explícita.
