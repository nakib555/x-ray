## 0.4.1 — targeted reliability and safety fixes

Removed stale dependency edges during reprocessing, added optional `XRAY_VERIFY_REUSED_HASH=1` strict verification for metadata-reused files, clarified command-diagnosis status fields, synchronized package/runtime versions, and added regressions for binary transitions and same-metadata changes.

Command diagnosis now uses path discovery without running the requested command and reports explicit availability, execution-policy, and allowlist statuses.

## Unreleased — environment capability intelligence

Added read-only `inspect_environment` and `diagnose_command` tools. They report discovered shell, runtime, executable, package, permission, allowlist, timeout, output, and HTTP-body capabilities; classify command limitations; and recommend compatible discovered alternatives without becoming a competing shell executor.

Hardened guarded patching with realpath checks, atomic replacement, pre-write conflict detection, backup manifests, backup integrity verification, post-write verification, and rollback conflict protection.

## 0.4.0 — guarded capability foundations

Added optional parser-adapter contracts, opt-in Tree-sitter capability detection, tokenizer-backed estimates, optional Playwright page observation, approved command execution, hash-checked patch preview/application, backups and rollback, and documentation of the capability policy.

Added compact MCP output, model-token retrieval budgets, resolved import edges, graph statistics, graph node and neighbor queries, shortest dependency paths, and bounded reverse-impact analysis. Added GitHub CI, contribution guidance, security guidance, and repository issue templates.

All execution, browser, and mutation features are disabled by default. Universal compiler-level understanding for every language is not claimed.
