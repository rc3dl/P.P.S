# Knowledge Graph Engine (KGE)

KGE is a read-only repository discovery, provenance, query, change-impact and snapshot tool. Its core does not depend on P.P.S conventions. The first product adapter is `adapters/pps.mjs`; a generic adapter is available for other repositories.

## Local commands

```sh
npm run kge:test
npm run kge:build
npm run kge:viewer:build
npm run kge:viewer
```

The default P.P.S build writes to `artifacts/knowledge-graph/`. It records repo/SHA/run/attempt, graph/schema/engine versions, stable digest, inventory, provenance, validation, diff, impact and evolution signals, plus Mermaid and per-file SHA-256 manifest. Timestamps are not part of the canonical digest. Full rebuild is authoritative; incremental discovery is not enabled.

## Query examples

```sh
npm run kge -- query --action node --id pps:skill:animate
npm run kge -- query --action connections --id pps:component:src/App.jsx --direction both
npm run kge -- query --action deps --id pps:component:src/App.jsx --transitive
npm run kge -- query --action tests --id pps:component:src/App.jsx
npm run kge -- query --action artifacts --id pps:workflow:.github/workflows/skills-audit.yml
npm run kge -- query --action evidence --relation EDGE_ID
npm run kge -- query --action path --id FROM_NODE_ID --to TO_NODE_ID
npm run kge -- query --action unvalidated
npm run kge -- query --action unimplemented
npm run kge -- impact --graph artifacts/knowledge-graph/graph.json --changed pps:file:package.json
```

## Graph Explorer

Graph Explorer is a separate local React entry under `tools/knowledge-graph/viewer/`. It is not imported into the public application and is not part of the Pages candidate. It serves only on loopback (127.0.0.1) through the local viewer server; it is not an authentication boundary for a network-facing deployment. Open it only against a locally generated KGE package.

It provides a canvas and a textual node list, search, dimension/type filters, selection/details, paths, impact and snapshot diff. The canvas limits rendering to a bounded node subset; the list/search provide the textual alternative for larger graphs.

## Adapters and trust

JSON, YAML/GitHub Actions, Markdown, JS/JSX/TS, Python, Git, audit evidence, P.P.S and generic repository adapters are static/read-only. No discovered source, package script, workflow command or Markdown code block is executed. Only explicitly allowlisted evidence report files are read. Secrets, environment files, private student data and Supabase exports are excluded.

See:
- [Architecture](ARCHITECTURE.md)
- [Data model](DATA-MODEL.md)
- [Relationship vocabulary](RELATIONSHIPS.md)
- [Adapters](ADAPTERS.md)
- [Automation](AUTOMATION.md)
- [Security](SECURITY.md)
- [Contributing](CONTRIBUTING.md)

## Declarative Execution Engine

Create a JSON file containing an array of steps, then validate it into a graph-bound plan and execute it:

```sh
npm run kge -- plan --graph artifacts/knowledge-graph/graph.json --request requests.json --out plan.json
npm run kge -- execute --graph artifacts/knowledge-graph/graph.json --plan plan.json --out result.json
```

Each step names a registered read-only tool, a unique ID, a validated input object and optional `dependsOn` step IDs. Plans are limited to 100 steps, include supporting graph references and are bound to the graph digest. Execution rejects stale/tampered plans, marks missing references blocked, skips dependants of unsuccessful prerequisites, and exits non-zero unless every step completes. The output file is valid JSON and includes a SHA-256 digest for each completed result. The engine does not execute shell commands or mutate repository, Supabase or deployment state.

## Execution Engine

Graph Explorer includes an **Ejecución** tab backed by the local server's `ExecutionEngine`, not a duplicate browser implementation. `GET /api/tools` lists registered read-only handlers; `POST /api/plan` validates declarative steps and prerequisites; `POST /api/execute` executes a validated plan against the local snapshot and returns provenance support, per-step states and result SHA-256. The editor accepts an array of up to 100 JSON steps and can generate a node-inspection request from the selected node. The API limits requests to 128 KiB, requires JSON, rejects cross-origin requests and remains loopback-only. It uses the built-in read-only registry and exposes no shell, filesystem-write, Supabase or deployment actions. Hashes provide integrity and traceability, not signatures or approval.
