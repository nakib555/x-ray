# X-RAY V2.1 Next Development Priorities

| Rank | Work | Importance | Risk | Difficulty | Expected benefit |
|---|---|---:|---:|---:|---|
| 1 | Add HTTP/MCP integration tests and update stale configuration docs | High | High | Low | Prevent transport/security regressions and clarify deployment |
| 2 | Harden command runner with structured argv, realpath cwd, and structured failures | High | High | Medium | Safer and more compatible host-assistant coordination |
| 3 | Repair incremental freshness and rename detection | High | Medium | Medium | More trustworthy context and fewer unnecessary rescans |
| 4 | Route indexing through parser adapters with lazy TypeScript/Python semantic layers | High | Medium | High | Better definitions, references, and graph confidence |
| 5 | Add progressive dependency/test-aware retrieval | High | Medium | Medium | Smaller, more useful task context |
| 6 | Add Git diff/regression planning without executing tests | Medium | Medium | Medium | Better verification recommendations |
| 7 | Add isolated project memory with freshness metadata | Medium | Medium | Medium | Preserve verified project decisions across sessions |
| 8 | Add offline-first documentation indexing and drift checks | Medium | Low | Medium | Reduce stale API/config guidance |
| 9 | Add browser DOM/layout/accessibility diagnostics with cleanup tests | Medium | Medium | Medium | Better UI verification evidence |
| 10 | Establish measured cross-platform benchmarks | Medium | Low | Medium | Support low-resource design decisions with evidence |

Each priority should be implemented incrementally with tests and documentation updates. No priority should be declared complete without capability-specific evidence.
