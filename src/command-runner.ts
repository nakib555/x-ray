import { spawn } from "node:child_process";
import path from "node:path";

export type CommandResult = { command: string; cwd: string; code: number | null; signal: string | null; stdout: string; stderr: string; timedOut: boolean };
const DEFAULT_ALLOWED = new Set(["npm", "pnpm", "yarn", "node", "python", "python3", "pytest", "go", "cargo", "dotnet", "mvn", "gradle", "git"]);
function inside(root: string, candidate: string) { const r = path.relative(root, candidate); return r === "" || (!r.startsWith(".." + path.sep) && r !== ".." && !path.isAbsolute(r)); }
function keepUtf8Tail(value: string, maxBytes: number) { const bytes = Buffer.from(value, "utf8"); return bytes.length <= maxBytes ? value : bytes.subarray(bytes.length - maxBytes).toString("utf8"); }
export async function runApprovedCommand(root: string, command: string, cwd = ".", timeoutMs = 30_000, maxOutputBytes = 100_000): Promise<CommandResult> {
  if (process.env.XRAY_ENABLE_EXECUTION !== "1") throw new Error("Command execution is disabled. Set XRAY_ENABLE_EXECUTION=1 only for a trusted local project.");
  const parts = command.trim().split(/\s+/); const executable = path.basename(parts.shift() ?? ""); const allow = new Set((process.env.XRAY_ALLOWED_COMMANDS ?? [...DEFAULT_ALLOWED].join(",")).split(",").map(x => x.trim()).filter(Boolean));
  if (!executable || !allow.has(executable)) throw new Error(`Command is not in the approved allowlist: ${executable || "empty"}`);
  const resolvedCwd = path.resolve(root, cwd); if (!inside(root, resolvedCwd)) throw new Error("Command cwd is outside the approved project root");
  return new Promise((resolve, reject) => { const child = spawn(executable, parts, { cwd: resolvedCwd, shell: false, windowsHide: true, env: { ...process.env, XRAY_ENABLE_EXECUTION: undefined } }); let stdout = "", stderr = "", timedOut = false; const append = (target: "stdout" | "stderr", chunk: Buffer) => { const value = chunk.toString("utf8"); if (target === "stdout") stdout = keepUtf8Tail(stdout + value, maxOutputBytes); else stderr = keepUtf8Tail(stderr + value, maxOutputBytes); }; child.stdout.on("data", c => append("stdout", c)); child.stderr.on("data", c => append("stderr", c)); const timer = setTimeout(() => { timedOut = true; child.kill("SIGTERM"); }, timeoutMs); child.on("error", reject); child.on("close", (code, signal) => { clearTimeout(timer); resolve({ command, cwd: resolvedCwd, code, signal, stdout, stderr, timedOut }); }); });
}
