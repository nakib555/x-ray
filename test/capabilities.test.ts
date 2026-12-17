import { describe, expect, it } from "vitest";
import { estimateTokens } from "../src/token-budget.js";
import { runApprovedCommand } from "../src/command-runner.js";
import { applyPatch, proposePatch, rollbackPatch } from "../src/change-engine.js";
import { RegexFallbackAdapter, getParserCapabilities } from "../src/parser-adapters.js";
import { inspectPage } from "../src/visual-observer.js";
import { diagnoseCommand, inspectEnvironment } from "../src/environment-capabilities.js";
import { mkdtemp, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";

function sha(value: string) { return createHash("sha256").update(value).digest("hex"); }

describe("v0.4 guarded capabilities", () => {
  it("reports token counts separately from UTF-8 bytes", async () => {
    const result = await estimateTokens("বাংলা 😀 code");
    expect(result.utf8Bytes).toBeGreaterThan(result.tokens);
    expect(result).toMatchObject({ exact: true, tokenizer: "gpt-tokenizer" });
  });

  it("keeps command execution disabled by default", async () => {
    const old = process.env.XRAY_ENABLE_EXECUTION;
    delete process.env.XRAY_ENABLE_EXECUTION;
    try { await expect(runApprovedCommand(process.cwd(), "node --version")).rejects.toThrow("disabled"); }
    finally { if (old === undefined) delete process.env.XRAY_ENABLE_EXECUTION; else process.env.XRAY_ENABLE_EXECUTION = old; }
  });

  it("rejects commands outside the configured allowlist", async () => {
    const oldEnabled = process.env.XRAY_ENABLE_EXECUTION;
    const oldAllowlist = process.env.XRAY_ALLOWED_COMMANDS;
    process.env.XRAY_ENABLE_EXECUTION = "1";
    process.env.XRAY_ALLOWED_COMMANDS = "node";
    try { await expect(runApprovedCommand(process.cwd(), "npm --version")).rejects.toThrow("allowlist"); }
    finally {
      if (oldEnabled === undefined) delete process.env.XRAY_ENABLE_EXECUTION; else process.env.XRAY_ENABLE_EXECUTION = oldEnabled;
      if (oldAllowlist === undefined) delete process.env.XRAY_ALLOWED_COMMANDS; else process.env.XRAY_ALLOWED_COMMANDS = oldAllowlist;
    }
  });

  it("creates a hash-checked patch preview without writing", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-patch-"));
    const original = "one\ntwo\n";
    await writeFile(path.join(root, "file.txt"), original);
    const preview = await proposePatch(root, { path: "file.txt", startLine: 2, endLine: 2, replacement: "changed", expectedHash: sha(original), reason: "test" });
    expect(preview.preview).toContain("changed");
    expect(await (await import("node:fs/promises")).readFile(path.join(root, "file.txt"), "utf8")).toBe(original);
  });

  it("blocks patch mutation unless explicitly enabled", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-mutation-"));
    const original = "one\n";
    await writeFile(path.join(root, "file.txt"), original);
    const plan = { path: "file.txt", startLine: 1, endLine: 1, replacement: "two", expectedHash: sha(original), reason: "test" };
    const old = process.env.XRAY_ENABLE_MUTATIONS;
    delete process.env.XRAY_ENABLE_MUTATIONS;
    try { await expect(applyPatch(root, plan, true)).rejects.toThrow("disabled"); }
    finally { if (old === undefined) delete process.env.XRAY_ENABLE_MUTATIONS; else process.env.XRAY_ENABLE_MUTATIONS = old; }
  });

  it("applies and rolls back a patch with integrity checks", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-rollback-"));
    const file = path.join(root, "file.txt");
    const original = "one\ntwo\n";
    await writeFile(file, original);
    const old = process.env.XRAY_ENABLE_MUTATIONS;
    process.env.XRAY_ENABLE_MUTATIONS = "1";
    try {
      const plan = { path: "file.txt", startLine: 2, endLine: 2, replacement: "changed", expectedHash: sha(original), reason: "test" };
      const applied = await applyPatch(root, plan, true);
      expect(await (await import("node:fs/promises")).readFile(file, "utf8")).toBe("one\nchanged\n");
      await expect(rollbackPatch(root, applied.backup, true)).resolves.toMatchObject({ restored: "file.txt" });
      expect(await (await import("node:fs/promises")).readFile(file, "utf8")).toBe(original);
    } finally { if (old === undefined) delete process.env.XRAY_ENABLE_MUTATIONS; else process.env.XRAY_ENABLE_MUTATIONS = old; }
  });

  it("refuses rollback after an unrelated target change", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-rollback-conflict-"));
    const file = path.join(root, "file.txt");
    const original = "one\n";
    await writeFile(file, original);
    const old = process.env.XRAY_ENABLE_MUTATIONS;
    process.env.XRAY_ENABLE_MUTATIONS = "1";
    try {
      const applied = await applyPatch(root, { path: "file.txt", startLine: 1, endLine: 1, replacement: "two", expectedHash: sha(original), reason: "test" }, true);
      await writeFile(file, "unrelated change\n");
      await expect(rollbackPatch(root, applied.backup, true)).rejects.toThrow("changed since patch application");
    } finally { if (old === undefined) delete process.env.XRAY_ENABLE_MUTATIONS; else process.env.XRAY_ENABLE_MUTATIONS = old; }
  });

  it("preserves CRLF line endings when applying a patch", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "xray-crlf-patch-"));
    const file = path.join(root, "file.txt");
    const original = "one\r\ntwo\r\n";
    await writeFile(file, original);
    const old = process.env.XRAY_ENABLE_MUTATIONS;
    process.env.XRAY_ENABLE_MUTATIONS = "1";
    try {
      await applyPatch(root, { path: "file.txt", startLine: 2, endLine: 2, replacement: "changed", expectedHash: sha(original), reason: "test" }, true);
      expect(await (await import("node:fs/promises")).readFile(file, "utf8")).toBe("one\r\nchanged\r\n");
    } finally { if (old === undefined) delete process.env.XRAY_ENABLE_MUTATIONS; else process.env.XRAY_ENABLE_MUTATIONS = old; }
  });

  it("provides a parser fallback and capability report", async () => {
    const parsed = new RegexFallbackAdapter().parse({ path: "example.py", content: "def hello(name):\n  return name" });
    expect(parsed.symbols.some((symbol) => symbol.name === "hello")).toBe(true);
    const capabilities = await getParserCapabilities();
    expect(capabilities.some((capability) => capability.parser === "regex-fallback-1" && capability.status === "available")).toBe(true);
    expect(capabilities.some((capability) => capability.parser === "tree-sitter-typescript")).toBe(true);
  });

  it("keeps browser inspection disabled by default", async () => {
    const old = process.env.XRAY_ENABLE_BROWSER;
    delete process.env.XRAY_ENABLE_BROWSER;
    try { await expect(inspectPage("https://example.com", false)).rejects.toThrow("disabled"); }
    finally { if (old === undefined) delete process.env.XRAY_ENABLE_BROWSER; else process.env.XRAY_ENABLE_BROWSER = old; }
  });

  it("profiles the environment without enabling command execution", async () => {
    const profile = await inspectEnvironment(process.cwd());
    expect(profile.operatingSystem.platform).toBe(process.platform);
    expect(profile.runtime.node).toBe(process.version);
    expect(profile.restrictions.executionEnabled).toBe(false);
    expect(profile.executables.some((probe) => probe.executable === "node" && probe.available)).toBe(true);
  });

  it("diagnoses an allowlist restriction without running the command", async () => {
    const oldEnabled = process.env.XRAY_ENABLE_EXECUTION;
    const oldAllowlist = process.env.XRAY_ALLOWED_COMMANDS;
    process.env.XRAY_ENABLE_EXECUTION = "1";
    process.env.XRAY_ALLOWED_COMMANDS = "node";
    try {
      const result = await diagnoseCommand("npm --version", process.cwd());
      expect(result.status).toBe("executable_available_not_allowlisted");
      expect(result.executableAvailable).toBe(true);
      expect(result.executionEnabled).toBe(true);
      expect(result.allowedByPolicy).toBe(false);
      expect(result.reason).toContain("not in XRAY_ALLOWED_COMMANDS");
    } finally {
      if (oldEnabled === undefined) delete process.env.XRAY_ENABLE_EXECUTION; else process.env.XRAY_ENABLE_EXECUTION = oldEnabled;
      if (oldAllowlist === undefined) delete process.env.XRAY_ALLOWED_COMMANDS; else process.env.XRAY_ALLOWED_COMMANDS = oldAllowlist;
    }
  });

  it("distinguishes unavailable and execution-disabled commands", async () => {
    const oldEnabled = process.env.XRAY_ENABLE_EXECUTION;
    const oldAllowlist = process.env.XRAY_ALLOWED_COMMANDS;
    delete process.env.XRAY_ENABLE_EXECUTION;
    delete process.env.XRAY_ALLOWED_COMMANDS;
    try {
      const disabled = await diagnoseCommand("node --version", process.cwd());
      expect(disabled).toMatchObject({ executableAvailable: true, executionEnabled: false, status: "executable_available_execution_disabled" });
      const unavailable = await diagnoseCommand("xray-command-that-does-not-exist", process.cwd());
      expect(unavailable).toMatchObject({ executableAvailable: false, status: "executable_unavailable" });
    } finally {
      if (oldEnabled === undefined) delete process.env.XRAY_ENABLE_EXECUTION; else process.env.XRAY_ENABLE_EXECUTION = oldEnabled;
      if (oldAllowlist === undefined) delete process.env.XRAY_ALLOWED_COMMANDS; else process.env.XRAY_ALLOWED_COMMANDS = oldAllowlist;
    }
  });

  it("reports an available allowlisted executable without executing it", async () => {
    const oldEnabled = process.env.XRAY_ENABLE_EXECUTION;
    const oldAllowlist = process.env.XRAY_ALLOWED_COMMANDS;
    process.env.XRAY_ENABLE_EXECUTION = "1";
    process.env.XRAY_ALLOWED_COMMANDS = "node";
    try {
      await expect(diagnoseCommand("node --version", process.cwd())).resolves.toMatchObject({ executableAvailable: true, executionEnabled: true, allowedByPolicy: true, status: "executable_available_allowed" });
    } finally {
      if (oldEnabled === undefined) delete process.env.XRAY_ENABLE_EXECUTION; else process.env.XRAY_ENABLE_EXECUTION = oldEnabled;
      if (oldAllowlist === undefined) delete process.env.XRAY_ALLOWED_COMMANDS; else process.env.XRAY_ALLOWED_COMMANDS = oldAllowlist;
    }
  });
});
