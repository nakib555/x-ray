# Hardest Integrated Assistant Scenario

## Scenario

A single production-style monorepo workflow combined:

- Gateway, authentication, worker, and test packages.
- ESM `.js` specifiers targeting TypeScript source.
- Local workspace alias `@auth/public.js`.
- Barrel exports and transitive auth dependencies.
- CommonJS worker imports.
- Generated and vendor trees.
- Secret configuration files and `.env.production`.
- Unicode documentation and source replacements.
- Internal and external symlinks.
- Incremental strict-hash refresh.
- Stale source rejection.
- Guarded patch application and rollback.
- Command discovery, execution gating, and allowlist diagnosis.
- Unsupported persisted-index version recovery.

The simulated assistant investigated a production refresh-token 401 incident, traced the gateway route through the auth barrel and refresh service to the token service, retrieved evidence under byte/token budgets, calculated affected callers, applied and rolled back a guarded Unicode patch, checked command policy, and recovered from a deliberately unsupported index version.

## Defect found

The scenario initially failed because `@auth/public.js` was interpreted as an npm-scoped package instead of a local workspace alias. The graph therefore could not connect the gateway to the authentication package.

The resolver now recognizes local monorepo aliases such as `@auth/public.js` when a matching file exists under `packages/auth/src/`. It retains ordinary unresolved behavior for external packages and supports scoped package-style paths separately.

## Final result

```text
Scenario: passed
Files indexed: 12
Initial graph edges: 6
Route-to-token path: 4 nodes / 3 hops
Affected callers: 4
Final recovered files: 12
```

Reproduce with:

```bash
npm run scenario:hardest
```

## Limitations

This scenario is intentionally broad but still does not replace compiler-backed semantic analysis, all package-manager workspace conventions, platform-specific ACL testing, or exhaustive concurrent-write/crash testing.
