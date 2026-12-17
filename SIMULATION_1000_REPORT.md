# X-RAY 1,000-Case Complex Simulation Report

## Method

`scripts/simulate-1000.mjs` runs 1,000 deterministic, isolated temporary-project scenarios. The campaign is exposed through `npm run simulate:1000` and is divided into ten families:

1. **Inventory (1–100):** nested projects, Unicode filenames, multiple languages, unknown extensions, secrets, binaries, ignored trees, and search.
2. **Graph (101–200):** side-effect imports, named imports, CommonJS `require`, re-exports, chains, reverse dependencies, and bounded paths.
3. **Freshness (201–300):** same-size replacements, preserved timestamps, strict hash verification, binary transitions, deletion, and persisted-index corruption.
4. **Retrieval (301–400):** quick/balanced/deep modes, Unicode content, empty matches, byte ceilings, token ceilings, source evidence, and sufficiency states.
5. **Policy (401–500):** enabled/disabled execution, allowlist combinations, missing executables, malformed arguments, alternatives, and non-executing diagnosis.
6. **Preview (501–600):** hash guards, invalid ranges, multiline replacements, LF/CRLF files, and read-only preview behavior.
7. **Mutation (601–700):** approved patch application, rollback, conflicts, Unicode replacements, newline preservation, and integrity checks.
8. **Security (701–800):** traversal, symlink escapes, outside-root targets, source retrieval containment, and repeated path resolution.
9. **Project (801–900):** package-like directory trees, ignored generated/vendor trees, mixed files, graph churn, and incremental changes.
10. **Combined (901–1000):** persistence reloads, graph plus retrieval workflows, token budgets, and corrupted versioned indexes.

## Initial result

The first run passed 980 cases and failed 20 cases in the combined persistence family. All 20 failures reproduced the same product defect: a syntactically valid index with an unsupported version such as `version: 999` was routed through the legacy migration path. It became an empty but apparently valid loaded index, so `ensureLoaded()` did not rebuild it.

## Fix

`XRayIndex.load()` now rejects any explicit index version other than the supported version 2. Unsupported versions are treated like corrupt indexes: the index is marked unloaded and `ensureLoaded()` performs a strict rebuild. A permanent regression test covers this recovery path.

## Final result

```text
Total cases: 1000
Passed:      1000
Failed:        0
```

The repository’s permanent suite also passed after the fix:

- `npm ci`
- `npm run build`
- `npm test` — 28 tests passed
- `npm run check` — 28 tests passed
- `npm run simulate:1000` — 1,000 cases passed

## Limits

This campaign increases coverage substantially but cannot prove the absence of all defects. It does not exhaustively model Windows filesystem behavior, network transport clients, every language grammar, concurrent writers at every crash point, ACL differences, or every Node.js version. The harness is deterministic and should be run alongside platform-specific and property-based testing.
