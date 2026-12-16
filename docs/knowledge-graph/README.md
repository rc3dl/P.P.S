# Knowledge Graph Engine (KGE)

KGE is a generic, read-only repository discovery, provenance, query, change-impact and snapshot tool. Its default adapter inspects repositories without assuming a specific product, framework or folder layout.

## Local commands

```sh
npm run kge:test
npm run kge:build
npm run kge:viewer:build
npm run kge:viewer
```

The generic build writes to `artifacts/knowledge-graph/`. It records repository/commit/run/attempt metadata, graph/schema/engine versions, a stable digest, inventory, provenance, validation, optional diff/impact and evolution signals, plus a package manifest containing per-file SHA-256 values. Timestamps are excluded from the canonical digest.

## Query examples

```sh
npm run kge -- query --action node --id NODE_ID
npm run kge -- query --action connections --id NODE_ID --direction both
npm run kge -- query --action deps --id NODE_ID --transitive
npm run kge -- query --action tests --id NODE_ID
npm run kge -- query --action unvalidated
npm run kge -- query --action unimplemented
npm run kge -- impact --graph artifacts/knowledge-graph/graph.json --changed NODE_ID
```

Use IDs emitted by the snapshot; the values above are placeholders.

## Graph Explorer

Graph Explorer is an independent local React tool under `tools/knowledge-graph/viewer/`. It is not part of a public application. It serves only on loopback (`127.0.0.1`) through the local viewer server. Open it only against a locally generated KGE package; do not expose it to a network.

It provides a canvas and textual node list, search, dimension/type filters, selection/details, paths, impact and snapshot diff. The canvas limits rendering to a bounded node subset; list/search provide a textual alternative for larger graphs.

## Adapters and trust

JSON, YAML/GitHub Actions, Markdown, JavaScript/TypeScript, Python, Git, audit evidence and generic repository adapters are static/read-only. No discovered source, package script, workflow command or Markdown code block is executed. Only explicitly allowlisted evidence reports are read. Secrets, environment files and private data are excluded.

See [Architecture](ARCHITECTURE.md), [Data model](DATA-MODEL.md), [Relationship vocabulary](RELATIONSHIPS.md), [Adapters](ADAPTERS.md), [Automation](AUTOMATION.md), [Security](SECURITY.md) and [Contributing](CONTRIBUTING.md).

## Declarative Execution Engine

Create a JSON file containing an array of steps, validate it into a graph-bound plan and execute it:

```sh
npm run kge -- plan --graph artifacts/knowledge-graph/graph.json --request requests.json --out plan.json
npm run kge -- execute --graph artifacts/knowledge-graph/graph.json --plan plan.json --out result.json
```

Each step names a registered read-only tool, a unique ID, a validated input object and optional prerequisites. Plans are limited to 100 steps, include supporting graph references and are bound to the graph digest. Execution rejects stale/tampered plans, reports missing references as blocked, skips dependants of unsuccessful prerequisites and exits non-zero unless every step completes. The engine does not execute shell commands or mutate repositories, databases or deployments.
