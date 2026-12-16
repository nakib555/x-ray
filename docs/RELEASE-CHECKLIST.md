# PROJECT X-RAY 0.3 release checklist

## Verified for this release

- [x] `npm install --package-lock-only` completes.
- [x] `npm run build` completes.
- [x] `npm test` completes with six tests passing.
- [x] Stdio MCP initialize and tool discovery smoke test passes.
- [x] HTTP health endpoint omits the absolute project root.
- [x] Oversized HTTP request body is rejected.
- [x] Traversal, secret, binary, symlink, stale-file, deletion, and empty-project tests pass.
- [x] Content-hit task retrieval returns bounded UTF-8 byte metrics.
- [x] Symbol search uses a dedicated pipeline.
- [x] The downloadable archive excludes `node_modules`, generated `dist`, local `.xray`, and `.git` state.
- [x] Optional capabilities compile without Playwright installed.
- [x] Execution and mutation tools are disabled unless explicit environment gates are set.
- [x] Token responses distinguish tokenizer-backed counts from conservative estimates.

## Not claimed yet

- [ ] Windows runtime test.
- [ ] Concurrent scan stress test.
- [ ] Crash-recovery test with an interrupted atomic replacement.
- [ ] Tokenizer-backed model token counts.
- [ ] Benchmark comparison against direct repository reading or Graphify.
- [ ] Tree-sitter or SCIP semantic accuracy.
- [ ] Visual/runtime observation.
- [ ] Safe editing, approval, verification, and rollback.
- [ ] Playwright browser runtime test on a real local page.
- [ ] Tree-sitter syntax extraction runtime test with a grammar WASM asset.

A release must not claim any unchecked item as complete.
