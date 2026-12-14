const INT = /^-?\d+$/;

/** Whole number (may be negative or 0), or null if empty/invalid. Used where 0 is meaningful (set total). */
export function parseInteger(raw: string): number | null {
  const text = raw.trim().replace(/^\u2212/, "-");
  return INT.test(text) ? Number(text) : null;
}

/** Typed score cell → number. Empty = no score (null). Negative = deduct. Anything else = invalid. */
export function parseScore(raw: string): { ok: true; value: number | null } | { ok: false } {
  const text = raw.trim().replace(/^−/, "-");
  if (text === "") return { ok: true, value: null };
  if (!INT.test(text)) return { ok: false };
  const value = Number(text);
  return { ok: true, value: value === 0 ? null : value };
}

/** Rows that will actually be sent (non-empty, non-zero, valid). */
export function scoreEntries<T>(rows: { key: T; raw: string }[]): { key: T; points: number }[] {
  return rows.flatMap(({ key, raw }) => {
    const parsed = parseScore(raw);
    return parsed.ok && parsed.value !== null ? [{ key, points: parsed.value }] : [];
  });
}

export function hasInvalidScore(raws: string[]): boolean {
  return raws.some((raw) => !parseScore(raw).ok);
}
