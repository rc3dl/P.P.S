# Adapters

- **Generic repository:** bounded filesystem inventory with generic project identity and safe discovery of source/configuration files.
- **JSON:** bounded JSON parse, package dependency sections, Skills manifests and allowlisted verification data.
- **YAML / GitHub Actions:** conservative workflow, jobs, steps, action references and fixed script path references. It does not evaluate YAML expressions, anchors or commands.
- **Markdown:** documents, headings and relative links that remain within the repository.
- **JavaScript / JSX / TypeScript:** static imports, function/class and component-like declarations, test-suite declarations and literal references.
- **Python:** static imports, functions and classes.
- **Git:** current HEAD and recent commit/parent metadata using fixed read-only Git arguments and no shell.
- **Evidence:** explicitly allowlisted text audit reports; sensitive-like content is excluded and image bytes are represented only by content hashes when supported.

Every adapter documents reliability and limitations in its exported descriptor. Discovery is static; a discovered script is never executed.

## Epistemic guarantees

A route-to-capability or filename-to-test match is an inference, not proof that a user journey works. Weak name matches must never be counted as verified test coverage. Strong coverage requires a concrete test/evidence relationship with provenance.

## Git history completeness

Git discovery reads a bounded history window. The adapter records the visible count, shallow-checkout flag and window size on commit metadata, and emits a finding when history cannot be considered complete. Parent references outside the visible window are reported as unresolved; no synthetic parent nodes are created.
