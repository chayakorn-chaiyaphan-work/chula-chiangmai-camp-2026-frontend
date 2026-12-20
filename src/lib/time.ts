/**
 * Server-time helpers. The backend is the only source of truth for time:
 * every response carries meta.serverTime, and we keep the offset between
 * that and this device's clock. Never decide open/closed/revealed from
 * Date.now() alone — show what the server says and use serverNow() for display.
 */
let offsetMs = 0;
const listeners = new Set<() => void>();

export function recordServerTime(serverTime: string, receivedAt = Date.now()): void {
  const server = Date.parse(serverTime);
  if (Number.isNaN(server)) return;
  const next = server - receivedAt;
  if (Math.abs(next - offsetMs) > 1000) {
    offsetMs = next;
    listeners.forEach((listener) => listener());
  } else {
    offsetMs = next;
  }
}

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function serverOffset(): number {
  return offsetMs;
}

export function onServerTimeChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const TZ = "Asia/Bangkok";
const timeFmt = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ });
const dateFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: TZ });
const dateYearFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ });

export function campDate(value: string | number) { return dayKeyFmt.format(new Date(value)); }

/** 13:05 */
export function formatTime(value?: string | null): string {
  return value ? timeFmt.format(new Date(value)) : "";
}

/** 13 ธ.ค. */
export function formatDate(value?: string | null): string {
  return value ? dateFmt.format(new Date(value)) : "";
}

/** 13 ธ.ค. 2569 */
export function formatDateYear(value?: string | null): string {
  return value ? dateYearFmt.format(new Date(value)) : "";
}

/** "13:05" when today (server time), otherwise "12 ธ.ค. 13:05" */
export function formatWhen(value?: string | null): string {
  if (!value) return "";
  const sameDay = dayKeyFmt.format(new Date(value)) === dayKeyFmt.format(new Date(serverNow()));
  return sameDay ? formatTime(value) : `${formatDate(value)} ${formatTime(value)}`;
}

/** Remaining time until `target` measured on server time: "อีก 25 นาที", "อีก 2 ชม. 5 นาที" */
export function formatRemaining(target?: string | null, now = serverNow()): string {
  if (!target) return "";
  const ms = Date.parse(target) - now;
  if (ms <= 0) return "หมดเวลาแล้ว";
  const minutes = Math.ceil(ms / 60000);
  if (minutes < 60) return `อีก ${minutes} นาที`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `อีก ${hours} ชม. ${rest} นาที` : `อีก ${hours} ชม.`;
}

/** 135 → "2 ชั่วโมง 15 นาที" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} นาที`;
  return m ? `${h} ชั่วโมง ${m} นาที` : `${h} ชั่วโมง`;
}

/** Add minutes to a "HH:MM" clock string, wrapping past midnight. */
export function addMinutesToClock(clock: string, minutes: number): string {
  const [h, m] = clock.split(":").map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
