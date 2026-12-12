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
