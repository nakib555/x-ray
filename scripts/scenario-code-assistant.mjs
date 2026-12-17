import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { XRayIndex } from "../dist/xray.js";

const root = await mkdtemp(path.join(tmpdir(), "xray-real-assistant-"));
const put = async (rel, content) => { const file = path.join(root, rel); await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, content); };

// Production-style TypeScript ESM project: source imports use runtime .js specifiers.
await put("src/auth/token-service.ts", `export function rotateToken(userId: string) {\n  return \`rotated:\${userId}\`;\n}\n`);
await put("src/auth/session.ts", `import { rotateToken } from './token-service.js';\n\nexport function refreshSession(userId: string, refreshToken: string) {\n  if (!refreshToken) throw new Error('missing refresh token');\n  return rotateToken(userId);\n}\n`);
await put("src/api/auth-routes.ts", `import { refreshSession } from '../auth/session.js';\n\nexport function postRefresh(userId: string, token: string) {\n  return refreshSession(userId, token);\n}\n`);
await put("src/api/middleware.ts", `import { refreshSession } from '../auth/session.js';\n\nexport function requireSession(userId: string, token: string) {\n  return refreshSession(userId, token);\n}\n`);
await put("src/config/auth.ts", `export const tokenIssuer = 'primary';\nexport const rotationWindowSeconds = 30;\n`);
await put("test/auth-refresh.test.ts", `import { postRefresh } from '../src/api/auth-routes.js';\n\ntest('refresh rotates tokens', () => {\n  expect(postRefresh('u-1', 'r-1')).toContain('rotated');\n});\n`);
await put("README.md", "Authentication service with refresh-token rotation and session middleware.\n");

const xray = new XRayIndex(root);
const scan = await xray.scan({ force: true, verify: true });
const search = await xray.search("refresh session");
const context = await xray.context("refresh token rotation returns 401 after deployment", { mode: "deep", budgetTokens: 512, budgetBytes: 12000, maxRanges: 8 });
const affected = await xray.affected("src/auth/token-service.ts", 4);
const routePath = await xray.shortestPath("src/api/auth-routes.ts", "src/auth/token-service.ts", 6);
const sessionNeighbors = await xray.graphNeighbors("src/auth/session.ts", "out");
console.log("FILE_RECORDS", JSON.stringify(scan.files.map(file => ({ path: file.path, kind: file.kind, indexed: file.indexed, reason: file.reason }))));
const tokenServiceSource = await xray.sourceRange("src/auth/token-service.ts", 1, 20);

console.log(JSON.stringify({
  root,
  scan: { files: scan.files.length, indexed: scan.files.filter(f => f.indexed).length, edges: scan.edges.length },
  search: search.slice(0, 8),
  context: { sufficiency: context.sufficiency, ranges: context.source_ranges.map(r => r.path), unresolved: context.unresolved_questions },
  affected: affected.affected,
  routePath,
  sessionNeighbors,
  tokenServiceSource: { path: tokenServiceSource.path, lines: [tokenServiceSource.startLine, tokenServiceSource.endLine] },
}, null, 2));

// A real assistant depends on these graph relationships to identify impact.
assert.equal(scan.files.length, 7);
assert.ok(context.source_ranges.some(r => r.path === "src/auth/session.ts"));
assert.ok(tokenServiceSource.text.includes("rotateToken"));
assert.equal(search.some(result => result.name === "expect"), false);
assert.equal(routePath.found, true);
assert.ok(affected.affected.some(item => item.id === "src/auth/session.ts"));
assert.ok(affected.affected.some(item => item.id === "src/api/auth-routes.ts"));
assert.ok(sessionNeighbors.neighbors.some(item => item.id === "src/auth/token-service.ts"));
console.log("SCENARIO_RESULT=passed");
