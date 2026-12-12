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
