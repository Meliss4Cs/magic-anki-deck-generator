import { createHash } from "node:crypto";

export function stablePositiveInt(input: string, digits = 10): bigint {
  const hash = createHash("sha256").update(input).digest("hex");
  const numeric = BigInt(`0x${hash.slice(0, 13)}`);
  const max = BigInt(10) ** BigInt(digits);
  return (numeric % max) || BigInt(1);
}

export function sha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}
