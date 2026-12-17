import { describe, expect, it } from "vitest";
import { mkdtemp, rm, stat, symlink, writeFile, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { XRayIndex } from "../src/xray.js";

describe("XRayIndex", () => {
  it("indexes symbols and rejects path escape", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-"));
    await writeFile(path.join(root, "app.ts"), "export function greet(name: string) { return `Hi ${name}`; }\n");
    const xray = new XRayIndex(root);
    const data = await xray.scan();
    expect(data.symbols.some(s => s.name === "greet")).toBe(true);
    expect((await xray.sourceRange("app.ts", 1, 1)).text).toContain("greet");
    await expect(xray.sourceRange("../outside.txt")).rejects.toThrow("outside");
  });

  it("keeps unfamiliar text and binary files visible", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-any-"));
    await writeFile(path.join(root, "custom.langx"), "module Example\nVALUE = important_setting\n");
    await writeFile(path.join(root, "image.bin"), Buffer.from([0, 1, 2, 3]));
    const xray = new XRayIndex(root);
    const data = await xray.scan();
    expect(data.files.find(f => f.path === "custom.langx")?.indexed).toBe(true);
    expect(data.files.find(f => f.path === "image.bin")?.reason).toBe("binary");
    expect((await xray.search("important_setting"))[0]?.path).toBe("custom.langx");
  });

  it("does not hide ordinary token service source as a secret", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-token-service-"));
    await writeFile(path.join(root, "token-service.ts"), "export function rotateToken() { return true; }\n");
    await writeFile(path.join(root, "refresh-token.json"), "{\"value\":\"secret\"}\n");
    const xray = new XRayIndex(root);
    const data = await xray.scan({ force: true, verify: true });
    expect(data.files.find(file => file.path === "token-service.ts")?.indexed).toBe(true);
    expect(data.files.find(file => file.path === "refresh-token.json")?.reason).toBe("secret");
  });

  it("reuses unchanged files, refreshes changed files, removes deletions, and blocks secrets", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-incremental-"));
    await writeFile(path.join(root, "app.ts"), "export function first() { return 1; }\n");
    await writeFile(path.join(root, ".env"), "TOKEN=do-not-read\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    const reused = await xray.scan();
    expect(reused.scan_stats.reused_files).toBeGreaterThanOrEqual(1);
    await writeFile(path.join(root, "app.ts"), "export function second() { return 2; }\n");
    const changed = await xray.scan();
    expect(changed.symbols.some(s => s.name === "second")).toBe(true);
    await rm(path.join(root, "app.ts"));
    const removed = await xray.scan({ verify: true });
    expect(removed.scan_stats.removed_files).toBeGreaterThanOrEqual(1);
    await expect(xray.sourceRange(".env")).rejects.toThrow("indexed text file");
  });

  it("rejects stale content and symlink escapes", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-safety-"));
    const outside = await mkdtemp(path.join(tmpdir(), "xray-outside-"));
    await writeFile(path.join(root, "app.ts"), "export function stable() { return 1; }\n");
    await writeFile(path.join(outside, "secret.ts"), "export const leaked = true;\n");
    await symlink(path.join(outside, "secret.ts"), path.join(root, "link.ts"));
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    await writeFile(path.join(root, "app.ts"), "export function changed() { return 2; }\n");
    await expect(xray.sourceRange("app.ts")).rejects.toThrow("changed since indexing");
    await expect(xray.sourceRange("link.ts")).rejects.toThrow("indexed text file");
  });

  it("does not repeatedly scan a valid empty project", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-empty-"));
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    const first = await xray.overview();
    const second = await xray.overview();
    expect(first.files).toBe(0);
    expect(second.generation).toBe(first.generation);
  });

  it("rebuilds after an unsupported persisted index version", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-version-recovery-"));
    await writeFile(path.join(root, "app.ts"), "export function recovered() { return true; }\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    await writeFile(xray.dbPath, JSON.stringify({ version: 999, root, files: [], symbols: [], edges: [] }));
    const recovered = new XRayIndex(root);
    await recovered.ensureLoaded();
    expect((await recovered.overview()).files).toBe(1);
    expect((await recovered.searchSymbols("recovered"))[0]?.name).toBe("recovered");
  });

  it("returns explainable task context and keeps symbol search independent", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-retrieval-"));
    await writeFile(path.join(root, "feature.ts"), "// billing marker\nexport function chargeUser() { return '😀'; }\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    const symbols = await xray.searchSymbols("chargeUser", 1);
    expect(symbols[0]?.name).toBe("chargeUser");
    expect(symbols[0]?.score_components.exact_name).toBeGreaterThan(0);
    const context = await xray.context("billing marker", { mode: "quick", budgetBytes: 1000 });
    expect(context.source_ranges[0]?.matchType).toBe("content-posting");
    expect(context.retrieval_stats.budget_type).toBe("utf8-bytes");
    expect(context.sufficiency).toBeDefined();
  });

  it("enforces an optional model-token budget", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-token-budget-"));
    await writeFile(path.join(root, "feature.ts"), "// token budget marker\nexport function first() { return 'one'; }\nexport function second() { return 'two'; }\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    const context = await xray.context("token budget marker", { mode: "quick", budgetBytes: 2000, budgetTokens: 128 });
    expect(context.retrieval_stats.source_tokens_retrieved).toBeLessThanOrEqual(128);
    expect(context.retrieval_stats.budget_tokens).toBe(128);
    expect(context.retrieval_stats.budget_type).toBe("utf8-bytes-and-model-tokens");
  });

  it("supports bounded graph traversal and impact analysis", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-graph-"));
    await writeFile(path.join(root, "a.ts"), "import { b } from './b';\nexport function a() { return b; }\n");
    await writeFile(path.join(root, "b.ts"), "import { c } from './c';\nexport function b() { return c; }\n");
    await writeFile(path.join(root, "c.ts"), "export const c = 1;\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    expect((await xray.graphStats()).edges).toBeGreaterThanOrEqual(2);
    expect((await xray.shortestPath("a.ts", "c.ts")).found).toBe(true);
    expect((await xray.affected("c.ts", 2)).affected.map(item => item.id)).toContain("a.ts");
    expect((await xray.graphNeighbors("b.ts", "out")).neighbors[0]?.id).toBe("c.ts");
  });

  it("indexes bare side-effect imports", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-side-effect-import-"));
    await writeFile(path.join(root, "entry.ts"), "import './dependency';\nexport const entry = true;\n");
    await writeFile(path.join(root, "dependency.ts"), "export const dependency = true;\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    expect((await xray.graphNeighbors("entry.ts", "out")).neighbors.map(edge => edge.id)).toEqual(["dependency.ts"]);
  });

  it("resolves TypeScript ESM .js specifiers to source files", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-esm-specifier-"));
    await writeFile(path.join(root, "entry.ts"), "import { dependency } from './dependency.js';\nexport function entry() { return dependency; }\n");
    await writeFile(path.join(root, "dependency.ts"), "export const dependency = true;\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    expect((await xray.graphNeighbors("entry.ts", "out")).neighbors.map(edge => edge.id)).toEqual(["dependency.ts"]);
    expect((await xray.searchSymbols("import"))).toHaveLength(0);
  });

  it("resolves local workspace aliases in monorepo packages", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-workspace-alias-"));
    await (await import("node:fs/promises")).mkdir(path.join(root, "packages"), { recursive: true });
    await writeFile(path.join(root, "packages/gateway.ts"), "import { auth } from '@auth/public.js';\nexport function gateway() { return auth; }\n");
    await (await import("node:fs/promises")).mkdir(path.join(root, "packages/auth/src"), { recursive: true });
    await writeFile(path.join(root, "packages/auth/src/public.ts"), "export const auth = true;\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    expect((await xray.graphNeighbors("packages/gateway.ts", "out")).neighbors.map(edge => edge.id)).toEqual(["packages/auth/src/public.ts"]);
  });

  it("removes dependency edges when a provider becomes binary or loses imports", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-edge-refresh-"));
    await writeFile(path.join(root, "a.ts"), "import { b } from './b';\nexport const a = b;\n");
    await writeFile(path.join(root, "b.ts"), "import { c } from './c';\nexport const b = c;\n");
    await writeFile(path.join(root, "c.ts"), "export const c = 1;\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    expect((await xray.graphNeighbors("b.ts", "out")).neighbors.map(edge => edge.id)).toContain("c.ts");
    await writeFile(path.join(root, "b.ts"), Buffer.from([0, 1, 2, 3]));
    await xray.scan({ verify: true });
    expect((await xray.graphNeighbors("b.ts", "out")).neighbors).toHaveLength(0);
    await writeFile(path.join(root, "b.ts"), "export const b = 2;\n");
    await xray.scan({ verify: true });
    expect((await xray.graphNeighbors("b.ts", "out")).neighbors).toHaveLength(0);
  });

  it("refreshes modified imports, removes deleted nodes, and preserves unchanged edges", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-edge-transitions-"));
    await writeFile(path.join(root, "a.ts"), "import { b } from './b';\nexport const a = b;\n");
    await writeFile(path.join(root, "b.ts"), "import { c } from './c';\nexport function b() { return c; }\n");
    await writeFile(path.join(root, "c.ts"), "export const c = 1;\n");
    await writeFile(path.join(root, "d.ts"), "export const d = 1;\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    const unchanged = await xray.scan();
    expect(unchanged.scan_stats.reused_files).toBeGreaterThanOrEqual(4);
    expect((await xray.graphNeighbors("b.ts", "out")).neighbors.map(edge => edge.id)).toContain("c.ts");
    await writeFile(path.join(root, "b.ts"), "import { d } from './d';\nexport function b() { return d; }\n");
    await xray.scan({ verify: true });
    expect((await xray.graphNeighbors("b.ts", "out")).neighbors.map(edge => edge.id)).toEqual(["d.ts"]);
    await rm(path.join(root, "d.ts"));
    await xray.scan({ verify: true });
    expect((await xray.graphNeighbors("b.ts", "out")).neighbors.map(edge => edge.id)).toEqual(["./d"]);
    await writeFile(path.join(root, ".xray", "index.json"), "{corrupt");
    const recovered = new XRayIndex(root);
    await recovered.ensureLoaded();
    expect((await recovered.graphStats()).edges).toBe(2);
  });

  it("supports optional strict hash verification for same-size, same-timestamp changes", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-freshness-"));
    const file = path.join(root, "same.ts");
    await writeFile(file, "export function one() {}\n");
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    const originalStat = await stat(file);
    await writeFile(file, "export function two() {}\n");
    await utimes(file, originalStat.atime, originalStat.mtime);
    const replacementStat = await stat(file);
    const indexedRecord = xray.data.files.find(record => record.path === "same.ts")!;
    indexedRecord.mtimeMs = replacementStat.mtimeMs;
    delete indexedRecord.mtimeNs;
    await xray.saveAtomic();
    process.env.XRAY_VERIFY_REUSED_HASH = "1";
    try {
      const strictXray = new XRayIndex(root);
      const strictScan = await strictXray.scan();
      expect(strictScan.scan_stats.reused_files).toBe(0);
      expect(strictScan.symbols.some(symbol => symbol.name === "two")).toBe(true);
    } finally { delete process.env.XRAY_VERIFY_REUSED_HASH; }
  });

  it("clips oversized source requests without weakening freshness checks", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-source-limit-"));
    await writeFile(path.join(root, "large.ts"), Array.from({ length: 400 }, (_, i) => `export const line${i} = ${i};`).join("\n"));
    const xray = new XRayIndex(root);
    await xray.scan({ force: true, verify: true });
    const result = await xray.sourceRange("large.ts", 1, 10000);
    expect(result.endLine).toBe(240);
    expect(result.truncated).toBe(true);
    expect(result.freshness).toBe("verified");
  });
});
