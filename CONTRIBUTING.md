# Contributing to PROJECT X-RAY

Thank you for improving PROJECT X-RAY. Keep changes local-first, evidence-backed, token-aware, and safe by default.

## Development setup

```bash
npm ci
npm run check
```

Use Node.js 20 or newer. Do not commit `node_modules/`, `dist/`, `.xray/`, secrets, or generated logs.

## Change guidelines

- Preserve existing MCP tool names and input behavior when possible.
- Keep read-only behavior as the default.
- Add an explicit environment gate for execution, browser control, or mutations.
- Keep project-root containment and stale-content checks intact.
- Add tests for new indexing, graph, retrieval, security, or tool behavior.
- Document heuristic, optional, and unsupported capabilities accurately.
- Prefer compact responses with bounded results for agent-facing tools.

## Pull requests

Describe the user-facing behavior, safety impact, token-cost impact, and tests performed. Run `npm run check` before opening a pull request.
