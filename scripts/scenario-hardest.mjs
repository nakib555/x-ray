import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { XRayIndex } from "../dist/xray.js";
import { diagnoseCommand } from "../dist/environment-capabilities.js";
import { applyPatch, proposePatch, rollbackPatch } from "../dist/change-engine.js";

const root = await mkdtemp(path.join(tmpdir(), "xray-hardest-"));
const outside = await mkdtemp(path.join(tmpdir(), "xray-hardest-outside-"));
const put = async (rel, content, base = root) => { const file = path.join(base, rel); await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, content); return file; };
const sha = value => createHash("sha256").update(value).digest("hex");
const oldMutation = process.env.XRAY_ENABLE_MUTATIONS;
const oldExecution = process.env.XRAY_ENABLE_EXECUTION;
const oldAllowlist = process.env.XRAY_ALLOWED_COMMANDS;
try {
  // A realistic monorepo with ESM runtime specifiers, CJS worker code, barrels, tests, docs, and generated/vendor trees.
  await put("packages/gateway/src/routes.ts", "import { refresh } from '@auth/public.js';\nimport { audit } from './audit.js';\nexport function handleRefresh(user: string, token: string) { audit(user); return refresh(user, token); }\n");
  await put("packages/gateway/src/audit.ts", "export function audit(user: string) { return `audit:${user}`; }\n");
  await put("packages/auth/src/public.ts", "export { refresh } from './refresh.js';\n");
  await put("packages/auth/src/refresh.ts", "import { rotate } from './token-service.js';\nexport function refresh(user: string, token: string) { if (!token) throw new Error('401'); return rotate(user); }\n");
  await put("packages/auth/src/token-service.ts", "export function rotate(user: string) { return `rotated:${user}`; }\n");
  await put("packages/worker/index.cjs", "const audit = require('../gateway/src/audit'); module.exports = function run() { return audit('worker'); };\n");
  await put("packages/auth/test/refresh.test.ts", "import { refresh } from '../src/public.js';\ndescribe('refresh', () => { it('rotates', () => { expect(refresh('u', 't')).toContain('rotated'); }); });\n");
  await put("packages/auth/config/refresh-token.json", "{\"token\":\"production-secret\"}\n");
  await put("docs/incident-流程.md", "# Refresh 401 incident\ntrace_marker_hardest\n");
  await put("dist/generated.js", "export const generated = true;\n");
  await put("vendor/library.js", "module.exports = {};\n");
  await put(".env.production", "JWT_SECRET=never-index\n");
  await put("README.md", "Authentication gateway and worker monorepo.\n");
  await put("outside/secret.ts", "export const outsideSecret = true;\n", outside);
  await symlink(path.join(outside, "outside/secret.ts"), path.join(root, "packages/auth/src/external-link.ts"));

  const xray = new XRayIndex(root);
  const first = await xray.scan({ force: true, verify: true });
  assert.ok(first.files.length >= 10);
  assert.equal(first.files.find(f => f.path === "packages/auth/src/token-service.ts")?.indexed, true);
  assert.equal(first.files.find(f => f.path === "packages/auth/config/refresh-token.json")?.reason, "secret");
  assert.equal(first.files.find(f => f.path === "dist/generated.js"), undefined);

  // Assistant investigation: search, evidence selection, graph path, impact, and exact source.
  const search = await xray.search("refresh 401 trace_marker_hardest");
  const context = await xray.context("production refresh token returns 401 after deployment", { mode: "deep", budgetBytes: 18000, budgetTokens: 768, maxRanges: 12 });
  const pathToRotation = await xray.shortestPath("packages/gateway/src/routes.ts", "packages/auth/src/token-service.ts", 8);
  const affected = await xray.affected("packages/auth/src/token-service.ts", 8, 100);
  const source = await xray.sourceRange("packages/auth/src/token-service.ts", 1, 20);
  assert.ok(search.length > 0);
  assert.equal(context.sufficiency, "sufficient");
  assert.equal(pathToRotation.found, true);
  assert.ok(pathToRotation.path.includes("packages/auth/src/refresh.ts"));
  assert.ok(affected.affected.some(item => item.id === "packages/gateway/src/routes.ts"));
  assert.ok(source.text.includes("rotate"));
  await assert.rejects(xray.sourceRange("packages/auth/src/external-link.ts"), /indexed text file/);

  // Same-size content replacement with strict reuse verification, followed by graph churn.
  const routeFile = path.join(root, "packages/gateway/src/routes.ts");
  const oldRoute = await readFile(routeFile, "utf8");
  const replacement = oldRoute.replace("./audit.js", "../../auth/src/refresh.js");
  await writeFile(routeFile, replacement);
  process.env.XRAY_VERIFY_REUSED_HASH = "1";
  const changed = await xray.scan();
  delete process.env.XRAY_VERIFY_REUSED_HASH;
  assert.ok(changed.scan_stats.changed_files >= 1);
  assert.ok((await xray.graphNeighbors("packages/gateway/src/routes.ts", "out")).neighbors.some(n => n.id === "packages/auth/src/refresh.ts"));

  // Stale source must be rejected until reindexing.
  await writeFile(path.join(root, "packages/auth/src/token-service.ts"), "export function rotate(user: string) { return `changed:${user}`; }\n");
  await assert.rejects(xray.sourceRange("packages/auth/src/token-service.ts"), /changed since indexing/);
  await xray.scan({ verify: true });
  assert.ok((await xray.sourceRange("packages/auth/src/token-service.ts")).text.includes("changed"));

  // Guarded patch and rollback with a Unicode replacement.
  const auditPath = path.join(root, "packages/gateway/src/audit.ts");
  const auditBefore = await readFile(auditPath, "utf8");
  const plan = { path: "packages/gateway/src/audit.ts", startLine: 1, endLine: 1, replacement: "export function audit(user: string) { return `审计:${user}`; }", expectedHash: sha(auditBefore), reason: "hardest-scenario" };
  await assert.rejects(applyPatch(root, plan, true), /disabled/);
  process.env.XRAY_ENABLE_MUTATIONS = "1";
  const applied = await applyPatch(root, plan, true);
  assert.ok((await readFile(auditPath, "utf8")).includes("审计"));
  await rollbackPatch(root, applied.backup, true);
  assert.equal(await readFile(auditPath, "utf8"), auditBefore);

  // Command diagnosis must distinguish policy from discovery without executing the command.
  delete process.env.XRAY_ENABLE_EXECUTION;
  const disabled = await diagnoseCommand("node --version", root);
  assert.equal(disabled.status, "executable_available_execution_disabled");
  process.env.XRAY_ENABLE_EXECUTION = "1";
  process.env.XRAY_ALLOWED_COMMANDS = "npm";
  const blocked = await diagnoseCommand("node --version", root);
  assert.equal(blocked.status, "executable_available_not_allowlisted");
  const missing = await diagnoseCommand("hardest-command-that-does-not-exist", root);
  assert.equal(missing.status, "executable_unavailable");

  // Unsupported persisted version must force recovery, not yield an empty loaded index.
  await writeFile(xray.dbPath, JSON.stringify({ version: 999, root, files: [], symbols: [], edges: [] }));
  const recovered = new XRayIndex(root);
  await recovered.ensureLoaded();
  assert.ok((await recovered.overview()).files >= 10);
  assert.equal((await recovered.shortestPath("packages/gateway/src/routes.ts", "packages/auth/src/token-service.ts", 8)).found, true);

  console.log(JSON.stringify({
    result: "passed",
    root,
    files: first.files.length,
    initialEdges: first.edges.length,
    searchHits: search.length,
    contextRanges: context.source_ranges.map(r => r.path),
    pathToRotation: pathToRotation.path,
    affectedFiles: affected.affected.map(item => item.id),
    finalFiles: (await recovered.overview()).files,
  }, null, 2));
} finally {
  if (oldMutation === undefined) delete process.env.XRAY_ENABLE_MUTATIONS; else process.env.XRAY_ENABLE_MUTATIONS = oldMutation;
  if (oldExecution === undefined) delete process.env.XRAY_ENABLE_EXECUTION; else process.env.XRAY_ENABLE_EXECUTION = oldExecution;
  if (oldAllowlist === undefined) delete process.env.XRAY_ALLOWED_COMMANDS; else process.env.XRAY_ALLOWED_COMMANDS = oldAllowlist;
  delete process.env.XRAY_VERIFY_REUSED_HASH;
}
