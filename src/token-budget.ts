export type TokenEstimate = { tokens: number; exact: boolean; tokenizer: string; utf8Bytes: number };

export async function estimateTokens(text: string): Promise<TokenEstimate> {
  const utf8Bytes = Buffer.byteLength(text, "utf8");
  try {
    const tokenizer = await import("gpt-tokenizer");
    const tokens = tokenizer.encode(text).length;
    return { tokens, exact: true, tokenizer: "gpt-tokenizer", utf8Bytes };
  } catch {
    return { tokens: Math.ceil(utf8Bytes / 4), exact: false, tokenizer: "conservative-utf8-4bytes-estimate", utf8Bytes };
  }
}
