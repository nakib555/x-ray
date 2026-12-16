import path from "node:path";

export type ParsedSymbol = { name: string; kind: string; startLine: number; endLine: number; signature: string; confidence: number };
export type ParsedRelationship = { type: string; target: string; line: number; confidence: number; resolved: boolean };
export type ParseResult = { parser: string; symbols: ParsedSymbol[]; relationships: ParsedRelationship[]; diagnostics: string[] };
export interface ParserAdapter { id: string; supportedLanguages: string[]; canParse(filePath: string, language: string): boolean; parse(input: { path: string; content: string }): Promise<ParseResult> | ParseResult; }

export class RegexFallbackAdapter implements ParserAdapter {
  id = "regex-fallback-1";
  supportedLanguages = ["*"];
  canParse() { return true; }
  parse(input: { path: string; content: string }): ParseResult {
    const lines = input.content.split(/\r?\n/); const symbols: ParsedSymbol[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim(); const heading = line.match(/^#{1,6}\s+(.+)/); const declaration = line.match(/^(?:export\s+|public\s+|private\s+|async\s+|pub\s+|fn\s+|def\s+|func\s+|class\s+|interface\s+|type\s+|struct\s+|enum\s+)?([A-Za-z_$][\w$.-]*)\s*(?:[:=({]|->)/);
      const match = heading ?? declaration; if (!match || match[1].length < 2) continue;
      symbols.push({ name: match[1], kind: heading ? "heading" : "declaration", startLine: i + 1, endLine: Math.min(lines.length, i + 80), signature: line.slice(0, 240), confidence: heading ? 0.9 : 0.35 });
    }
    const relationships: ParsedRelationship[] = []; const re = /(?:from\s+|import\s+|require\(\s*["'])([.@/A-Za-z0-9_~-]+)/g; let m; while ((m = re.exec(input.content))) relationships.push({ type: "imports", target: m[1], line: input.content.slice(0, m.index).split(/\r?\n/).length, confidence: 0.5, resolved: false });
    return { parser: this.id, symbols, relationships, diagnostics: [] };
  }
}

export async function getParserCapabilities() {
  const capabilities = [{ parser: "regex-fallback-1", languages: ["*"], status: "available", accuracy: "heuristic" }];
  try { await import("web-tree-sitter"); await import("tree-sitter-typescript"); capabilities.push({ parser: "tree-sitter-typescript", languages: ["TypeScript", "JavaScript", "TypeScript React", "JavaScript React"], status: "installed-but-opt-in", accuracy: "syntax-aware" }); } catch { capabilities.push({ parser: "tree-sitter-typescript", languages: ["TypeScript", "JavaScript", "TypeScript React", "JavaScript React"], status: "not-installed", accuracy: "unavailable" }); }
  return capabilities;
}

export function parserFor(filePath: string, language: string): string { const ext = path.extname(filePath).toLowerCase(); return [".ts", ".tsx", ".js", ".jsx"].includes(ext) && process.env.XRAY_ENABLE_TREESITTER === "1" ? "tree-sitter-typescript" : "regex-fallback-1"; }
