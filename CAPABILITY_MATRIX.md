# X-RAY Capability Matrix

Status meanings: **Implemented** means the core behavior exists and has direct or meaningful automated coverage. **Partial** means a bounded subset exists but the advertised V2-level behavior is incomplete. **Missing** means no implementation was found. **Untested** identifies an integration or edge case not covered by the current suite.

| Capability | Status | Automated coverage | Verified limitation / next evidence needed |
|---|---|---|---|
| Stdio MCP transport | Implemented | Build only | Add client-level JSON-RPC smoke test |
| HTTP MCP transport | Implemented | None | Add auth, health, method, body-limit, and remote-bind integration tests |
| HTTP security | Implemented baseline | None | Token required; loopback default; public HTTPS/network boundary remains operational responsibility |
| File inventory | Implemented | Yes | Add permission errors, symlinks, large-tree tests |
| Incremental indexing | Partial | Yes | Same metadata can hide changes; add content verification policy and rename detection |
| Deleted-file cleanup | Implemented | Yes | Verify exclusion transitions and interrupted scans |
| Index recovery | Partial | No | Invalid JSON rebuilds; add backup/journal and recovery tests |
| Secret exclusion | Implemented baseline | Yes | Pattern-based; add configurable rules and false-positive review |
| Symbol extraction | Partial | Yes | Regex heuristic only; add parser-backed TypeScript/Python paths |
| Definition/reference lookup | Missing | No | Requires semantic index or language-service adapter |
| Token estimation | Implemented | Yes | Fallback is conservative estimate; do not equate with provider billing |
| Context retrieval | Partial | Yes | Lexical/file bounded; add dependency-aware progressive levels and related tests/config |
| Retrieval report | Partial | Yes | Has evidence/reasons/budgets; add explicit excluded-information and confidence rollup |
| Import graph | Partial | Yes | Resolved/unresolved import edges; add cycles and graph cache tests |
| Call/inheritance graph | Missing | No | Requires semantic parser/language services |
| Reverse impact analysis | Partial | Yes | Reverse imports only; add tests/API/state/event/test relationships |
| Environment profile | Implemented baseline | Yes | Add Windows and permission/probe failure cases |
| Command diagnosis | Implemented baseline | Yes | No actual failure classification without supplied execution result; add structured failure input |
| Approved execution | Implemented baseline | Yes | Improve quoting, structured errors, logging, risk classification |
| Browser DOM observation | Partial | No direct | Add cleanup and navigation-failure tests; optional dependency path is covered only by code review |
| Visual/layout diagnostics | Missing | No | Add bounded DOM/computed-style checks before visual AI |
| Patch preview | Implemented | Yes | Add realpath and newline/encoding tests |
| Patch application | Partial | Yes gate only | Make conflict check/write atomic and verify resulting hash |
| Rollback | Partial | No | Verify backup authenticity, destination identity, and interrupted recovery |
| Project memory | Missing | No | Design SQLite/JSON-backed isolated store and retrieval contract |
| Regression intelligence | Missing | No | Consume git diff/results without running a competing test agent |
| Documentation intelligence | Missing | No | Add offline-first manifest/version/documentation index |
| Unified task pipeline | Partial | No | Current context tool is not a full classifier/brief/verification pipeline |
| Benchmark suite | Missing | No | Add representative fixtures and measured baseline; no results should be invented |

## Current verified baseline

The current suite reports 18 passing tests. This matrix intentionally does not promote undocumented or untested behavior to complete status.
