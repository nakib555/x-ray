# PROJECT X-RAY MCP tools

All tools are read-only. All source-bearing responses include the index generation. Exact source ranges also include the indexed file hash and `freshness: "verified"`.

## `scan_project`

Input: `force?: boolean`, `verify?: boolean`.

The default scan reuses unchanged records using metadata hints. `force: true` or `verify: true` performs a strict full scan. The response includes overview data and `scan_stats` with reused files, changed files, removed files, bytes scanned, duration, verification mode, and warnings.

## `project_overview`

Returns the approved root, generation, file counts, language counts, symbol and relationship counts, scan completeness, warnings, exclusions, and the last observed scan metrics. The HTTP health endpoint is intentionally less detailed and does not expose the root.

## `get_index_status`

Returns a compact generation and count view for clients that do not need the full overview.

## `search_files`

Input: `query`, optional `limit`.

Searches path, language, and local lexical content postings. Content hits preserve a line number. Normal search does not re-read all indexed files.

## `search_symbols`

Input: `query`, optional `limit`.

Uses a dedicated symbol pipeline. Each result includes a score, score components, approximate line range, provenance, and confidence. General path or content matches cannot crowd symbol results out of the requested limit.

## `get_source_range`

Input: `path`, optional `startLine`, `endLine`.

The path must be a current indexed text record. Secret, binary, oversized, unsupported, unreadable, excluded, stale, and outside-root paths are rejected. The current bytes are hashed before returning content. A request is capped at 240 lines and reports `truncated: true` when the requested range exceeds that cap.

## `retrieve_task_context`

Input: `task`, optional `budgetBytes`, `budgetTokens`, `mode`, and `maxRanges`.

Modes are:

- `quick`: small candidate set and short ranges.
- `balanced`: default mode with bounded source evidence.
- `deep`: wider candidate set and larger ranges.

The response includes `sufficiency` as `sufficient`, `partial`, or `insufficient`; evidence items; source ranges; selection reasons; provenance; unresolved questions, and retrieval statistics. `budgetTokens` uses the installed tokenizer when available and enforces a model-token ceiling on source text. Use `mode: "quick"` with a small `budgetTokens` value for low-cost agent planning. MCP responses are emitted as compact JSON to avoid formatting whitespace.

## Guarded v0.4 tools

## Graph intelligence tools

PROJECT X-RAY includes a compact Graphify-style relationship layer over its indexed files and symbols. Current edges are primarily import relationships, so these tools are useful for dependency navigation and impact checks without opening many source files.

`graph_stats` returns bounded node, edge, language, and generation counts.

`get_graph_node` finds file and symbol nodes by identifier.

`get_graph_neighbors` returns bounded incoming, outgoing, or bidirectional relationships.

`shortest_graph_path` finds a short import path between two files.

`affected_files` performs bounded reverse-import traversal to identify files that may be affected by a change.

All graph results have hard limits and compact fields. Full compiler-level call graphs, community detection, and universal language AST graphs are not claimed yet.

`get_capabilities` reports installed and enabled optional capabilities. It does not enable anything.

`inspect_environment` returns a read-only capability profile containing the operating system, shell, runtime versions, discovered executables, supported package manifests, project-root permissions, configured allowlist, timeout, output, and HTTP-body limits. Probes are bounded version checks; this tool does not execute user commands.

`diagnose_command` accepts a command string and reports whether its executable is discovered, unavailable, or prohibited by the current X-RAY policy. It may recommend an already discovered alternative, but never runs the requested command. X-RAY remains complementary to the host assistant's shell capability rather than replacing it.

Its structured fields separate `executableAvailable`, `executionEnabled`, and `allowedByPolicy`. `status` is `executable_available_allowed`, `executable_available_execution_disabled`, `executable_available_not_allowlisted`, or `executable_unavailable`; binary presence alone is never reported as executable by X-RAY policy. Diagnosis uses path discovery only and does not run the requested command or its version flag.

`estimate_tokens` requires the installed `gpt-tokenizer` runtime dependency and returns exact tokenizer-backed counts. It always separates token counts from UTF-8 bytes and labels the tokenizer; a missing dependency is an installation/configuration error rather than a silent UTF-8 fallback.

`inspect_page` uses Playwright only when `XRAY_ENABLE_BROWSER=1`. The optional package must be installed separately. It returns compact page text, visible controls, console errors, failed requests, and an optional screenshot flag.

`run_approved_command` requires `XRAY_ENABLE_EXECUTION=1`. It accepts only commands in `XRAY_ALLOWED_COMMANDS` or the conservative built-in allowlist, uses `shell: false`, keeps the working directory under the project root, enforces a timeout, and bounds output.

`propose_patch` is always read-only. `apply_patch` requires `XRAY_ENABLE_MUTATIONS=1`, an exact expected SHA-256 hash, a valid line range, and the literal approval value `true`. It creates an integrity-recorded backup, rechecks the target before replacement, writes atomically, and verifies the resulting hash. `rollback_patch` requires the same mutation gate and explicit approval; it verifies the backup manifest and refuses to overwrite a target that changed after patch application.
