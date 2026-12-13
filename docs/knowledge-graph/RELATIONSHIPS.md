# Relationships

The supported vocabulary includes `contains`, `depends_on`, `imports`, `calls`, `uses`, `installs`, `executes`, `precedes`, `produces`, `consumes`, `validates`, `tests`, `declares`, `reviews`, `implements`, `documents`, `protects`, `requires`, `supersedes`, `belongs_to`, `enables`, `related_to` and `evidenced_by`.

All edges are directed unless explicitly marked undirected. A static workflow step has a `declared` relation. A source import or component declaration is `observed`. A successful test report or file-integrity report may support a `verified` relation. Heuristic mappings remain `inferred`. KGE is descriptive and never creates a permission or approval relation with authority.
