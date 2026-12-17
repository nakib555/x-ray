# X-RAY Targeted Source-Level Fix Report

## Root causes

The index helper carried forward all prior outgoing edges whenever it added a file record, including records that had been reprocessed as binary, unreadable, oversized, or otherwise non-indexed. The command diagnosis collapsed binary presence and policy eligibility into one status. Incremental reuse stored only ordinary metadata and had no opt-in content-hash verification for same-size, same-timestamp collisions. The initial freshness implementation also needed precise filesystem timestamp access under the repository's Node typings.

## Files modified

- `src/xray.ts`
- `src/environment-capabilities.ts`
- `src/server.ts`
- `test/xray.test.ts`
- `test/capabilities.test.ts`
- `package.json`
- `package-lock.json`
- `README.md`
- `docs/MCP-TOOLS.md`
- `CHANGELOG.md`

## Fixes

`src/xray.ts` now carries previous dependency edges forward only for genuinely reused records. Reprocessed files generate fresh edges, while binary, unreadable, oversized, secret, excluded, and deleted paths contribute no stale outgoing edges. File metadata now records nanosecond timestamps when available through bigint stat mode. Normal scans retain the metadata fast path; setting `XRAY_VERIFY_REUSED_HASH=1` hashes metadata-matching indexed text files before reuse. Strict `force` or `verify` scans remain available.

`diagnose_command` now returns independent `executableAvailable`, `executionEnabled`, and `allowedByPolicy` fields. Its status is `executable_available_allowed`, `executable_available_execution_disabled`, `executable_available_not_allowlisted`, or `executable_unavailable`, so a present binary is not reported as executable by X-RAY when policy disables execution. Diagnosis uses path discovery only and does not run the requested command or its version flag.

The project patch version is synchronized at `0.4.1` in package metadata, lockfile, and server runtime. Documentation now states the actual heuristic-analysis boundary and freshness semantics.

## New regression tests

- Dependency edges disappear when a provider becomes binary or loses imports.
- Same-size replacement is detected through strict reused-file hashing after a metadata-collision fixture is prepared.
- Import removal/modification, binary transition, deletion, unchanged reuse, and corrupt-index recovery are covered by graph regressions.
- Command diagnosis distinguishes allowlist prohibition, execution-disabled state, and unavailable executables.
- Existing indexing, graph, path-safety, retrieval, patch, rollback, and environment tests remain active.

## Actual validation

The final clean validation sequence was:

```text
npm ci
npm run build
npm test
npm run check
```

Final result: dependency installation succeeded, the build passed, `npm test` passed with 25 tests, and `npm run check` passed with 25 tests. No tests were skipped and no unresolved failures remained.

## Remaining limitations

Metadata-based scans remain explicitly best-effort unless strict reused-file hashing or strict scan options are selected. The graph still models import relationships rather than compiler-verified calls/types. Semantic parsing remains heuristic unless a parser-backed capability is actually integrated into indexing. Windows-specific behavior, MCP transport integration tests, and broader benchmark coverage remain unverified.
