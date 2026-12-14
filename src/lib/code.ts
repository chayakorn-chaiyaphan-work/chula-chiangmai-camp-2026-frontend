/** Code alphabet: no 0/O, 1/I/L — same as the backend. */
const NOT_CODE_CHAR = /[^ABCDEFGHJKMNPQRSTUVWXYZ2-9]/g;

export type CodePrefix = "CC" | "ST";

/**
 * Normalise what people type or scan into "CC-XXXXX" / "ST-XXXXX".
 * A typed prefix is only trusted when it is followed by a dash or the whole code is there,
 * so a bare body that happens to start with "ST" (e.g. "STK2M") keeps the default prefix.
 */
export function normalizeCode(raw: string, defaultPrefix: CodePrefix = "CC"): string {
  const upper = raw.toUpperCase().replace(/\s+/g, "");
  if (!upper || /^(CC|ST)$/.test(upper)) return ""; // backspacing over the dash clears the field
  const explicit = /^(CC|ST)-/.exec(upper) ?? (upper.replace(NOT_CODE_CHAR, "").length >= 7 ? /^(CC|ST)/.exec(upper) : null);
  const prefix = (explicit?.[1] as CodePrefix | undefined) ?? defaultPrefix;
  const body = (explicit ? upper.slice(explicit[0].length) : upper).replace(NOT_CODE_CHAR, "").slice(0, 5);
  return body ? `${prefix}-${body}` : `${prefix}-`;
}

export function isCompleteCode(code: string, prefix?: CodePrefix): boolean {
  return new RegExp(`^${prefix ?? "(CC|ST)"}-[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{5}$`).test(code);
}
