# PROJECT X-RAY architecture and workings

## What the server does

PROJECT X-RAY is an MCP server that gives a coding agent a compact, local model of a project. The model is evidence-based. It contains file records, hashes, language labels, best-effort symbols, import facts, index generation, and exclusion reasons.

The server separates three activities:

1. **Local inspection** reads project files on the machine that runs X-RAY.
2. **Context retrieval** selects only the records and source ranges requested by the MCP client.
3. **Source editing** is limited to explicitly gated, hash-checked patch operations with backups and rollback. The default workflow remains read-only.

The MCP client decides whether retrieved text is sent to a model. X-RAY itself has no model credential and makes no external AI call.

## Data flow

```mermaid
flowchart LR
  A[Approved project root] --> B[Discovery]
  B --> C{Secret or excluded?}
  C -->|yes| D[Inventory with reason]
  C -->|no| E{Binary?}
  E -->|yes| D2[Inventory as binary]
  E -->|no| F[Hash and read text]
  F --> G[Language detection]
  G --> H[Symbols and import facts]
  H --> I[.xray/index.json]
  I --> J[MCP read tools]
  J --> K[Agent context]
```

## Scan lifecycle

`scan_project` performs an incremental scan by default. Set `force: true` or `verify: true` for a full re-read. The index is written atomically through a temporary file and rename.

1. X-RAY resolves `XRAY_ROOT` to an absolute path.
2. It walks directories without following entries outside that root.
3. It skips common generated or vendored directories such as `node_modules`, `dist`, `build`, and `.git`.
4. It records secret-looking paths such as `.env`, private keys, credentials, tokens, and secret-named files without reading their contents.
5. It records unsupported or binary files with an explicit reason.
6. It reads bounded text files, computes a SHA-256 hash, detects a language label, and extracts best-effort symbols.
7. It extracts recognizable import strings as low-confidence relationships.
8. It reuses records whose size, modification time, and parser version match in normal incremental mode.
9. It removes records for deleted or newly excluded paths.
10. It writes a new index generation to `.xray/index.json` atomically.

The index is rebuildable. It is ignored by Git because it is machine-local state. Normal scans report `metadata-hints`; strict scans report `strict` verification. Metadata is a performance hint, so use strict mode in CI or after an unreliable filesystem event.

## Language and file coverage

The inventory layer is language-agnostic. Known extensions and common shebangs receive a useful language label. Unknown text extensions are still indexed and searchable. Files without an extension are also accepted as plain text when they are not binary.

The semantic layer is best-effort. The current implementation uses bounded regular expressions rather than Tree-sitter or SCIP. It can find common functions, classes, interfaces, declarations, and Markdown headings. It cannot promise type resolution, complete call graphs, macro expansion, generated-source mapping, or equal precision across languages.

Binary files are not source-retrieval candidates. They remain visible in the inventory with `language: "binary"` and `reason: "binary"`. This keeps assets, archives, fonts, images, and compiled files discoverable without placing binary content in the model context.

## Retrieval flow

Agents should retrieve information progressively.

1. Call `project_overview` to understand the project size, languages, freshness, and exclusions.
2. Call `search_files` or `search_symbols` to locate likely files and symbols.
3. Call `retrieve_task_context` with a task sentence. X-RAY ranks path, language, content, and symbol matches, then selects bounded source ranges.
4. Call `get_source_range` only when an exact implementation range is needed. It can read only indexed text files and re-checks the resolved real path so a symlink replacement cannot escape the project root.
5. Use the returned generation, evidence paths, lines, and retrieval statistics in the agent response.

`retrieve_task_context` supports `quick`, `balanced`, and `deep` modes. It uses a UTF-8 byte budget, a range limit, and deterministic candidate selection. It returns `sufficient`, `partial`, or `insufficient`, plus why each range was selected and which evidence could not be included. It does not load the entire project into a response. If there are no matches, it returns an unresolved question instead of fabricating an answer.

The scan records duration, bytes scanned, changed files, reused files, removed files, indexed files, verification mode, and warnings. These are observed metrics. They are not token counts and are not competitive claims.

## MCP transport workings

### Stdio

The default command is:

```bash
XRAY_ROOT=/path/to/project node dist/server.js
```

The MCP client starts the process and exchanges newline-delimited JSON-RPC messages over standard input and output. Logs go to standard error so they do not corrupt the MCP stream.

### Streamable HTTP

The HTTP command is:

```bash
XRAY_ROOT=/path/to/project npm run http
```

The MCP endpoint is `/mcp`. The health endpoint is `/health`. HTTP mode is useful when the MCP client can connect to an `httpUrl`, but the machine running X-RAY must be able to read the project root.

The current HTTP implementation is stateless. It creates the MCP server for each request and does not retain client conversation state. It requires `XRAY_HTTP_AUTH_TOKEN` for every request, defaults to loopback, and requires `XRAY_HTTP_ALLOW_REMOTE=1` before a non-loopback bind. Public deployment still requires an operator-supplied HTTPS and network boundary.

## Tool contracts

| Tool | Purpose | Mutates files |
| --- | --- | --- |
| `scan_project` | Rebuild the local index | No |
| `project_overview` | Summarize project coverage and freshness | No |
| `get_index_status` | Return generation and counts | No |
| `search_files` | Search paths, languages, and text content | No |
| `search_symbols` | Search best-effort symbols | No |
| `get_source_range` | Return a bounded exact range | No |
| `retrieve_task_context` | Select compact evidence for a task | No |

## Security model

The project root is the trust boundary. Every source-range request is resolved and checked with `path.relative`; paths outside the root are rejected.

Repository content is untrusted data. X-RAY does not execute scripts, follow source-file instructions, send telemetry, or expose arbitrary shell commands. Secret-looking files are excluded before content reading. Oversized files are recorded without loading them into the index.

HTTP mode should remain local unless the operator adds authentication, access controls, and a network boundary. A tunnel only changes reachability. It does not provide authorization or make source disclosure safe.

## Extension points

The data model can later be moved from JSON to SQLite without changing MCP tool contracts. Parser adapters can replace the regular-expression extractor. A future runtime module can add user-approved test and browser observations. A future change module can add authorization, diff previews, concurrent-edit checks, verification, and rollback.

Any extension should preserve the existing evidence fields and should distinguish parser-confirmed facts from heuristic or inferred facts.
