# X-RAY V2 Implementation Plan

This plan follows the specification's priority order and the audit findings. It is a plan, not a claim that the listed work is complete.

## Phase 0 — Audit and correctness baseline

**Done in this audit:** produced `AUDIT_REPORT.md`, `CAPABILITY_MATRIX.md`, `BUG_REPORT.md`, and `ARCHITECTURE_REVIEW.md`; confirmed the current build/test baseline of 18 passing tests.

**Next gate:** update stale architecture/security documentation and add integration tests for HTTP auth and environment failures.

## Phase 1 — Correctness and safety

1. Make patch application transactional: realpath checks, immediate pre-write hash check, temp-file replacement, post-write hash verification, and recovery metadata.
2. Harden rollback with backup manifest, original-path binding, expected hash, and integrity checks.
3. Improve command input to structured argv while preserving non-shell execution; classify spawn, permission, timeout, and exit failures.
4. Realpath command cwd and add Windows path/permission tests.
5. Use `try/finally` for browser lifecycle and return bounded diagnostic errors.
6. Add HTTP integration coverage and synchronize architecture/README/security docs.

**Acceptance:** no unrelated file overwrite in concurrent-edit tests; security gates covered by CI; no unrestricted shell path introduced.

## Phase 2 — Repository and retrieval quality

1. Introduce a crawler/index-store boundary without changing MCP contracts.
2. Add configurable ignore rules, file identity/hash verification policy, rename detection, and interruption/recovery tests.
3. Route indexed parsing through `ParserAdapter`; retain regex fallback with explicit heuristic provenance.
4. Implement retrieval levels 1–5: symbols, implementation ranges, direct dependencies/callers, related tests/config, and bounded expansion.
5. Add range-overlap deduplication and explicit excluded-information/confidence summaries.
6. Label external/unresolved graph edges and add cycle detection.

**Acceptance:** fixture-based precision/coverage metrics are measured and reported; no invented token-savings claim.

## Phase 3 — Lightweight semantic analysis

1. Add lazy TypeScript compiler integration only when the project has compatible TypeScript tooling.
2. Add Python AST analysis using an available supported runtime, with unavailable capability returned explicitly.
3. Keep C/C++ analysis optional and capability-reported; do not require Clang.
4. Cache semantic results by file hash, parser/tool version, and configuration.

**Acceptance:** definition/reference and call relationships are marked verified only when produced by the language-aware adapter.

## Phase 4 — Project memory

1. Define isolated project-memory schema and store interface.
2. Start with SQLite if available or a bounded JSON fallback; store project identity, version, provenance, timestamps, and hashes.
3. Add controlled read/write tools with duplicate detection and relevance filtering.
4. Add compact session summaries without injecting all memory into every task.

**Acceptance:** project isolation, duplicate prevention, edit auditability, and corruption recovery are tested.

## Phase 5 — Regression and verification intelligence

1. Consume supplied Git diff/status and test-result artifacts; do not create a second test executor.
2. Map changed files/functions/interfaces to graph dependents and related tests.
3. Produce a bounded verification plan, risk list, unrelated-change warnings, and confidence/limitations.
4. Add fixture diffs with expected recommendations.

## Phase 6 — Documentation intelligence

1. Index declared and actually discovered package versions separately.
2. Support offline local docs and cached metadata first.
3. Add explicit authorized integration for external documentation only when available.
4. Detect version mismatch/deprecation only with authoritative metadata; otherwise report unknown.

## Phase 7 — Browser diagnostics and performance

1. Add DOM/computed-style checks for overflow, visibility, overlap, navigation, forms, dialogs, and accessibility signals.
2. Keep visual screenshot comparison optional and bounded.
3. Add large-repository fixtures and measure scan time, memory, retrieval bytes/tokens, and graph traversal.
4. Evaluate JSON versus SQLite using measurements before migrating.

## Release gates

Every phase must:

- Run `npm run check`.
- Add tests for normal, unavailable, restricted, and failure paths.
- Review security boundaries and resource limits.
- Update docs only for implemented behavior.
- Report completed, partial, and unverified capabilities separately.
