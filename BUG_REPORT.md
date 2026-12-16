# X-RAY V2 Bug and Risk Report

This report lists defects, correctness risks, and scope gaps found by source audit. Severity reflects likely impact in the intended local coding-assistant deployment.

| ID | Severity | Area | Finding | Consequence | Recommended fix |
|---|---|---|---|---|---|
| BUG-001 | Resolved | Patch application | The original implementation validated the hash, copied a backup, then wrote the destination without a second identity check or atomic replacement | A concurrent edit could have been overwritten after preview | Repaired in `src/change-engine.ts` with a second hash check, atomic replacement, and post-write verification |
| BUG-002 | Resolved | Rollback | The original implementation did not verify backup metadata/hash or bind the backup to the intended original | Wrong or tampered backup could have been restored | Repaired with a hashed manifest, validated destination, backup integrity check, and post-restore verification |
| BUG-003 | Medium | Incremental index | Normal scan reuses a record using only size, mtime, and parser version | Same-size/same-mtime edits can remain stale | Add configurable periodic/content-hash verification or filesystem identity metadata; expose freshness clearly |
| BUG-004 | Medium | Incremental index | Renames are treated as delete plus new file; no rename identity is retained | History/cache reuse is lost and impact reporting is noisier | Match content hashes during scan and record rename provenance |
| BUG-005 | Medium | Command runner | Command text is split on whitespace, so quoted arguments and escaped spaces are not represented correctly | Valid assistant-generated commands may be misinterpreted | Accept structured argv or a conservative tokenizer; never fall back to shell parsing |
| BUG-006 | Medium | Command runner | cwd containment is lexical and does not realpath the directory before execution | A symlinked cwd may escape the approved root | Resolve and realpath cwd, then enforce containment before spawn |
| BUG-007 | Medium | Browser inspection | Browser close occurs only on the successful path | Browser/process resources can leak after navigation or evaluation failure | Use `try/finally`; return bounded structured failure diagnostics |
| BUG-008 | Medium | HTTP transport | Authentication and bind gates lack integration tests | Security regressions could pass CI unnoticed | Add an ephemeral-server test matrix for missing, invalid, valid token and remote-bind policy |
| BUG-009 | Low | Retrieval | Context selection deduplicates by file path, so multiple high-value symbols in one file compete with each other | Relevant evidence can be omitted | Deduplicate ranges by overlap while allowing multiple meaningful symbol ranges |
| BUG-010 | Low | Graph | Edges are import-string relationships; unresolved external/package edges are retained as opaque strings | Traversal can appear connected without verified local target | Mark external/unresolved edges distinctly and exclude them from local path claims |
| BUG-011 | Low | Environment profile | Package-manifest parsing is intentionally shallow and does not prove packages are installed | Profile may be mistaken for an installation inventory | Separate declared dependencies from discovered installed modules and label each source |
| BUG-012 | Low | Documentation | `docs/ARCHITECTURE.md` still says HTTP authentication is outside the milestone, while the implementation now requires a token | Operator guidance is inconsistent | Update architecture and release docs in the same change |

## Scope gaps, not defects

The following are requested V2 capabilities with no current implementation: persistent project memory, regression intelligence, documentation retrieval/version compatibility, compiler-level semantic analysis, advanced browser layout/accessibility diagnostics, benchmark suite, and a unified task-intelligence pipeline.

## Security note

No unrestricted shell execution was introduced. The environment profiler performs bounded read-only executable/version probes and does not execute requested user commands. Risky mutation remains explicitly gated.
