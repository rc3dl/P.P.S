# Contributing to KGE

1. Add a core module or focused adapter without adding P.P.S-specific assumptions to the core.
2. Document formats, source files, emitted node/relationship types, provenance state, reliability and limitations.
3. Add positive, malformed-input and hostile-input tests.
4. Keep canonical IDs stable; schema changes require an explicit schema-version migration.
5. Keep deterministic ordering and exclude volatile timestamps from canonical hashes.
6. Compare a new snapshot against a prior full snapshot and document changed nodes/edges.
7. Never imply a declared step is executed or that an inferred capability is verified.
8. Keep KGE independent from approval/deploy logic, the public application, student data and Supabase.
