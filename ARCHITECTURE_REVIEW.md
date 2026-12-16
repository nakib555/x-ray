# X-RAY V2 Architecture Review

## Current architecture

The repository is a single Node/TypeScript MCP process with these main boundaries:

- `src/server.ts`: transport setup and tool registration.
- `src/xray.ts`: filesystem inventory, persistent JSON index, search, retrieval, graph traversal, and impact traversal.
- `src/parser-adapters.ts`: parser contract plus regex fallback/capability detection.
- `src/token-budget.ts`: exact optional tokenizer with conservative fallback.
- `src/environment-capabilities.ts`: read-only environment probes and command diagnosis.
- `src/command-runner.ts`: explicitly gated, allowlisted non-shell execution.
- `src/visual-observer.ts`: explicitly gated optional Playwright observation.
- `src/change-engine.ts`: hash-checked patch preview/application/rollback.

The design is intentionally local-first and deterministic. The host coding assistant remains responsible for coding, shell interaction, file editing, and test execution. X-RAY provides indexed evidence and guarded optional operations.

## Strengths

1. Tool schemas are compact and predictable.
2. Root containment and source freshness are checked at retrieval time.
3. Index persistence is atomic and rebuildable.
4. Optional execution, browser, and mutation features are disabled by default.
5. The data model carries provenance, confidence, generation, and exclusion reasons.
6. The implementation has no model credential, telemetry, or mandatory network service.

## Architectural weaknesses

1. `server.ts` owns all tool registration and directly constructs the index, so a future memory/regression/documentation pipeline could become a monolith if added there.
2. `xray.ts` combines storage, crawling, parsing, postings, retrieval, graph construction, and impact traversal. This is efficient for a prototype but makes independent testing and replacement harder.
3. Parser capability detection is not parser execution: the index currently calls its own regex extractor and does not use `parserFor` or the adapter interface for indexed symbols.
4. JSON is appropriate for a rebuildable lightweight index, but large repositories will incur full serialization and memory costs. A storage interface should precede a SQLite migration.
5. Mutation uses a check-then-write sequence without a transaction boundary.
6. Browser diagnostics are an observation primitive, not a visual/regression subsystem.

## Recommended V2 boundaries

Keep the MCP surface stable while extracting internal interfaces:

```text
MCP adapters
  ├── Repository intelligence (index store + crawler + parser adapters)
  ├── Retrieval planner (levels, budgets, evidence report)
  ├── Graph/impact services
  ├── Environment diagnostics
  ├── Project memory store
  ├── Regression planner (diff/result inputs only)
  ├── Documentation cache/index
  ├── Browser diagnostics
  └── Guarded mutation service
```

Each service should return evidence and limitation fields rather than inferred certainty. The host assistant should remain the executor; regression and verification modules should recommend tests or consume supplied results rather than launch an autonomous coding loop.

## Dependency/resource guidance

- Prefer standard-library and already-installed dependencies for baseline behavior.
- Load language services lazily and only for supported files.
- Keep parser outputs bounded and cache by file hash/parser version.
- Use SQLite only after a storage interface and a measured repository-size threshold justify it.
- Keep documentation retrieval offline-first; do not add network calls to core indexing.
- Avoid a vector database or local LLM for deterministic searches that already meet the task.

## Migration risks

- Preserve `IndexData` version migration and existing MCP response fields.
- Add fields rather than changing meanings of `provenance`, `confidence`, `generation`, and `freshness`.
- Version parser and retrieval algorithms so cached evidence is invalidated safely.
- Keep all new optional integrations capability-reported and disabled when unavailable.
