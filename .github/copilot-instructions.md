# P.P.S — GitHub Copilot instructions

Before making any change, read the root [AGENTS.md](../AGENTS.md) and select the correct task specification.

- For auditing, fixing or improving P.P.S. itself, read [PPS_MASTER_IMPLEMENTATION_PROMPT.md](../PPS_MASTER_IMPLEMENTATION_PROMPT.md) completely.
- For extracting and reproducing the P.P.S. engineering system in another repository, read [PPS_SYSTEM_REPLICATION_PROMPT.md](../PPS_SYSTEM_REPLICATION_PROMPT.md) completely.

The replication specification concerns the reusable engineering system — agent bootstrap, Skills, routing, workflows, CI, tools, tests, visual auditing, evidence, baselines, security and continuity — not simply copying P.P.S. application screens or domain data.

Also follow [GPT6-AGENT-RUNBOOK.md](skills/GPT6-AGENT-RUNBOOK.md). Verify the current branch, HEAD and working tree before editing. Preserve valid existing tests and baselines. Do not modify \`main\`, merge, create a PR, deploy or write to remote Supabase without separate explicit authorization.
