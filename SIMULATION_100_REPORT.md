# X-RAY 100-Case Simulation Report

## Scope

A reproducible adversarial harness was added at `scripts/simulate-100.mjs` and exposed as `npm run simulate:100`. It creates isolated temporary projects and exercises 100 cases across five areas:

- Cases 1–20: filesystem inventory, nested paths, ignored directories, secrets, binary files, symlinks, deletions, and corrupt indexes.
- Cases 21–40: import graphs, side-effect imports, import transitions, unresolved targets, reverse dependencies, bounded traversal, and symbol nodes.
- Cases 41–60: token budgets, stale source detection, source limits, lexical search, symbol search, retrieval modes, UTF-8 content, and budget clipping.
- Cases 61–80: command discovery, disabled execution, allowlist policy, unavailable executables, argument handling, and the guarantee that diagnosis does not execute commands.
- Cases 81–100: patch previews, approval gates, hash conflicts, traversal and symlink protection, apply/rollback integrity, newline handling, malformed targets, repeated application, and disabled rollback.

## Initial findings

The first run produced 78 passes and 22 failures. Most failures were simulation setup or expectation errors: the harness did not create parent directories, expected secret records to be omitted even though X-RAY intentionally records them as excluded, joined already-root-relative backup paths twice, and used bare imports to test behavior that the parser did not yet support.

Two failures were genuine product defects:

1. Bare JavaScript/TypeScript side-effect imports such as `import './dependency';` were not extracted, so their graph edges were missing.
2. Applying a patch to a CRLF file normalized line endings to LF.

## Fixes

- Extended import extraction to recognize bare side-effect imports.
- Preserved CRLF when constructing patch previews and applying patches.
- Added permanent regression tests for both defects.
- Added `npm run simulate:100` for repeatable future adversarial testing.

## Final evidence

After correcting the harness and applying the two fixes:

```text
Total cases: 100
Passed:      100
Failed:        0
```

The required project validation also passed after the fixes:

- `npm ci`
- `npm run build`
- `npm test` — 27 tests passed
- `npm run check` — 27 tests passed
- `npm run simulate:100` — 100 cases passed

## Remaining limitations

This is broad scenario testing, not proof of universal correctness. It does not cover every operating system, filesystem implementation, permission model, concurrent writer race, process crash point, network transport client, or language grammar. The simulation is deterministic and should be supplemented with platform-specific and property-based testing in future work.
