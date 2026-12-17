# Real Code-Assistant Scenario Report

## Scenario

A production-style TypeScript ESM authentication service was created in an isolated temporary project with:

- Refresh-token session handling.
- Token rotation service.
- API route and middleware callers.
- Runtime `.js` import specifiers pointing to `.ts` source files.
- Configuration, tests, README content, and Unicode-safe source retrieval.

The workflow simulated an assistant investigating: **“Why does refresh-token rotation return 401 after deployment?”**

The workflow performed a full scan, lexical and symbol search, bounded task-context retrieval, graph path analysis, reverse affected-file analysis, direct source retrieval, and symbol-noise checks.

## Defects found and fixed

### 1. TypeScript ESM graph resolution

Imports such as `import { refreshSession } from '../auth/session.js'` were left as unresolved `../auth/session.js` edges even when the source file was `session.ts`. This caused shortest paths and affected-file analysis to miss real relationships.

The resolver now maps runtime `.js`, `.jsx`, `.mjs`, and `.cjs` specifiers to matching `.ts` and `.tsx` source files while still accepting actual runtime files.

### 2. Overbroad secret detection

The previous `/token/i` filename rule classified ordinary source files such as `token-service.ts` as secrets. A real assistant could therefore lose the core implementation from search, retrieval, and graph analysis.

Secret detection now recognizes explicit token-secret filenames such as `token`, `access-token`, `refresh-token`, and `api-token`, without hiding normal names such as `token-service.ts`.

### 3. Heuristic symbol noise

The generic symbol heuristic reported import statements, control-flow keywords, and test/runtime calls such as `expect(...)` as declarations. The exclusion set now filters these common non-symbol names while retaining actual declarations.

## Final scenario result

```text
SCENARIO_RESULT=passed
```

The workflow successfully found the route-to-session-to-token-service path, identified all affected callers, retrieved the token-service source, and returned no false `expect` symbol result.

The scenario is reproducible with:

```bash
npm run scenario:assistant
```

## Validation

After these fixes:

- `npm ci`: passed
- `npm run build`: passed
- `npm test`: 30 tests passed
- `npm run check`: passed
- `npm run simulate:1000`: 1,000 cases passed
- `npm run scenario:assistant`: passed

The scenario demonstrates stronger real-assistant behavior but does not prove complete compiler-level semantic analysis. The graph and symbol layers remain heuristic and bounded as documented.
