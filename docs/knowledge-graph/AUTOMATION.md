# Automation

KGE runs as a dedicated validation step for the engineering system. It does not publish applications, modify databases or change external services.

The graph package contains per-file SHA-256 values and repository/commit/run/attempt metadata. The audit workflow receives read-only repository permissions. KGE does not request contents write, issues write, Pages write or id-token write.

Local commands:

```sh
npm run kge:test
npm run kge:build
npm run kge:viewer:build
npm run kge:viewer
```

For another repository:

```sh
node tools/knowledge-graph/cli.mjs build --adapter generic --root ./project --project project --repository owner/repository --sha FULL_COMMIT_SHA --out ./out
```

Full rebuild is canonical. No incremental rebuild optimisation is enabled before equivalence against a full rebuild is demonstrated. Evolution Engine items are suggestions, not validation results or authorization.
