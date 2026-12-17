import { access, readFile } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { release, tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const DEFAULT_ALLOWED = ["npm", "pnpm", "yarn", "node", "python", "python3", "pytest", "go", "cargo", "dotnet", "mvn", "gradle", "git"];
const PROBES = ["node", "npm", "pnpm", "yarn", "python", "python3", "pytest", "go", "cargo", "dotnet", "mvn", "gradle", "git", "bash", "sh"];
const ALTERNATIVES: Record<string, string[]> = { python: ["python3"], python3: ["python"], npm: ["pnpm", "yarn"], pnpm: ["npm", "yarn"], yarn: ["npm", "pnpm"], pytest: ["python -m pytest"] };

type Probe = { executable: string; available: boolean; path?: string; version?: string; error?: string };
export type EnvironmentCapabilityProfile = {
  operatingSystem: { platform: NodeJS.Platform; release: string; arch: string };
  shell: { type: string; path?: string };
  workingDirectory: string;
  temporaryDirectory: string;
  runtime: { node: string; npm?: string };
  executables: Probe[];
  installedPackages: { manifest?: string; dependencies: string[]; devDependencies: string[] };
  permissions: { root: string; readable: boolean; writable: boolean; executable: boolean };
  restrictions: { executionEnabled: boolean; allowedCommands: string[]; defaultTimeoutMs: number; maxOutputBytes: number; httpMaxBodyBytes: number; notes: string[] };
};

async function probeExecutable(executable: string, includeVersion = true): Promise<Probe> {
  const locator = process.platform === "win32" ? "where.exe" : "which";
  try {
    const located = await execFileAsync(locator, [executable], { timeout: 1500, maxBuffer: 16_000 });
    const executablePath = located.stdout.trim().split(/\r?\n/)[0];
    if (!includeVersion) return { executable, available: true, path: executablePath };
    try {
      const version = await execFileAsync(executable, ["--version"], { timeout: 1500, maxBuffer: 16_000 });
      return { executable, available: true, path: executablePath, version: `${version.stdout}${version.stderr}`.trim().split(/\r?\n/)[0] };
    } catch (error) {
      return { executable, available: true, path: executablePath, error: error instanceof Error ? error.message : String(error) };
    }
  } catch (error) {
    return { executable, available: false, error: error instanceof Error ? error.message : String(error) };
  }
}

async function readManifest(root: string) {
  for (const filename of ["package.json", "pyproject.toml", "requirements.txt", "go.mod", "Cargo.toml"]) {
    try {
      const content = await readFile(path.join(root, filename), "utf8");
      if (filename === "package.json") {
        const parsed = JSON.parse(content) as { dependencies?: Record<string, unknown>; devDependencies?: Record<string, unknown> };
        return { manifest: filename, dependencies: Object.keys(parsed.dependencies ?? {}).sort(), devDependencies: Object.keys(parsed.devDependencies ?? {}).sort() };
      }
      const names = [...content.matchAll(/^(?:[A-Za-z][\w.-]*)(?:\s|=|==|\^|~)/gm)].map(match => match[0].trim().split(/[\s=^~]/)[0]).filter(Boolean);
      return { manifest: filename, dependencies: [...new Set(names)].sort(), devDependencies: [] };
    } catch { /* Try the next supported manifest. */ }
  }
  return { dependencies: [], devDependencies: [] };
}

function shellInfo() {
  const shellPath = process.env.SHELL ?? process.env.ComSpec;
  return { type: shellPath ? path.basename(shellPath) : (process.platform === "win32" ? "cmd.exe" : "unknown"), ...(shellPath ? { path: shellPath } : {}) };
}

export async function inspectEnvironment(root = process.cwd(), options: { includeVersions?: boolean } = {}): Promise<EnvironmentCapabilityProfile> {
  const probes = await Promise.all(PROBES.map(executable => probeExecutable(executable, options.includeVersions !== false)));
  const permissions = await Promise.all([fsConstants.R_OK, fsConstants.W_OK, fsConstants.X_OK].map(async flag => { try { await access(root, flag); return true; } catch { return false; } }));
  const manifest = await readManifest(root);
  const allowedCommands = (process.env.XRAY_ALLOWED_COMMANDS ?? DEFAULT_ALLOWED.join(",")).split(",").map(value => value.trim()).filter(Boolean);
  const notes = [
    process.env.XRAY_ENABLE_EXECUTION === "1" ? "Approved command execution is enabled; requests remain allowlisted and root-contained." : "Approved command execution is disabled; X-RAY does not execute arbitrary shell commands.",
    "Capability probes are read-only and use bounded version checks.",
  ];
  return {
    operatingSystem: { platform: process.platform, release: release(), arch: process.arch }, shell: shellInfo(), workingDirectory: root, temporaryDirectory: tmpdir(),
    runtime: { node: process.version, ...(probes.find(probe => probe.executable === "npm" && probe.version)?.version ? { npm: probes.find(probe => probe.executable === "npm")?.version } : {}) },
    executables: probes, installedPackages: manifest, permissions: { root, readable: permissions[0], writable: permissions[1], executable: permissions[2] },
    restrictions: { executionEnabled: process.env.XRAY_ENABLE_EXECUTION === "1", allowedCommands, defaultTimeoutMs: 30_000, maxOutputBytes: 100_000, httpMaxBodyBytes: Number(process.env.XRAY_MAX_HTTP_BODY_BYTES ?? 1_000_000), notes },
  };
}

export async function diagnoseCommand(command: string, root = process.cwd()) {
  const executable = path.basename(command.trim().split(/\s+/)[0] ?? "");
  const profile = await inspectEnvironment(root, { includeVersions: false });
  const probe = profile.executables.find(item => item.executable === executable);
  const executableAvailable = probe?.available === true;
  const executionEnabled = profile.restrictions.executionEnabled;
  const allowedByPolicy = profile.restrictions.allowedCommands.includes(executable);
  const alternatives = (ALTERNATIVES[executable] ?? []).filter(alternative => {
    const candidate = alternative.split(/\s+/)[0];
    return profile.executables.some(item => item.executable === candidate && item.available);
  });
  let status: "executable_available_execution_disabled" | "executable_available_allowed" | "executable_available_not_allowlisted" | "executable_unavailable" = "executable_unavailable";
  if (!executableAvailable) status = "executable_unavailable";
  else if (!executionEnabled) status = "executable_available_execution_disabled";
  else if (!allowedByPolicy) status = "executable_available_not_allowlisted";
  else status = "executable_available_allowed";
  const reason = status === "executable_available_allowed" ? "Executable is present, execution is enabled, and the command is allowed by policy." : status === "executable_available_execution_disabled" ? "Executable is present, but X-RAY command execution is disabled." : status === "executable_available_not_allowlisted" ? "Executable is present, but the command is not in XRAY_ALLOWED_COMMANDS." : "Executable was not discovered through the supported capability probe.";
  return { command, executable, executableAvailable, executionEnabled, allowedByPolicy, status, reason, alternatives, profile: { workingDirectory: profile.workingDirectory, shell: profile.shell, executionEnabled, allowedCommands: profile.restrictions.allowedCommands, timeoutMs: profile.restrictions.defaultTimeoutMs, maxOutputBytes: profile.restrictions.maxOutputBytes } };
}
