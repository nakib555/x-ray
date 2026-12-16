# PROJECT X-RAY 0.4 capability upgrade

Version 0.4 adds guarded foundations for compiler-aware parsing, model-token estimation, browser observation, approved command execution, patch application, verification, and rollback.

The core remains usable without these optional capabilities. X-RAY does not claim deep compiler-level understanding for every language. Universal compiler semantics require the relevant compiler, language server, Tree-sitter grammar, or SCIP index for that language. The regex fallback remains available for all text formats.

## Capability policy

Tree-sitter is opt-in through `XRAY_ENABLE_TREESITTER=1` and the installed TypeScript grammar. The adapter contract is in `src/parser-adapters.ts`; unsupported languages use the documented heuristic fallback.

Token counts use `gpt-tokenizer` when available. Responses must label the tokenizer and whether the count is exact. Byte limits remain separate from token limits.

Browser inspection is opt-in through `XRAY_ENABLE_BROWSER=1` and requires the optional Playwright package. It returns compact observed facts and never runs during ordinary code search.

Command execution is opt-in through `XRAY_ENABLE_EXECUTION=1`. Commands use `shell: false`, an allowlist, project-root working-directory containment, timeouts, bounded output, and no inherited X-RAY execution flag. This is controlled verification, not arbitrary shell access.

Mutations are opt-in through `XRAY_ENABLE_MUTATIONS=1`. Patch application requires an expected file hash, a preview, explicit approval, a backup, and a rollback path. The default remains read-only.

## Remaining work

A complete compiler-level system still needs language-specific adapters and benchmarks. A complete visual system needs Playwright installation, screenshot artifact management, and source-map/framework mapping. Token optimization needs target-model tokenizer benchmarks. Safe changes need allowlisted verification profiles and concurrency tests. These are not silently presented as complete.
