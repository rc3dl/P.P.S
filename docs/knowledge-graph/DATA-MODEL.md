# Data model

Schema version 1 uses project-namespaced IDs in the form `<project>:<type>:<key>`, for example `engineering-system:skill:example`, `engineering-system:workflow:.github/workflows/system-validation.yml` and `engineering-system:script:.github/scripts/plan-task-skills.mjs`.

Every node contains ID, type, name, description, project, path where applicable, status, dimension, schema version, provenance and metadata. Dimensions are structural, functional, operational and evidence.

Provenance states are `declared`, `observed`, `verified`, `inferred`, `proposed`, `stale` and `invalid`. A manifest declaration is not proof of installation; installation is not proof of semantic application; workflow declaration is not proof of execution; execution is not proof of correctness. Verification requires a linked test or integrity report.

Edges contain ID, source, target, relationship type, direction, state, source location and metadata. Endpoints must exist. Relations have individual cycle rules; not all cycles are forbidden.

The schema catalog is in `tools/knowledge-graph/schema/graph.schema.json`; the runtime type and relation vocabulary is in `core/schema.mjs`.
