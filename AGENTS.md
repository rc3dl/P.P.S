# Mandatory AI entrypoint for P.P.S.

Before inspecting or changing product code, tests, Skills, workflows, documentation, or infrastructure, read this entrypoint and select the correct work track.

## Canonical documents

These documents are complementary and have different scopes:

1. **[PPS_MASTER_IMPLEMENTATION_PROMPT.md](PPS_MASTER_IMPLEMENTATION_PROMPT.md)** — the canonical specification for auditing, improving and implementing the engineering system inside P.P.S.
2. **[PPS_SYSTEM_REPLICATION_PROMPT.md](PPS_SYSTEM_REPLICATION_PROMPT.md)** — the canonical procedure for extracting the P.P.S. engineering system and reproducing it in a different repository.

Do not treat the replication prompt as a replacement for the P.P.S. implementation prompt. Do not treat the P.P.S. implementation prompt as a complete portability/export specification.

## Mandatory bootstrap

1. Read this file completely.
2. For work inside P.P.S., read \`PPS_MASTER_IMPLEMENTATION_PROMPT.md\` completely.
3. When extracting, exporting, transferring or reproducing the system in another repository, also read \`PPS_SYSTEM_REPLICATION_PROMPT.md\` completely. When that is the task's primary purpose, use it as the governing transfer procedure.
4. Read the current \`.github/skills/GPT6-AGENT-RUNBOOK.md\` for exact evidence retrieval and Skills-application procedures.
5. Confirm the current repository, branch, HEAD SHA, working tree and latest relevant GitHub Actions runs before editing.
6. Inspect current source and tests. Reuse valid existing work; do not restart or duplicate it.
7. Keep authorized P.P.S. work on \`feat/full-skill-utilization\`. Do not modify \`main\`, merge, create a PR, deploy, change GitHub settings or write to remote Supabase unless the owner separately authorizes that exact action.
8. Preserve source Skill files and original reports. Never claim installation equals application or a green workflow equals complete visual verification.
9. Record exact evidence and update the final handoff so another agent can resume without asking for already available information.

## Critical distinction

The purpose of replication is to reproduce the **engineering system** — agent bootstrap, Skills, routing, workflows, automation, CI, tools, testing, visual audits, evidence, baselines, security and continuity — not merely to copy the P.P.S. frontend or school voting domain.

Separate portable core, technology adapters, destination-specific project profile, and private/secrets data. Never export secrets or personal data. Never copy P.P.S.-specific routes, roles, branding or business rules as universal defaults.

If another repository document conflicts with a canonical document, inspect the current source and tests, record the inconsistency, and keep one canonical rule. Higher-priority system, developer, platform and explicit owner safety instructions always take precedence.

Do not begin implementation until the governing document(s) and current repository state have been read.
