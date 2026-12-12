# Adapters

- **JSON:** bounded JSON parse, package dependency sections, official Skills manifest and allowlisted verification data.
- **YAML / GitHub Actions:** conservative workflow, jobs, steps, action references and fixed script path references. It does not evaluate YAML expressions, anchors or commands.
- **Markdown:** documents, headings and relative links that remain within the repository.
- **JavaScript / JSX / TypeScript:** static imports, function/class and component-like declarations, test-suite declarations and literal P.P.S route references.
- **Python:** static imports, functions and classes.
- **Git:** current HEAD and recent commit/parent metadata using fixed read-only Git arguments and no shell.
- **Evidence:** explicitly allowlisted audit JSON/TXT/Markdown under `artifacts/skills-audit`; the Taste visual report is mapped into `audit`/`finding` nodes and named screenshot crops are represented only by SHA-256 evidence nodes (image bytes are not included). Secret-like content is excluded.
- **P.P.S:** route/capability hints, Skills, scripts, modules and audit-report mappings.
- **Generic repository:** format-agnostic adapter for projects without P.P.S conventions, Skills or Actions.

Every adapter documents reliability and limitations in its exported descriptor. Discovery is static; a discovered script is never executed.


## P.P.S semantic mapping and epistemic guarantees

Route-to-capability links are inferred from statically observed route keys and remain `implements/inferred`; they are not proof that the complete user journey works. The adapter no longer links every component in `src/App.jsx` to every capability.

Test-suite name matches are only weak discovery hints. They are represented as `related_to/inferred` with `metadata.notAValidation=true`; they must never be counted as verified test coverage or emitted as `validates/observed`. Stronger coverage requires a concrete test-to-capability relationship supported by the test or evidence.

## Git history completeness

Git discovery reads at most 20 commits. The workflow fetches a depth-20 history window. The adapter records the visible count, shallow-checkout flag and window size on commit metadata, and emits an explicit finding when the available history cannot be considered complete. Parent references outside the visible window are reported as unresolved; no synthetic parent nodes are created.
