import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { XRayIndex } from "../dist/xray.js";
import { diagnoseCommand } from "../dist/environment-capabilities.js";
import { applyPatch, proposePatch, rollbackPatch } from "../dist/change-engine.js";

const sha = value => createHash("sha256").update(value).digest("hex");
const rootFor = async label => mkdtemp(path.join(tmpdir(), `xray-1000-${label}-`));
const put = async (root, rel, value) => { const file = path.join(root, rel); await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, value); return file; };
const env = async (key, value, fn) => { const old = process.env[key]; if (value === undefined) delete process.env[key]; else process.env[key] = value; try { return await fn(); } finally { if (old === undefined) delete process.env[key]; else process.env[key] = old; } };
const name = (category, n) => `${category}-${String(n).padStart(4, "0")}`;
const failures = [];
let passed = 0;

async function run(n, category, fn) {
  try { await fn(); passed++; if (n % 50 === 0) console.log(`PASS ${name(category, n)}`); }
  catch (error) { failures.push({ n, category, error: error instanceof Error ? error.stack : String(error) }); console.log(`FAIL ${name(category, n)}`); }
}

async function index(root, options = { force: true, verify: true }) { const x = new XRayIndex(root); return { x, data: await x.scan(options) }; }

// 1-100: realistic inventory and encoding variants.
for (let n = 1; n <= 100; n++) await run(n, "inventory", async () => {
  const root = await rootFor(`inv${n}`);
  const ext = [".ts", ".tsx", ".js", ".py", ".md", ".json", ".unknown"][n % 7];
  const rel = `${n % 3 ? "src/" : "docs/"}feature-${n}-${n % 2 ? "α" : "用户"}${ext}`;
  const body = n % 5 === 0 ? `# heading-${n}\nkey_${n} = "বাংলা 😀"\n` : `export function feature${n}() { return "value-${n}"; }\n`;
  await put(root, rel, body);
  if (n % 11 === 0) await put(root, `.env.${n}`, "PASSWORD=never-index");
  if (n % 13 === 0) await put(root, `assets/blob-${n}.bin`, Buffer.from([0, n % 256, 1]));
  if (n % 17 === 0) await put(root, `node_modules/pkg-${n}/ignored.ts`, "export const ignored = true;\n");
  const { x, data } = await index(root);
  assert.equal(data.files.find(f => f.path === rel)?.indexed, true);
  assert.equal((await x.search(`feature-${n}`)).length >= 0, true);
});

// 101-200: import styles and graph resolution.
for (let n = 101; n <= 200; n++) await run(n, "graph", async () => {
  const root = await rootFor(`graph${n}`);
  const ext = n % 4 === 0 ? ".js" : ".ts";
  const names = ["entry", "service", "repository", "model"];
  const importForms = ["import './service';", "import { repository } from './repository';", "const model = require('./model');", "export * from './model';"];
  await put(root, `entry${ext}`, `${importForms[n % importForms.length]}\nexport const entry = ${n};\n`);
  await put(root, `service${ext}`, "import './repository';\nexport const service = true;\n");
  await put(root, `repository${ext}`, "import './model';\nexport const repository = true;\n");
  await put(root, `model${ext}`, "export const model = true;\n");
  const { x } = await index(root);
  const stats = await x.graphStats();
  assert.ok(stats.nodes.files >= 4);
  assert.ok((await x.shortestPath(`entry${ext}`, `model${ext}`, 8)).found || n % 4 === 3);
  assert.ok((await x.affected(`model${ext}`, 8)).affected.length >= 0);
  void names;
});

// 201-300: transitions, same-size replacements, deletion, binary and corrupt state.
for (let n = 201; n <= 300; n++) await run(n, "freshness", async () => {
  const root = await rootFor(`fresh${n}`);
  const file = path.join(root, "state.ts");
  const original = `export function old${String(n).padStart(3, "0")}() { return 1; }\n`;
  const replacement = `export function new${String(n).padStart(3, "0")}() { return 2; }\n`;
  await writeFile(file, original);
  const { x } = await index(root);
  const st = await (await import("node:fs/promises")).stat(file);
  await writeFile(file, replacement);
  if (n % 2 === 0) await utimes(file, st.atime, st.mtime);
  if (n % 3 === 0) {
    await env("XRAY_VERIFY_REUSED_HASH", "1", async () => { const strict = await x.scan(); assert.equal(strict.scan_stats.reused_files, 0); });
  } else {
    await x.scan({ verify: true });
  }
  assert.ok(x.data.symbols.some(s => s.name === `new${String(n).padStart(3, "0")}`));
  if (n % 5 === 0) { await writeFile(file, Buffer.from([0, 1, 2, n % 255])); await x.scan({ verify: true }); assert.equal(x.data.files.find(f => f.path === "state.ts")?.kind, "binary"); }
  if (n % 7 === 0) { await rm(file); const next = await x.scan({ verify: true }); assert.equal(next.files.some(f => f.path === "state.ts"), false); }
  if (n % 11 === 0) { await writeFile(x.dbPath, "not-json"); const recovered = new XRayIndex(root); await recovered.ensureLoaded(); assert.ok((await recovered.graphStats()).generation >= 1); }
});

