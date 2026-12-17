# PROJECT X-RAY MCP

PROJECT X-RAY is a local-first project-intelligence MCP server for coding agents. It builds a compact, incremental index of a selected codebase and exposes evidence-backed search, retrieval, dependency-graph, token-budget, verification, and guarded change tools.

The default workflow is read-only. Source stays on the machine running X-RAY unless you deliberately expose the HTTP transport.

## What it provides

- Incremental indexing with atomic `.xray/index.json` persistence.
- File inventory for known and unfamiliar code, text, binary, secret, stale, unreadable, and oversized files.
- Lexical file search and dedicated symbol search.
- Explainable `quick`, `balanced`, and `deep` context retrieval.
- Optional model-token budgets for lower-cost agent context.
- Graphify-style file and symbol relationship queries.
- MCP stdio and Streamable HTTP transports.
- Optional Tree-sitter capability detection and parser-adapter foundation.
- Optional browser inspection through Playwright.
- Allowlisted non-shell command execution.
- Hash-checked patch proposals, approved application, backups, and rollback.

The optional browser, command, and mutation features are disabled by default. `gpt-tokenizer` is a required runtime dependency because token budgets must use model-token counts; run `npm ci` before starting X-RAY.

## Requirements

- Node.js 20 or newer.
- npm 10 or newer is recommended.
- An MCP-capable client such as Gemini CLI, Gemini Code Assist Agent mode in VS Code, Claude Code, Cursor, or another MCP client.

## Install and build

```bash
git clone <your-repository-url>
cd project-xray-mcp
npm ci
npm run check
```

`npm run check` builds TypeScript and runs the complete test suite.

## Run locally

Set `XRAY_ROOT` to the codebase that the agent should inspect:

```bash
XRAY_ROOT=/absolute/path/to/project npm start
```

The default process transport is MCP stdio. For development without building:

```bash
XRAY_ROOT=/absolute/path/to/project npm run dev
```

## Configure Gemini CLI or Gemini Code Assist

For a built local server, add the following to `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "project_xray": {
      "command": "node",
      "args": ["/absolute/path/to/project-xray-mcp/dist/server.js"],
      "env": {
        "XRAY_ROOT": "/absolute/path/to/project"
      }
    }
  }
}
```

Reload the client after changing its MCP configuration. Use Agent mode in Gemini Code Assist. Keep automatic approval disabled until the project behavior is familiar.

## Use the HTTP transport

```bash
XRAY_ROOT=/absolute/path/to/project npm run http
```

The HTTP transport requires a bearer token of at least 32 characters. Generate one and start the local endpoint with:

```bash
XRAY_ROOT=/absolute/path/to/project \
XRAY_HTTP_AUTH_TOKEN="$(openssl rand -hex 32)" \
npm run http
```

The local endpoint is `http://127.0.0.1:3000/mcp`; send `Authorization: Bearer <token>` with every request, including `/health`.

The server binds to loopback by default. To bind to a non-loopback `HOST`, you must explicitly set `XRAY_HTTP_ALLOW_REMOTE=1` and provide network restrictions such as a firewall, private network, or reverse proxy with HTTPS. Authentication remains mandatory; do not expose the plain HTTP listener directly to the public internet.

## Agent-efficient workflow

Use graph and search tools before reading source ranges:

1. Call `scan_project` once.
2. Call `graph_stats`, `search_symbols`, or `get_graph_node` to locate relevant structure.
3. Use `affected_files` before changing a file.
4. Use `retrieve_task_context` with a token budget.
5. Request exact source with `get_source_range` only when needed.
6. Use `propose_patch` before any approved mutation.

Example low-cost context request:

```json
{
  "task": "trace the authentication failure",
  "mode": "quick",
  "budgetTokens": 500,
  "maxRanges": 4
}
```

Compact JSON responses remove formatting overhead. Token budgets remove irrelevant context, not evidence from the index. Responses report when evidence is partial or insufficient.

## MCP tools

Core indexing and retrieval:

- `scan_project`
- `project_overview`
- `get_index_status`
- `search_files`
- `search_symbols`
- `get_source_range`
- `retrieve_task_context`

Graph intelligence:

- `graph_stats`
- `get_graph_node`
- `get_graph_neighbors`
- `shortest_graph_path`
- `affected_files`

Guarded capabilities:

- `get_capabilities`
- `estimate_tokens`
- `inspect_page`
- `run_approved_command`
- `propose_patch`
- `apply_patch`
- `rollback_patch`

See [docs/MCP-TOOLS.md](docs/MCP-TOOLS.md) for contracts and limits.

## Safety gates

All optional action features require explicit environment gates:

```bash
XRAY_ENABLE_BROWSER=1      # requires Playwright in the runtime
XRAY_ENABLE_EXECUTION=1   # enables the approved command runner
XRAY_ENABLE_MUTATIONS=1   # enables apply and rollback
XRAY_ALLOWED_COMMANDS=git,npm,node
```

Commands still use `shell: false`, an allowlist, timeouts, bounded output, and project-root containment. Patch application requires an exact SHA-256 baseline, explicit approval, and creates a backup first.

## Scope and limitations

X-RAY accepts any codebase at the inventory and retrieval layer. It records unfamiliar text files and reports unsupported, binary, secret, stale, and unreadable paths explicitly.

The graph layer currently resolves file imports and indexes heuristic symbols. It does not claim universal compiler-level semantics, complete call graphs, inheritance graphs, SCIP support, or community detection for every language. Tree-sitter and language-specific compiler integrations are separate future work.

## Repository guide

- [Architecture and data flow](docs/ARCHITECTURE.md)
- [MCP tool contracts](docs/MCP-TOOLS.md)
- [Branch and milestone map](docs/BRANCH-MAP.md)
- [v0.4 capability policy](docs/UPGRADE-0.4.md)
- [Release checklist](docs/RELEASE-CHECKLIST.md)
- [Changelog](CHANGELOG.md)
- [Gemini configuration example](examples/gemini-settings.json)

## Development

```bash
npm ci
npm run check
npm run dev
```

The project has no telemetry. The rebuildable `.xray/` directory and generated `dist/` directory are ignored by Git.

Normal incremental scans use file metadata as a performance hint and report `verification: "metadata-hints"`; they do not guarantee detection of a same-size, same-timestamp replacement. Set `XRAY_VERIFY_REUSED_HASH=1` to hash metadata-matching indexed text files before reuse, or use `scan_project` with `force: true` or `verify: true` for strict reprocessing.

Symbol and relationship results are heuristic unless a future parser-backed adapter is explicitly reported as active. The current index does not provide compiler-level type, reference, call, or inheritance resolution.

## License

MIT. See [LICENSE](LICENSE).
