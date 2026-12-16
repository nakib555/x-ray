# PROJECT X-RAY branch map

The repository currently has one development branch:

```text
master  ●  current implementation
  ├── M0  ●  local-first MCP foundation
  ├── M1  ●  language-agnostic inventory and text retrieval
  ├── M1.1 ●  incremental indexing and safety hardening
  ├── M1.2 ●  audit remediation and lexical postings
  ├── M2   ●  v0.3 retrieval quality and observability
  ├── M3   ●  v0.4 guarded analysis and change foundations
  ├── M2  ○  richer relationship graph and incremental updates
  ├── M3  ○  context optimization benchmarks and token metrics
  ├── M4  ○  visual and runtime intelligence
  ├── M5  ○  authorized editing, verification, and rollback
  └── M6  ○  desktop interface and release packaging
```

`●` means implemented in this checkout. `○` means planned and not part of the current release.

## M0: local-first MCP foundation

Implemented:

- TypeScript Node.js server.
- Official MCP SDK.
- Stdio transport.
- Streamable HTTP transport.
- Gemini CLI-compatible configuration example.
- Read-only MCP tool surface.
- Local-only operation with no model credentials.

## M1: language-agnostic inventory and text retrieval

Implemented:

- Explicit project-root selection with `XRAY_ROOT`.
- Directory exclusions.
- Secret-looking file exclusion.
- Binary and oversized-file records.
- Known-extension and shebang detection.
- Unknown text-file indexing.
- Content search.
- Best-effort symbols and headings.
- Import facts where syntax is recognizable.
- Hashes, generations, evidence paths, and retrieval statistics.
- Path traversal protection.

M1 is the current branch mark. It is the minimum release that can operate across mixed, unfamiliar, or partially unsupported codebases without silently dropping files.

### M1.1: incremental indexing and safety hardening

Implemented in version 0.2.0:

- Incremental reuse using size, modification time, and parser version hints.
- Strict full verification with `force` or `verify` scan options.
- Atomic index replacement.
- Deleted-file cleanup.
- Schema version 2 with parser and provenance metadata.
- Direct source reads limited to indexed text files.
- Real-path checks against symlink escape.
- Regression tests for changed, reused, deleted, secret, binary, and traversal cases.

### M1.2: audit remediation and lexical postings

Implemented in version 0.2.1:

- Current-file hash verification before exact source retrieval.
- Local lexical postings to avoid repeated full-file search reads.
- UTF-8 byte accounting for context budgets.
- Content-hit source ranges in task context retrieval.
- Valid empty-index loading and schema/root validation.
- Scan warnings for inaccessible directories.
- Bounded HTTP request bodies and timeout.
- Health response redaction.

### M2: v0.3 retrieval quality and observability

Implemented in version 0.3.0:

- Scan duration, bytes, reuse, change, removal, and warning metrics.
- Dedicated symbol-search ranking with score components.
- Quick, balanced, and deep retrieval modes.
- Content-hit source ranges, range deduplication, and maximum range limits.
- UTF-8 byte budgets with explicit budget type.
- Explainable evidence reasons and sufficiency status.
- Baseline report, MCP tool documentation, changelog, and release checklist.

### M3: v0.4 guarded analysis and change foundations

Implemented in version 0.4.0:

- Parser-adapter contract with universal regex fallback and opt-in Tree-sitter capability detection.
- Tokenizer-backed model-token counts with explicit exact/estimate labels.
- Optional Playwright visual inspection hook with compact observations.
- Approved command runner with allowlist, no shell, timeout, root containment, and bounded output.
- Hash-checked patch proposal, explicit approval, backup, apply, and rollback.
- MCP capability discovery and guarded tool schemas.

Universal compiler-level understanding for every language, full browser automation, and autonomous unrestricted editing remain intentionally unclaimed until language-specific implementations and repeatable tests exist.

## M2: relationship graph

Planned work:

- SQLite schema with migrations.
- Stable file and symbol IDs.
- More typed edges.
- Rename and deletion handling.
- Incremental updates from content hashes.
- Bounded graph traversal with explanations.
- Parser capability reporting per language.

## M3: context optimization

Planned work:

- Query-specific ranking.
- Overlap deduplication.
- Tokenizer-based budgets.
- Cache hit and index reuse metrics.
- Grounding evaluation.
- Reproducible benchmark fixtures.

No token-savings claim should be made until these metrics are measured against a fixed task set.

## M4: visual and runtime intelligence

Planned work:

- User-approved application startup.
- Playwright inspection.
- DOM and accessibility evidence.
- Console and network diagnostics.
- Screenshot artifacts.
- Before/after visual comparison.
- Confidence-scored visual-to-source candidates.

## M5: safe editing

Planned work:

- Change-impact analysis.
- Proposed edit plans.
- Authorization gates.
- Minimal patches.
- Baseline-hash checks.
- Diff preview.
- Test, build, and browser verification.
- Rollback records.

This branch must remain separate from the current read-only milestone until its permission model is implemented.

## M6: desktop interface and release packaging

Planned work:

- Project picker.
- Index progress.
- Architecture explorer.
- Runtime and visual panels.
- Agent activity and token metrics.
- Settings and exclusions.
- Signed release artifacts.

## Recommended Git workflow

Use short-lived branches from `master` for future milestones:

```bash
git switch master
git pull
git switch -c feat/m2-incremental-index
```

Keep each milestone branch focused. A branch should not claim completion until its tests, documentation, security checks, and measurable acceptance criteria are present.
