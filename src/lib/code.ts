export type CodePrefix = "N" | "P";

export function normalizeCode(raw: string, defaultPrefix: CodePrefix = "N"): string {
  const value = raw.trim().toUpperCase();
  return /^\d+$/.test(value) ? defaultPrefix + value : value;
}

export function isCompleteCode(code: string, prefix?: CodePrefix): boolean {
  return /^[NP](?!000)\d{3}$/.test(code) && (!prefix || code.startsWith(prefix));
}
