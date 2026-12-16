# X-RAY V2.1 Remaining Limitations

The following capabilities are not complete and should not be presented as implemented:

- Compiler-level semantic analysis and verified definitions, references, calls, types, or inheritance.
- Unified symbol/file/test/documentation graph beyond heuristic import relationships.
- Rename-aware or same-metadata-safe incremental indexing.
- Persistent project memory and memory freshness/invalidation.
- Git-aware regression intelligence and test selection.
- Documentation version retrieval, drift detection, and deprecation analysis.
- Advanced browser layout, accessibility, interaction, and screenshot comparison diagnostics.
- MCP transport integration, cancellation, and Google AI Studio end-to-end verification.
- Windows-specific validation.
- Controlled performance benchmarks.

The existing implementation does provide bounded lexical indexing, retrieval, import traversal, environment diagnostics, optional browser observation, and guarded patch operations. Its confidence/provenance fields should be used when consuming heuristic results.
