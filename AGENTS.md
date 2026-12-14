# Mandatory AI entrypoint for P.P.S.

Before inspecting or changing product code, tests, Skills, workflows, documentation, or infrastructure, read the complete root document:

**[PPS_MASTER_IMPLEMENTATION_PROMPT.md](PPS_MASTER_IMPLEMENTATION_PROMPT.md)**

It is the single source of truth for this repository's AI-assisted development process, architecture, branch restrictions, Skills catalog, visual-audit policy, evidence memory, execution order, security boundaries and acceptance criteria.

## Mandatory bootstrap

1. Read `PPS_MASTER_IMPLEMENTATION_PROMPT.md` from beginning to end.
2. Read the current `.github/skills/GPT6-AGENT-RUNBOOK.md` for exact evidence retrieval and Skills-application procedures.
3. Confirm the current repository, branch, HEAD SHA, working tree and latest relevant GitHub Actions runs before editing.
4. Follow the scope and implementation phases in the master prompt. Reuse valid existing work; do not restart or duplicate it.
5. Keep all authorized work on `feat/full-skill-utilization`. Do not modify `main`, merge, create a PR, deploy, change GitHub settings or write to remote Supabase unless the owner separately authorizes that exact action.
6. Preserve source Skill files and original reports. Never claim installation equals application or a green workflow equals complete visual verification.
7. Record exact evidence and update the final handoff so another agent can resume without asking for already available information.

If another repository document conflicts with the master prompt, inspect the current source and tests, record the inconsistency, and keep one canonical rule. Higher-priority system, developer, platform and explicit owner safety instructions always take precedence.

Do not begin implementation until the master prompt and current repository state have been read.
