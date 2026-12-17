# X-RAY V2.1 Test Report

## Commands executed

```text
npm run check
```

This runs:

```text
npm run build && npm test
```

## Results

- TypeScript build: passed.
- Test files: 2 passed (`test/xray.test.ts`, `test/capabilities.test.ts`).
- Tests: **25 passed**.
- Skipped tests: none reported.
- Unresolved test failures: none.

## New coverage

- Environment profile reports the current runtime and executable discovery without enabling command execution.
- Command diagnosis identifies an executable blocked by `XRAY_ALLOWED_COMMANDS`.
- Patch application and rollback complete an integrity-checked round trip.
- Rollback refuses to overwrite a target changed after patch application.
- Graph regressions cover import modification/removal, binary transition, deletion, unchanged reuse, and corrupt-index recovery.
- Command diagnosis covers unavailable, execution-disabled, not-allowlisted, and allowlisted states without running the requested command.

## Not yet covered

HTTP transport integration, MCP JSON-RPC client compatibility, Windows-specific path/permission behavior, corrupt-index recovery, same-size/same-mtime changes, rename detection, parser-backed semantics, browser cleanup on failure, large-repository benchmarks, project memory, regression selection, and documentation retrieval.

No benchmark or Google AI Studio compatibility claim is made by this report.
