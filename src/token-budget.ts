import { encode } from "gpt-tokenizer";

export type TokenEstimate = { tokens: number; exact: boolean; tokenizer: string; utf8Bytes: number };

export async function estimateTokens(text: string): Promise<TokenEstimate> {
  const utf8Bytes = Buffer.byteLength(text, "utf8");
  const tokens = encode(text).length;
  return { tokens, exact: true, tokenizer: "gpt-tokenizer", utf8Bytes };
}