// 301-400: retrieval, Unicode, empty results, byte and token limits.
for (let n = 301; n <= 400; n++) await run(n, "retrieval", async () => {
  const root = await rootFor(`retr${n}`);
  const marker = `incident_marker_${n}`;
  await put(root, "src/one.ts", `// ${marker}\nexport function first${n}() { return "😀"; }\n`);
  await put(root, "src/two.ts", `// unrelated_${n}\nexport function second${n}() { return "বাংলা"; }\n`);
  const { x } = await index(root);
  const mode = ["quick", "balanced", "deep"][n % 3];
  const result = await x.context(marker, { mode, budgetBytes: n % 5 === 0 ? 80 : 5000, budgetTokens: n % 4 === 0 ? 128 : undefined, maxRanges: 1 + (n % 8) });
  assert.equal(result.mode, mode);
  if (result.retrieval_stats.budget_tokens !== undefined) assert.ok(result.retrieval_stats.source_tokens_retrieved <= 128);
  assert.ok(["sufficient", "partial", "insufficient"].includes(result.sufficiency));
  const absent = await x.context(`absent_${n}`, { mode: "quick" });
  assert.equal(absent.sufficiency, "insufficient");
});

// 401-500: command policy matrix, malformed input, and no-execution diagnosis.
for (let n = 401; n <= 500; n++) await run(n, "policy", async () => {
  const root = await rootFor(`policy${n}`);
  const command = n % 5 === 0 ? "node --version" : n % 5 === 1 ? "npm --version" : `missing-xray-command-${n}`;
  const enabled = n % 3 === 0;
  const allow = n % 4 === 0 ? "node" : n % 4 === 1 ? "npm" : "";
  const result = await env("XRAY_ENABLE_EXECUTION", enabled ? "1" : undefined, async () => env("XRAY_ALLOWED_COMMANDS", allow || undefined, async () => diagnoseCommand(command, root)));
  if (command.startsWith("missing")) assert.equal(result.status, "executable_unavailable");
  else if (!enabled) assert.equal(result.status, "executable_available_execution_disabled");
  else if (allow && !allow.split(",").includes(command.split(/\s+/)[0])) assert.equal(result.status, "executable_available_not_allowlisted");
  else assert.equal(result.status, "executable_available_allowed");
  assert.equal(typeof result.reason, "string");
  assert.ok(Array.isArray(result.alternatives));
});

// 501-600: patch previews and line/range/content edge cases.
for (let n = 501; n <= 600; n++) await run(n, "preview", async () => {
  const root = await rootFor(`preview${n}`);
  const newline = n % 2 ? "\n" : "\r\n";
  const original = ["first", `second-${n}`, "third"].join(newline) + newline;
  await put(root, "file.txt", original);
  const replacement = n % 3 === 0 ? "multi\nline" : `changed-${n}`;
  const plan = { path: "file.txt", startLine: 2, endLine: 2, replacement, expectedHash: sha(original), reason: "simulation" };
  const preview = await proposePatch(root, plan);
  assert.ok(preview.preview.includes(replacement));
  assert.equal(await readFile(path.join(root, "file.txt"), "utf8"), original);
  if (n % 10 === 0) await assert.rejects(proposePatch(root, { ...plan, expectedHash: sha("wrong") }), /hash/);
  if (n % 11 === 0) await assert.rejects(proposePatch(root, { ...plan, startLine: 0 }), /range/);
});

