import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

export type PatchPlan = { path: string; startLine: number; endLine: number; replacement: string; expectedHash: string; reason: string };
type BackupManifest = { version: 1; originalPath: string; beforeHash: string; afterHash: string; backupHash: string };
function sha(bytes: Buffer) { return createHash("sha256").update(bytes).digest("hex"); }
function inside(root: string, candidate: string) { const r = path.relative(root, candidate); return r === "" || (!r.startsWith(".." + path.sep) && r !== ".." && !path.isAbsolute(r)); }
async function realInside(root: string, candidate: string) { const [rootReal, candidateReal] = await Promise.all([fs.realpath(root), fs.realpath(candidate)]); if (!inside(rootReal, candidateReal)) throw new Error("Resolved path is outside the approved project root"); return { rootReal, candidateReal }; }
async function atomicReplace(destination: string, content: Buffer) { const temp = `${destination}.${process.pid}.${Date.now()}.tmp`; try { await fs.writeFile(temp, content, { mode: 0o600 }); await fs.rename(temp, destination); } catch (error) { await fs.rm(temp, { force: true }).catch(() => undefined); throw error; } }

export async function proposePatch(root: string, plan: PatchPlan) {
  const rootReal = await fs.realpath(root);
  const abs = path.resolve(rootReal, plan.path);
  if (!inside(rootReal, abs)) throw new Error("Patch path is outside the approved project root");
  await realInside(rootReal, abs);
  const bytes = await fs.readFile(abs);
  const currentHash = sha(bytes);
  if (currentHash !== plan.expectedHash) throw new Error("Patch baseline hash does not match current file");
  const source = bytes.toString("utf8");
  const newline = source.includes("\r\n") ? "\r\n" : "\n";
  const lines = source.split(/\r?\n/);
  if (plan.startLine < 1 || plan.endLine < plan.startLine || plan.endLine > lines.length) throw new Error("Patch line range is invalid");
  const next = [...lines.slice(0, plan.startLine - 1), plan.replacement, ...lines.slice(plan.endLine)];
  const preview = next.join(newline);
  return { ...plan, currentHash, preview, changedBytes: Buffer.byteLength(preview, "utf8") - bytes.length };
}

export async function applyPatch(root: string, plan: PatchPlan, approved: boolean) {
  if (process.env.XRAY_ENABLE_MUTATIONS !== "1") throw new Error("Mutations are disabled. Set XRAY_ENABLE_MUTATIONS=1 only after review.");
  if (!approved) throw new Error("Patch application requires explicit approval");
  const preview = await proposePatch(root, plan);
  const rootReal = await fs.realpath(root);
  const abs = path.resolve(rootReal, plan.path);
  const before = await fs.readFile(abs);
  if (sha(before) !== preview.currentHash) throw new Error("Patch target changed during approval; refresh the patch preview");
  const nextBytes = Buffer.from(preview.preview, "utf8");
  const afterHash = sha(nextBytes);
  const backupDir = path.join(rootReal, ".xray", "backups");
  await fs.mkdir(backupDir, { recursive: true, mode: 0o700 });
  const id = `${Date.now()}-${process.pid}-${preview.currentHash.slice(0, 16)}`;
  const backupAbs = path.join(backupDir, `${id}.bak`);
  const manifestAbs = path.join(backupDir, `${id}.json`);
  await fs.writeFile(backupAbs, before, { mode: 0o600 });
  const manifest: BackupManifest = { version: 1, originalPath: path.relative(rootReal, abs).split(path.sep).join("/"), beforeHash: preview.currentHash, afterHash, backupHash: sha(before) };
  await fs.writeFile(manifestAbs, JSON.stringify(manifest, null, 2), { mode: 0o600 });
  try {
    const currentBeforeWrite = await fs.readFile(abs);
    if (sha(currentBeforeWrite) !== preview.currentHash) throw new Error("Patch target changed during approval; refresh the patch preview");
    await atomicReplace(abs, nextBytes);
    const written = await fs.readFile(abs);
    if (sha(written) !== afterHash) throw new Error("Patched file failed integrity verification");
  } catch (error) {
    await atomicReplace(abs, before).catch(() => undefined);
    throw error;
  }
  return { path: plan.path, backup: path.relative(rootReal, backupAbs).split(path.sep).join("/"), beforeHash: preview.currentHash, afterHash, rollbackAvailable: true };
}

export async function rollbackPatch(root: string, backup: string, approved: boolean) {
  if (process.env.XRAY_ENABLE_MUTATIONS !== "1") throw new Error("Mutations are disabled");
  if (!approved) throw new Error("Rollback requires explicit approval");
  const rootReal = await fs.realpath(root);
  const backupDir = path.join(rootReal, ".xray", "backups");
  const absBackup = path.resolve(rootReal, backup);
  if (!inside(backupDir, absBackup) || path.extname(absBackup) !== ".bak") throw new Error("Backup path is invalid");
  const backupReal = await fs.realpath(absBackup);
  if (!inside(backupDir, backupReal)) throw new Error("Resolved backup is outside the backup directory");
  const manifest = JSON.parse(await fs.readFile(backupReal.replace(/\.bak$/, ".json"), "utf8")) as BackupManifest;
  const backupBytes = await fs.readFile(backupReal);
  if (manifest.version !== 1 || manifest.backupHash !== sha(backupBytes)) throw new Error("Backup integrity verification failed");
  const destination = path.resolve(rootReal, manifest.originalPath);
  if (!inside(rootReal, destination) || destination.startsWith(path.join(rootReal, ".xray") + path.sep)) throw new Error("Rollback destination is invalid");
  const current = await fs.readFile(destination);
  if (sha(current) !== manifest.afterHash) throw new Error("Rollback target changed since patch application; refusing to overwrite");
  await atomicReplace(destination, backupBytes);
  const restored = await fs.readFile(destination);
  if (sha(restored) !== manifest.beforeHash) throw new Error("Rollback failed integrity verification");
  return { restored: manifest.originalPath, backup };
}
