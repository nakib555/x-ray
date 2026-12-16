# X-RAY V2.1 Repair Report

## Completed in this increment

| Repair | Affected files | Evidence |
|---|---|---|
| Transactional patch replacement | `src/change-engine.ts` | Realpath containment, immediate pre-write hash recheck, temp-file replacement, post-write hash verification |
| Backup integrity metadata | `src/change-engine.ts` | `.bak` plus mode-1 JSON manifest records original path and before/after/backup hashes |
| Rollback conflict protection | `src/change-engine.ts` | Validates backup location, manifest, backup hash, destination, and current post-patch hash before restoring |
| Rollback round-trip test | `test/capabilities.test.ts` | Applies a patch and restores the original content |
| Rollback concurrent-change test | `test/capabilities.test.ts` | Refuses to overwrite an unrelated target change |
| Documentation synchronization | `docs/ARCHITECTURE.md`, `docs/MCP-TOOLS.md`, `CHANGELOG.md` | Guarded mutation and authenticated HTTP behavior now match source |

## Preserved behavior

- Mutation still requires `XRAY_ENABLE_MUTATIONS=1` and explicit approval.
- Patch proposals remain read-only and require an exact SHA-256 baseline.
- Existing MCP tool names and response fields remain compatible.
- No unrestricted shell execution or autonomous coding behavior was introduced.

## Not yet repaired

Command argument parsing/cwd realpath handling, HTTP integration tests, incremental same-metadata freshness, browser `finally` cleanup, semantic adapter execution, and the larger V2 systems remain scheduled work.
