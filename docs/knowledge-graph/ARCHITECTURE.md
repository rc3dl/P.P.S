# Knowledge Graph Engine — Architecture

## Purpose and trust boundary

KGE is a deterministic, read-only inventory and evidence graph for software repositories. The default generic adapter does not assume a specific application, framework or product. KGE never executes discovered files, grants permissions, decides approval or publishes software.

## Pipeline

`Discover → Normalize → Build → Validate → Compare → Snapshot → Analyze`

- **Discover:** bounded filesystem reads and static parsers. Git metadata is collected with fixed read-only Git arguments.
- **Normalize:** stable ordering and canonical JSON; timestamps do not affect the digest.
- **Build:** canonical project-namespaced IDs, nodes and directed relationships.
- **Validate:** node/edge schemas, duplicate IDs, edge endpoints, provenance states and cycles only for acyclic semantic relations.
- **Compare:** node and edge additions, removals and modifications.
- **Snapshot:** repository, SHA, workflow run/attempt, engine/schema version and canonical digest.
- **Analyze:** dependency traversal, traceability, impact and coverage summaries.

## Core modules

`core/schema.mjs`, `registry.mjs`, `normalize.mjs`, `builder.mjs`, `validator.mjs`, `query.mjs`, `diff.mjs`, `impact.mjs`, `evolution.mjs`, `export.mjs` and `engine.mjs` are separate modules. File discovery is bounded in `discovery/walk.mjs`. Adapters live independently in `adapters/`.

## CLI

- `npm run kge:build`: generic repository discovery and graph package.
- `npm run kge:test`: unit, adapter and evolution tests.
- `npm run kge:viewer:build`: builds the independent local Graph Explorer.
- `npm run kge:viewer`: starts the viewer on loopback port 4174 (requires a graph package).
- `npm run kge -- query --action node --id NODE_ID`: inspect a node.
- `npm run kge -- query --action connections --id NODE_ID --direction both`: direct incoming/outgoing relations.
- `npm run kge -- query --action deps --id NODE_ID`: dependency query; add `--transitive` for traversal.
- `npm run kge -- query --action tests --id NODE_ID`: linked validating tests.
- `npm run kge -- diff --before OLD/snapshot.json --after NEW/snapshot.json`: compare snapshots.
- `npm run kge -- impact --graph PATH --changed ID[,ID]`: impact analysis.

## Package outputs

A successful build writes graph JSON, versioned schema, snapshot, provenance, inventory, capability and coverage reports, validation, diff, impact, evolution proposals/signals, Mermaid and a package manifest containing per-file SHA-256 values. The canonical digest excludes generation timestamps. Full rebuild is the authoritative baseline.

## Execution Engine

`core/execution.mjs` provides a declarative, extensible query execution registry. Plans contain explicit step IDs, registered read-only tool IDs, validated JSON inputs and step prerequisites. Each step records graph nodes, relationship IDs and source paths that support the request. Unknown tools, invalid inputs, missing graph references, dependency cycles and stale graph digests are rejected or reported as blocked; dependent work is skipped if a prerequisite does not complete.

The engine executes only built-in or explicitly registered read-only handlers. It never invokes shell commands, evaluates discovered source files or dynamically imports tools from the graph. Plan digests bind ordered step inputs and graph identity; completed results receive SHA-256 digests. These hashes provide integrity and traceability, not a human signature or approval.
