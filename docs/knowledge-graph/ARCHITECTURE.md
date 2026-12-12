# Knowledge Graph Engine — Architecture

## Purpose and trust boundary

KGE is a read-only, deterministic inventory and evidence graph for software repositories. The core has no P.P.S-specific dependencies; `adapters/pps.mjs` is the first project mapping. It never executes files discovered in a repository, grants permissions, decides approval, publishes pages, accesses Supabase or reads student data.

## Pipeline

`Discover → Normalize → Build → Validate → Compare → Snapshot → Analyze`

- **Discover:** bounded filesystem reads and static parsers. Git metadata is collected with fixed read-only Git arguments only.
- **Normalize:** stable ordering and canonical JSON; timestamps do not affect the digest.
- **Build:** canonical namespaced IDs, nodes and directed relationships.
- **Validate:** node/edge schemas, duplicate IDs, edge endpoints, provenance states, and cycles only for acyclic semantic relations.
- **Compare:** node and edge additions, removals and modifications.
- **Snapshot:** repository, SHA, workflow run/attempt, engine/schema version and canonical digest.
- **Analyze:** dependency traversal, traceability, impact and coverage summaries.

## Core modules

`core/schema.mjs`, `registry.mjs`, `normalize.mjs`, `builder.mjs`, `validator.mjs`, `query.mjs`, `diff.mjs`, `impact.mjs`, `evolution.mjs`, `export.mjs` and `engine.mjs` are separate modules. File discovery is bounded in `discovery/walk.mjs`. Adapters live independently in `adapters/`.

## CLI

- `npm run kge:build`: P.P.S-specific safe static discovery and graph package.
- `npm run kge:test`: unit, adapter and evolution tests.
- `npm run kge:viewer:build`: builds the independent local Graph Explorer.
- `npm run kge:viewer`: starts the viewer on loopback port 4174 (requires a graph package).
- `npm run kge -- query --action node --id pps:skill:animate`: inspect a node.
- `npm run kge -- query --action connections --id pps:component:src/App.jsx --direction both`: direct incoming/outgoing relations.
- `npm run kge -- query --action deps --id pps:component:src/App.jsx`: dependency query (add `--transitive` for traversal).
- `npm run kge -- query --action tests --id pps:component:src/App.jsx`: tests linked by `validates` edges.
- `npm run kge -- query --action artifacts --id pps:workflow:.github/workflows/skills-audit.yml`: artifacts produced by a workflow.
- `npm run kge -- query --action evidence --relation EDGE_ID`: evidence attached to a relationship.
- `npm run kge -- query --action path --id FROM --to TO`: shortest directed path.
- `npm run kge -- diff --before OLD/snapshot.json --after NEW/snapshot.json`: compare snapshots.
- `npm run kge -- impact --graph artifacts/knowledge-graph/graph.json --changed pps:file:package.json`: impact analysis.

## Package outputs

A successful build writes graph JSON, versioned schema, snapshot, provenance, inventory, capability and coverage reports, validation, diff, impact, evolution proposals/signals, Mermaid and a package manifest containing per-file SHA-256 values. The canonical digest excludes generation timestamps. Full rebuild is the authoritative baseline; incremental generation is not used.


## Bounded algorithms and evidence semantics

Builder identity maps and adjacency indexes keep graph insertion and traversal work linear in the number of nodes and edges for the core operations. Transitive dependencies use an iterative depth-first traversal; shortest paths and impact use queue-cursor breadth-first traversal; cycle checks use iterative Kahn processing rather than recursive DFS.

The P.P.S adapter distinguishes observed filesystem/code structure from inferred route-to-capability hints. A test-suite name match is a weak relation, not verified coverage. Git provenance is a bounded 20-commit observation, not a complete repository history unless the adapter can establish that the complete visible history fits inside that limit.


## Execution Engine

`core/execution.mjs` provides a declarative, extensible query execution registry. Plans contain explicit step IDs, registered read-only tool IDs, validated JSON inputs and step prerequisites. Each step records graph nodes, relationship IDs and source paths that support the request. Unknown tools, invalid inputs, missing graph references, dependency cycles and stale graph digests are rejected or reported as blocked; dependent work is skipped if a prerequisite does not complete.

The engine executes only built-in or explicitly registered read-only handlers. It never invokes shell commands, evaluates discovered source files, or dynamically imports tools from the graph. Plan digests bind the ordered step inputs and graph identity; completed results receive SHA-256 digests. These hashes provide integrity and traceability, not a human signature or approval.

## Execution plan CLI

The CLI exposes two additional commands: `plan` reads a JSON array of declarative requests and writes a graph-bound plan; `execute` loads that plan against the same graph snapshot and writes a result report. Both output files are newline-terminated valid JSON. A plan is bounded to 100 steps, each step is bound to the canonical graph digest, and execution rejects stale digests or altered plan payloads. Failed/blocked prerequisites cause dependent steps to be skipped. Only tools registered in the local read-only registry are available; the CLI does not provide shell or arbitrary-code execution.
