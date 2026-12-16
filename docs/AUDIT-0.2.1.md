# PROJECT X-RAY 0.2.1 audit remediation

The supplied source-code audit was written against the older 0.1.0 archive. Version 0.2.0 had already fixed several findings, including indexed-file source access, real-path checks, incremental scans, atomic writes, and force/verify behavior. Version 0.2.1 closes the remaining correctness and transport gaps identified by that audit.

## Remediated findings

`get_source_range` now requires an indexed text record, resolves the real target, verifies that it remains under the real project root, hashes the current bytes, and rejects stale content before returning a range. Secret, binary, oversized, unsupported, unreadable, and symlink entries are not eligible. Tests cover stale content and symlink escapes.

Search now uses a local lexical postings index built during scanning. Normal queries do not re-read every indexed file. Changed files rebuild their postings, unchanged files reuse them, and content-hit lines remain available as evidence.

Task context now tokenizes task terms, returns bounded source ranges for content hits as well as symbol hits, and uses UTF-8 byte length for `source_bytes_retrieved`. Stale or excluded evidence remains visible in the evidence list while its source range is omitted and an unresolved question is returned.

The loader validates index version, root, and required arrays. Valid empty indexes remain loaded and do not trigger repeated scans. Directory read failures are recorded as warnings, and overview responses expose `scanComplete` and `warnings`.

HTTP request bodies are capped by `XRAY_MAX_HTTP_BODY_BYTES`, defaulting to 1 MB. Invalid JSON returns a client error. Requests have a timeout. The health endpoint returns only service name and version, not the absolute project root. HTTP still binds to loopback by default and has no remote authentication.

## Remaining limitations

The lexical postings index is intentionally small and bounded. It is not a full FTS engine, does not support phrase ranking, and does not count model tokens. Search ranking remains deterministic and explainable but does not yet use dependency proximity, recency, runtime evidence, or benchmark-tuned weights.

The indexer still uses regular-expression semantic extraction. Symbol boundaries are heuristic, imports are unresolved strings, and no Tree-sitter, SCIP, type resolution, or confirmed call graph is present. Visual/runtime observation, editing, rollback, and benchmark comparison remain future milestones.

## Verification

Version 0.2.1 passes the TypeScript build, five unit tests, a stdio MCP tool-discovery smoke test, an HTTP health check, and an oversized HTTP request rejection check.
