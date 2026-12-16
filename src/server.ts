import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { XRayIndex } from "./xray.js";
import { getParserCapabilities } from "./parser-adapters.js";
import { estimateTokens } from "./token-budget.js";
import { runApprovedCommand } from "./command-runner.js";
import { applyPatch, proposePatch, rollbackPatch } from "./change-engine.js";
import { inspectPage } from "./visual-observer.js";
import { diagnoseCommand, inspectEnvironment } from "./environment-capabilities.js";

const root = process.env.XRAY_ROOT || process.cwd();
const index = new XRayIndex(root);
const version = "0.4.0";
const MAX_HTTP_BODY_BYTES = Number(process.env.XRAY_MAX_HTTP_BODY_BYTES ?? 1_000_000);
const HTTP_AUTH_TOKEN = process.env.XRAY_HTTP_AUTH_TOKEN;

function isLoopbackHost(host: string) {
  return host === "127.0.0.1" || host === "::1" || host === "localhost";
}

function isAuthorized(req: http.IncomingMessage) {
  const authorization = req.headers.authorization;
  if (!HTTP_AUTH_TOKEN || typeof authorization !== "string" || !authorization.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(authorization.slice("Bearer ".length), "utf8");
  const expected = Buffer.from(HTTP_AUTH_TOKEN, "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function text(value: unknown) { return { content: [{ type: "text" as const, text: JSON.stringify(value) }] }; }
function makeServer() {
  const server = new McpServer({ name: "project-xray", version });
  server.registerTool("scan_project", { description: "Incrementally scan the approved project root. Set force or verify for a full strict rebuild. Deterministic and local-only.", inputSchema: { force: z.boolean().optional(), verify: z.boolean().optional() } }, async ({ force, verify }) => { const result = await index.scan({ force, verify }); return text({ overview: await index.overview(), scan_stats: result.scan_stats }); });
  server.registerTool("project_overview", { description: "Return a compact, evidence-backed project overview with index freshness and exclusions." }, async () => text(await index.overview()));
  server.registerTool("get_index_status", { description: "Return index generation, root, file counts, and freshness." }, async () => { const o = await index.overview(); return text({ root: o.root, generation: o.generation, freshness: o.freshness, files: o.files, indexedFiles: o.indexedFiles, symbols: o.symbols, relationships: o.relationships }); });
  server.registerTool("search_files", { description: "Search indexed file paths and languages without dumping source.", inputSchema: { query: z.string().min(1), limit: z.number().int().min(1).max(100).optional() } }, async ({ query, limit }) => text({ query, generation: (await index.ensureLoaded()).generation, results: await index.search(query, limit ?? 20) }));
  server.registerTool("search_symbols", { description: "Search indexed symbols with a dedicated ranking pipeline so path/content matches cannot crowd them out.", inputSchema: { query: z.string().min(1), limit: z.number().int().min(1).max(100).optional() } }, async ({ query, limit }) => text({ query, generation: (await index.ensureLoaded()).generation, results: await index.searchSymbols(query, limit ?? 30) }));
  server.registerTool("graph_stats", { description: "Return compact graph node, edge, language, and generation statistics.", inputSchema: {} }, async () => text(await index.graphStats()));
  server.registerTool("get_graph_node", { description: "Find indexed file or symbol nodes by exact or partial identifier.", inputSchema: { query: z.string().min(1).max(300) } }, async ({ query }) => text(await index.graphNode(query)));
  server.registerTool("get_graph_neighbors", { description: "Return bounded incoming, outgoing, or bidirectional file relationships.", inputSchema: { query: z.string().min(1).max(300), direction: z.enum(["in", "out", "both"]).optional(), limit: z.number().int().min(1).max(100).optional() } }, async ({ query, direction, limit }) => text(await index.graphNeighbors(query, direction ?? "both", limit ?? 30)));
  server.registerTool("shortest_graph_path", { description: "Find a short import path between two files or nodes.", inputSchema: { from: z.string().min(1).max(300), to: z.string().min(1).max(300), maxDepth: z.number().int().min(1).max(12).optional() } }, async ({ from, to, maxDepth }) => text(await index.shortestPath(from, to, maxDepth ?? 6)));
  server.registerTool("affected_files", { description: "Find bounded reverse-import dependents of a file or symbol before editing it.", inputSchema: { query: z.string().min(1).max(300), maxDepth: z.number().int().min(1).max(8).optional(), limit: z.number().int().min(1).max(200).optional() } }, async ({ query, maxDepth, limit }) => text(await index.affected(query, maxDepth ?? 2, limit ?? 50)));
  server.registerTool("get_source_range", { description: "Read the smallest requested source range from an indexed project file. Paths cannot escape the approved root.", inputSchema: { path: z.string().min(1), startLine: z.number().int().min(1).optional(), endLine: z.number().int().min(1).optional() } }, async ({ path, startLine, endLine }) => text(await index.sourceRange(path, startLine ?? 1, endLine ?? ((startLine ?? 1) + 80))));
  server.registerTool("retrieve_task_context", { description: "Select minimal task-relevant evidence with byte/token budgets and quick/balanced/deep modes.", inputSchema: { task: z.string().min(1), budgetBytes: z.number().int().min(500).max(50000).optional(), budgetTokens: z.number().int().min(128).max(20000).optional(), mode: z.enum(["quick", "balanced", "deep"]).optional(), maxRanges: z.number().int().min(1).max(32).optional() } }, async ({ task, budgetBytes, budgetTokens, mode, maxRanges }) => text(await index.context(task, { budgetBytes, budgetTokens, mode, maxRanges })));
  server.registerTool("get_capabilities", { description: "Report optional parser, tokenizer, browser, execution, and mutation capabilities without enabling them." }, async () => text({ parserAdapters: await getParserCapabilities(), tokenizer: { available: true, provider: "gpt-tokenizer-or-conservative-estimate" }, browser: { enabled: process.env.XRAY_ENABLE_BROWSER === "1", optionalDependency: "playwright" }, execution: { enabled: process.env.XRAY_ENABLE_EXECUTION === "1", allowlist: process.env.XRAY_ALLOWED_COMMANDS?.split(",") ?? [] }, mutations: { enabled: process.env.XRAY_ENABLE_MUTATIONS === "1" } }));
  server.registerTool("inspect_environment", { description: "Inspect the discovered shell, runtimes, executables, package manifests, permissions, and known execution limits. Read-only; does not run user commands.", inputSchema: {} }, async () => text(await inspectEnvironment(root)));
  server.registerTool("diagnose_command", { description: "Determine whether a command is discovered, unavailable, or prohibited by the current X-RAY policy, and recommend a discovered alternative. Does not execute the command.", inputSchema: { command: z.string().min(1).max(2000) } }, async ({ command }) => text(await diagnoseCommand(command, root)));
  server.registerTool("estimate_tokens", { description: "Estimate model-token usage separately from UTF-8 byte size. The response labels exact versus conservative estimates.", inputSchema: { text: z.string().max(200000) } }, async ({ text: value }) => text(await estimateTokens(value)));
  server.registerTool("inspect_page", { description: "Optionally inspect a web page using Playwright. Disabled unless XRAY_ENABLE_BROWSER=1.", inputSchema: { url: z.string().url(), screenshot: z.boolean().optional() } }, async ({ url, screenshot }) => text(await inspectPage(url, screenshot ?? false)));
  server.registerTool("run_approved_command", { description: "Run a non-shell command from the configured allowlist. Disabled unless XRAY_ENABLE_EXECUTION=1.", inputSchema: { command: z.string().min(1).max(2000), cwd: z.string().optional(), timeoutMs: z.number().int().min(100).max(120000).optional(), maxOutputBytes: z.number().int().min(1000).max(500000).optional() } }, async ({ command, cwd, timeoutMs, maxOutputBytes }) => text(await runApprovedCommand(root, command, cwd, timeoutMs, maxOutputBytes)));
  const patchSchema = { path: z.string().min(1), startLine: z.number().int().min(1), endLine: z.number().int().min(1), replacement: z.string().max(200000), expectedHash: z.string().regex(/^[a-f0-9]{64}$/), reason: z.string().min(1).max(1000) };
  server.registerTool("propose_patch", { description: "Create a hash-checked patch preview. This never writes project files.", inputSchema: patchSchema }, async (plan) => text(await proposePatch(root, plan)));
  server.registerTool("apply_patch", { description: "Apply an explicitly approved hash-checked patch with a backup. Disabled unless XRAY_ENABLE_MUTATIONS=1.", inputSchema: { ...patchSchema, approved: z.literal(true) } }, async ({ approved, ...plan }) => text(await applyPatch(root, plan, approved)));
  server.registerTool("rollback_patch", { description: "Restore a patch backup after explicit approval. Disabled unless XRAY_ENABLE_MUTATIONS=1.", inputSchema: { backup: z.string().min(1), approved: z.literal(true) } }, async ({ backup, approved }) => text(await rollbackPatch(root, backup, approved)));
  return server;
}

async function startStdio() { await makeServer().connect(new StdioServerTransport()); }
async function readBody(req: http.IncomingMessage) { const declared = Number(req.headers["content-length"] ?? 0); if (declared > MAX_HTTP_BODY_BYTES) { const error = new Error("Request body too large"); (error as Error & { statusCode?: number }).statusCode = 413; throw error; } const chunks: Buffer[] = []; let size = 0; for await (const chunk of req) { const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk); size += buffer.length; if (size > MAX_HTTP_BODY_BYTES) { const error = new Error("Request body too large"); (error as Error & { statusCode?: number }).statusCode = 413; throw error; } chunks.push(buffer); } const body = Buffer.concat(chunks).toString("utf8"); try { return body ? JSON.parse(body) : undefined; } catch { const error = new Error("Invalid JSON request body"); (error as Error & { statusCode?: number }).statusCode = 400; throw error; } }
async function startHttp() {
  const port = Number(process.env.PORT ?? 3000); const host = process.env.HOST ?? "127.0.0.1";
  if (!HTTP_AUTH_TOKEN || HTTP_AUTH_TOKEN.length < 32) throw new Error("HTTP transport requires XRAY_HTTP_AUTH_TOKEN with at least 32 characters");
  if (!isLoopbackHost(host) && process.env.XRAY_HTTP_ALLOW_REMOTE !== "1") throw new Error("Refusing non-loopback HTTP bind; set XRAY_HTTP_ALLOW_REMOTE=1 only when network restrictions are in place");
  const httpServer = http.createServer(async (req, res) => {
    req.setTimeout(15000);
    if (!isAuthorized(req)) { res.writeHead(401, { "content-type": "application/json", "www-authenticate": "Bearer" }); res.end(JSON.stringify({ error: "Unauthorized" })); return; }
    if (req.url === "/health" && req.method === "GET") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ ok: true, name: "project-xray", version })); return; }
    if (req.url !== "/mcp") { res.writeHead(404); res.end("Not found"); return; }
    if (!["POST", "GET", "DELETE"].includes(req.method ?? "")) { res.writeHead(405); res.end("Method not allowed"); return; }
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    try { const body = req.method === "POST" ? await readBody(req) : undefined; await makeServer().connect(transport); await transport.handleRequest(req, res, body); } catch (error) { if (!res.headersSent) { const status = (error as Error & { statusCode?: number }).statusCode ?? 500; res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) })); } }
  });
  httpServer.listen(port, host, () => console.error(`PROJECT X-RAY MCP HTTP listening on http://${host}:${port}/mcp`));
}

if (process.argv.includes("--http")) startHttp().catch(error => { console.error(error); process.exit(1); }); else startStdio().catch(error => { console.error(error); process.exit(1); });
