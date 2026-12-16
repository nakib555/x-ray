# PROJECT X-RAY 0.2.0 code-level audit

This audit compares the architecture upgrade blueprint with the implementation in `src/xray.ts`, `src/server.ts`, and `test/xray.test.ts`. It is based on the current repository, not only the architecture prose.

## Verified

The project root is canonicalized at construction time. Source-range paths are checked before index eligibility, resolved through `realpath`, and rejected if they escape the approved root. The test suite covers a direct traversal attempt.

Secret-looking files are excluded before content reads. Binary files and oversized files remain visible as non-indexed records. The test suite covers a secret file and a binary file.

The index now carries schema version 2, generation, scan mode, strict-verification status, file hash, size, modification time, parser version, kind, provenance, symbols, and relationships. The server remains read-only and exposes no shell or arbitrary write tool.

Normal scans reuse records when path metadata and parser version match. Changed files are re-read and re-parsed. Deleted files disappear from the new generation. `force: true` and `verify: true` bypass metadata reuse. The test suite covers reuse, change, deletion, and strict verification.

Index persistence uses a temporary file followed by rename. The MCP tool names remain compatible with the prior release. `scan_project` adds optional `force` and `verify` fields rather than replacing the tool.

Unknown text extensions remain searchable. Known extensions and common shebangs receive language labels. Symbol and relationship provenance is explicit, with heuristic symbols marked `regex_heuristic` and imports marked `import_string_unresolved`.

The build, unit tests, stdio MCP handshake, and HTTP health endpoint have passed in this environment.

## Partially implemented

The incremental shortcut uses size, modification time, and parser version as metadata hints. It does not independently hash unchanged files in normal mode. Strict verification exists for cases where metadata cannot be trusted, but a filesystem watcher and periodic reconciliation are not implemented.

Retrieval is bounded by a byte budget and returns generation, evidence, ranges, and unresolved questions. It does not yet implement the blueprint’s full weighted ranking model, range merging, dependency proximity, token budget, cache keys, or sufficiency score.

The relationship layer stores import strings, but it does not resolve imports to project files. There is no confirmed call graph, export graph, parent symbol identity, byte offsets, or parser adapter interface yet.

The HTTP transport is local by default and stateless. It has no authentication or authorization layer for remote exposure. The README documents this boundary and advises against public exposure.

## Not implemented in 0.2.0

The repository does not yet include SQLite, Tree-sitter, SCIP, a file watcher, runtime observation, browser or visual intelligence, benchmark corpus, token counting, edit proposals, authorization gates, patch application, verification commands, rollback, or a desktop UI.

There are no competitive claims against Graphify. A benchmark must be built before making one.

## Acceptance status

The current release meets the read-only foundation, root containment, secret exclusion, rebuildability, generation tracking, progressive MCP workflow, bounded retrieval, and explicit uncertainty requirements. It does not yet meet the full incremental correctness proof, token-efficiency measurement, parser-adapter, visual, runtime, or editing requirements.

The next engineering priority is retrieval quality and benchmark instrumentation after incremental indexing has been exercised on representative repositories.
