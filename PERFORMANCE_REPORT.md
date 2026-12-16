# X-RAY V2.1 Performance Report

## Measurements

No controlled performance benchmark was run in this increment. Therefore this report does not claim indexing-speed, memory, latency, or token-savings improvements.

## Current performance-relevant design observations

- Normal scans reuse records using size, modification time, and parser version; strict scans reread and hash eligible files.
- The index is held in memory and serialized as one JSON document. This is lightweight for small projects but may become costly for large repositories.
- Search uses bounded postings and deterministic in-memory ranking.
- Retrieval enforces byte, optional tokenizer, range-count, and source-range limits.
- Browser and executable probes are opt-in and bounded by time/output limits.
- Semantic parsers are not loaded into the indexing path today.

## Required next benchmark

Use a documented fixture with repository file count, total bytes, language mix, and hardware/OS recorded. Measure cold startup, full scan, incremental scan after one edit, search latency, retrieval latency, peak memory, and strict verification overhead. Compare the current baseline before changing storage or adding parsers.
