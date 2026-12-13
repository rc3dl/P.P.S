# KGE security model

KGE is read-only and descriptive. It never evaluates scripts, shell snippets from YAML, Markdown code blocks, hooks, package scripts or discovered commands. The Git adapter uses fixed read-only arguments with `execFile`, never a shell.

Inputs are untrusted. The filesystem walker does not follow symlinks, skips common secret-bearing filenames, ignores binaries and invalid UTF-8, and applies file-size, file-count and depth limits. Relative Markdown links are normalized and external links are not dereferenced. YAML is parsed conservatively; its `run` content is treated as text, not executed.

The evidence adapter reads only allowlisted text reports from `artifacts/skills-audit`. Token and private-key-like patterns cause exclusion. Source excerpts, environment variables, student records, Supabase exports and private comments are not added to graph metadata.

Graph Explorer binds to loopback only. It is not imported into the public P.P.S application, not referenced by the application router and is not part of the Pages candidate. KGE outputs are artifacts, never approval authority.

## Local execution API boundary

The optional Graph Explorer API is part of the local developer tool only. It binds to loopback, accepts only same-origin JSON POST requests for plan creation and execution, caps request bodies at 128 KiB, and uses the fixed built-in read-only query registry. It does not expose arbitrary tools or execute discovered source, shell commands, package scripts, workflows, database operations or external network calls. The plan digest is an integrity check, not a cryptographic authorization token. Do not expose this server through a reverse proxy or public network interface.
