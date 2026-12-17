# Ten Additional Real Assistant Scenarios

Ten new production-style assistant workflows were executed against isolated temporary projects:

1. Monorepo package-to-package ESM path resolution.
2. Barrel exports with nested implementation dependencies.
3. TypeScript declaration and implementation split.
4. Extensionless ESM imports.
5. Directory imports resolving through `index.ts`.
6. CommonJS `require()` with JavaScript source.
7. Test helper and assertion calls excluded from symbol results.
8. Token-service source versus explicit refresh-token configuration secrets.
9. Unicode documentation and source retrieval under byte/token budgets.
10. Internal symlink handling and source containment.

Result:

```text
Total:  10
Passed: 10
Failed:  0
```

The scenarios found no additional product defects after the prior fixes. They are reproducible with:

```bash
npm run scenario:assistant:10
```

The scenarios complement, rather than replace, the 30 permanent tests and 1,000-case simulation campaign. They still do not prove universal compiler-level semantic correctness across all languages or operating systems.
