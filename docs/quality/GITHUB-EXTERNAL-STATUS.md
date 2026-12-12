# External GitHub protection visibility

Inspection date: 2026-12-12. Repository: `rc3dl/P.P.S`.

| Control | Observed result | Classification |
|---|---|---|
| Default branch | `main` | VERIFICADO |
| `main.protected` from branches API | `false` | VERIFICADO (no classic protection indicated by this field) |
| Repository rulesets endpoint | Empty list | VERIFICADO (no repository rulesets returned to this integration) |
| Classic `main` protection details | GET returned 403 `Resource not accessible by integration` | NO VERIFICABLE |
| Pages metadata | Repository metadata says `has_pages: true`; source/config endpoint is not exposed | NO VERIFICABLE |
| Pages build source | Not readable with this integration | NO VERIFICABLE |
| Environment `github-pages` and required reviewers | Environment endpoint not exposed | NO VERIFICABLE |
| Deployment branch policies / bypass actors | Not readable | NO VERIFICABLE |
| Actions repository-wide permissions | Not readable through this integration | NO VERIFICABLE |
| Audit workflow YAML token permissions | `contents: read`, `issues: read`, `actions: read` | VERIFICADO EN YAML, not an external repository setting |
| Issue #1 comments | Zero at last inspection; no approval comment was written | VERIFICADO |
| Deploy workflow | Manual trigger only; job unconditionally exits 1; no build/upload/pages action and `contents: read` only | VERIFICADO EN YAML |

`has_pages: true` is not evidence that Pages is enabled, disabled, or configured to a particular source. The Pages API configuration could not be retrieved. Do not infer a Pages source or deployment status from repository metadata.

## Owner actions still required

1. Repository Settings → Branches: inspect and configure the rule applying to `main`; require PR reviews, required checks tied to the current workflows, conversation resolution, no force-push and no deletion.
2. Settings → Rules → Rulesets: create or verify a branch-targeting ruleset for `main`; review bypass actors and ensure the owner does not unintentionally bypass required checks.
3. Settings → Environments: inspect the intended `github-pages` environment, add an independent reviewer if that is the approval model, and restrict deployment branches.
4. Settings → Pages: inspect current source and keep publishing disabled throughout this mission. Do not select branch-based Pages publication.
5. Settings → Actions → General: restrict default `GITHUB_TOKEN` permissions to read-only and grant only narrowly scoped job permissions.
6. Re-check the Pages source and environment after any administrative change; no API result currently proves them.

No external protection was changed because the connected API did not expose the required administrative endpoints. The YAML safety interlock is not a substitute for GitHub rulesets or Environment reviewers.
