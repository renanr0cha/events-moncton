/** Moncton time without a date library. Everything here works on wall-clock time in one zone. */
export const ZONE = "America/Moncton";

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

export function wallClock(instant: Date): WallClock {
  const parts: Record<string, number> = {};
  for (const p of formatter.formatToParts(instant)) {
    if (p.type !== "literal") parts[p.type] = Number(p.value);
  }
  return {
    year: parts.year!,
    month: parts.month!,
    day: parts.day!,
    hour: parts.hour!,
    minute: parts.minute!,
  };
}

/** Offset of Moncton from UTC, in minutes, at an instant (-240 in winter, -180 in summer). */
function offsetMinutes(instant: Date): number {
  const w = wallClock(instant);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
  return Math.round((asUtc - Math.floor(instant.getTime() / 60000) * 60000) / 60000);
}

/** "2027-01-26", 19, 0 -> "2027-01-26T19:00:00-04:00" */
export function localIso(date: string, hour: number, minute: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d, hour, minute);
  let offset = offsetMinutes(new Date(guess));
  offset = offsetMinutes(new Date(guess - offset * 60000));
  const sign = offset < 0 ? "-" : "+";
  const abs = Math.abs(offset);
  return `${date}T${pad(hour)}:${pad(minute)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function instantToLocalIso(instant: Date): string {
  const w = wallClock(instant);
  return localIso(`${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`, w.hour, w.minute);
}

/**
 * Accepts what sources really publish: a date, a local time without an offset (read as Moncton
 * time), or a time with an offset or Z.
 */
export function parseIso(value: string): { iso: string; allDay: boolean } | null {
  const text = value.trim();
  const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/.exec(text);
  if (!m || Number.isNaN(Date.parse(m[1]!))) return null;
  if (m[2] === undefined) return { iso: m[1]!, allDay: true };
  if (m[4]) {
    const zone = m[4] === "Z" ? "Z" : m[4].replace(/^([+-]\d{2}):?(\d{2})$/, "$1:$2");
    return { iso: instantToLocalIso(new Date(`${m[1]}T${m[2]}:${m[3]}:00${zone}`)), allDay: false };
  }
  return { iso: localIso(m[1]!, Number(m[2]), Number(m[3])), allDay: false };
}

export const dateOf = (iso: string) => iso.slice(0, 10);
export const timeOf = (iso: string) => (iso.length > 10 ? iso.slice(11, 16) : "");
export const today = (now: Date) => dateOf(instantToLocalIso(now));

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

/** 0 = Sunday */
export function weekday(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}
