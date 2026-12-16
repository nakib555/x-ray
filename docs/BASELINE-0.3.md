# PROJECT X-RAY 0.3 baseline

## Actual repository structure

The core is a small Node.js and TypeScript MCP server. `src/xray.ts` contains project discovery, index persistence, lexical postings, symbol extraction, source freshness checks, and retrieval. `src/server.ts` registers the MCP tools and starts stdio or Streamable HTTP transport. `test/xray.test.ts` contains the security, indexing, freshness, and retrieval regression suite. `examples/gemini-settings.json` contains a Gemini CLI-compatible configuration. `docs/` contains architecture, audit, branch, and release notes.

The local state file is `.xray/index.json`. It is ignored by Git. The distributable repository includes source, tests, documentation, the lockfile, and package metadata, but not `node_modules`, generated `dist`, or local index state.

## Preserved behavior

The existing MCP tools remain available: `scan_project`, `project_overview`, `get_index_status`, `search_files`, `search_symbols`, `get_source_range`, and `retrieve_task_context`. The server remains read-only. It does not execute repository scripts, call an external model, modify source files, or require a GPU.

The `scan_project.force` option remains valid. `verify` is an added optional field. Existing scan statistics keep their previous snake_case names while new metrics are also stored in the index.

## Implemented in 0.3.0

The index records scan generation, freshness, parser provenance, warnings, lexical postings, and observed scan metrics. Search uses postings rather than re-reading every indexed file for each normal query. Symbol search has a separate pipeline and returns score components.

Task retrieval accepts `quick`, `balanced`, and `deep` modes. It splits natural-language tasks into terms, selects content and symbol evidence, deduplicates ranges by file, verifies freshness before reading source, tracks UTF-8 bytes, reports sufficiency, and includes reasons for selected ranges.

The release adds MCP schemas for the new retrieval options without breaking old calls. It also keeps local HTTP defaults, body limits, request timeouts, root redaction, atomic index replacement, and strict source freshness checks.

## Confirmed limitations

Regex extraction remains a fallback rather than a parser adapter framework. Symbol end lines are approximate. Imports are unresolved strings. There is no Tree-sitter, SCIP, confirmed call graph, runtime observer, dashboard, change engine, tokenizer, or competitive benchmark.

The retrieval score is deterministic and explainable but not benchmark-tuned. The byte budget limits source ranges and labels them as UTF-8 bytes. It is not a model-token count.

## File-by-file change plan for the next milestone

`src/xray.ts` should gain parser adapter interfaces and richer typed evidence records after benchmark fixtures exist. `src/server.ts` should add only tools backed by implemented behavior, such as a bounded relationship query or file summary. `test/` should add benchmark fixtures and concurrent-scan tests. A separate optional dashboard should consume actual overview and retrieval metrics without becoming a core dependency.