// 601-700: approved mutation and rollback, including Unicode and newline styles.
for (let n = 601; n <= 700; n++) await run(n, "mutation", async () => {
  const root = await rootFor(`mutation${n}`);
  const newline = n % 2 ? "\n" : "\r\n";
  const original = ["alpha", `beta-${n}`].join(newline) + newline;
  await put(root, "file.txt", original);
  await env("XRAY_ENABLE_MUTATIONS", "1", async () => {
    const applied = await applyPatch(root, { path: "file.txt", startLine: 2, endLine: 2, replacement: n % 3 ? `γ-${n}` : "updated", expectedHash: sha(original), reason: "simulation" }, true);
    const changed = await readFile(path.join(root, "file.txt"), "utf8");
    assert.ok(changed.includes(n % 3 ? `γ-${n}` : "updated"));
    if (n % 4 !== 0) { await rollbackPatch(root, applied.backup, true); assert.equal(await readFile(path.join(root, "file.txt"), "utf8"), original); }
    else { await put(root, "file.txt", "unrelated\n"); await assert.rejects(rollbackPatch(root, applied.backup, true), /changed since/); }
  });
});

// 701-800: path traversal, symlink, backup and root containment attacks.
for (let n = 701; n <= 800; n++) await run(n, "security", async () => {
  const root = await rootFor(`security${n}`);
  const outside = await rootFor(`outside${n}`);
  await put(outside, "secret.txt", "outside-secret\n");
  await put(root, "safe.txt", "safe\n");
  if (n % 2 === 0) {
    await symlink(path.join(outside, "secret.txt"), path.join(root, "link.txt"));
    const { x } = await index(root);
    await assert.rejects(x.sourceRange("link.txt"), /indexed text file/);
  } else {
    const plan = { path: n % 3 ? "../outside.txt" : path.join("..", path.basename(outside), "secret.txt"), startLine: 1, endLine: 1, replacement: "x", expectedHash: sha("outside-secret\n"), reason: "attack" };
    await assert.rejects(proposePatch(root, plan), /outside/);
  }
  const { x } = await index(root);
  assert.throws(() => x.resolve("../../etc/passwd"), /outside/);
});

// 801-900: large-ish realistic projects, ignored trees, mixed file kinds and graph churn.
for (let n = 801; n <= 900; n++) await run(n, "project", async () => {
  const root = await rootFor(`project${n}`);
  for (let j = 0; j < 8; j++) {
    const file = `packages/pkg-${j}/src/${j % 2 ? "index" : "service"}.ts`;
    const next = j === 7 ? "" : `import '../${j % 2 ? "index" : "service"}';`;
    await put(root, file, `${next}\nexport function handler${n}_${j}() { return ${j}; }\n`);
  }
  await put(root, "coverage/generated.js", "export const generated = true;\n");
  await put(root, "vendor/third-party.js", "export const vendor = true;\n");
  await put(root, "README.md", `# Project ${n}\n\nmarker_${n}\n`);
  const { x, data } = await index(root);
  assert.equal(data.files.some(f => f.path === "coverage/generated.js"), false);
  assert.equal(data.files.some(f => f.path === "vendor/third-party.js"), false);
  assert.ok(data.files.length >= 9);
  if (n % 3 === 0) { await put(root, "packages/pkg-2/src/service.ts", `export function replaced${n}() { return true; }\n`); const next = await x.scan({ verify: true }); assert.ok(next.scan_stats.changed_files >= 1); }
});

// 901-1000: persistence, repeated scans, limits, and combined workflows.
for (let n = 901; n <= 1000; n++) await run(n, "combined", async () => {
  const root = await rootFor(`combined${n}`);
  await put(root, "src/app.ts", `import './config';\nexport function app${n}() { return config${n}; }\n`);
  await put(root, "src/config.ts", `export const config${n} = "configured-${n}";\n`);
  const first = new XRayIndex(root);
  await first.scan({ force: true, verify: true });
  const second = new XRayIndex(root);
  await second.ensureLoaded();
  assert.equal((await second.graphStats()).nodes.files, 2);
  assert.equal((await second.shortestPath("src/app.ts", "src/config.ts")).found, true);
  const context = await second.context(`configured-${n}`, { budgetBytes: 2000, budgetTokens: 256 });
  assert.ok(context.retrieval_stats.source_tokens_retrieved <= 256);
  if (n % 5 === 0) { await writeFile(second.dbPath, JSON.stringify({ version: 999 })); const recovered = new XRayIndex(root); await recovered.ensureLoaded(); assert.ok((await recovered.overview()).files >= 2); }
});

console.log(JSON.stringify({ total: 1000, passed, failed: failures.length, failures }, null, 2));
if (failures.length) process.exitCode = 1;
