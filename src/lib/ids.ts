import { randomBytes, randomUUID } from "node:crypto";

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomToken(bytes = 24): string {
  return randomBytes(bytes).toString("hex");
}

export function newMediaId(): string {
  return randomUUID();
}

export function generateReference(prefix: string): string {
  const clean = prefix.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 4) || "BK";
  const bytes = randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += REFERENCE_ALPHABET[bytes[i] % REFERENCE_ALPHABET.length];
  }
  return `${clean}-${code}`;
}
