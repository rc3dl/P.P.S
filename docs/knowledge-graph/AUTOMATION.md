# Automation

KGE is integrated into the existing Skills audit workflow as an independent step and artifact. It does not add another top-level audit workflow, does not change the Pages candidate or evidence artifact names, and does not change the approval gate schema.

The KGE artifact is named `pps-knowledge-graph-<run-id>-<run-attempt>`. It includes a graph package manifest containing per-file SHA-256 values, plus repository, commit, run ID and attempt in the snapshot.

The audit workflow receives only the existing read permissions. KGE does not request contents write, issues write, pages write or id-token write.

Local commands:

```sh
npm run kge:test
npm run kge:build
npm run kge:viewer:build
npm run kge:viewer
```

For reproducible standalone projects:

```sh
node tools/knowledge-graph/cli.mjs build --adapter generic --root ./fixture --project fixture --repository local/fixture --sha <full-commit-sha> --out ./out
```

Full rebuild is canonical. No incremental rebuild optimisation is enabled before equivalence against a full rebuild is demonstrated. The Evolution Engine emits suggested work as `proposed`; these items are not validation results and do not authorize a gate or Deploy.
