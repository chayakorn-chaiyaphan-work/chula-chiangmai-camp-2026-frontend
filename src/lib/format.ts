/** One-letter avatar label: drops the น้อง/พี่ prefix and any "· ..." suffix. */
export function initials(name: string): string {
  const base = name.split("·")[0].trim().replace(/^(น้อง|พี่)\s*/, "");
  const first = Array.from(base)[0];
  return first ? first.toUpperCase() : "•";
}
