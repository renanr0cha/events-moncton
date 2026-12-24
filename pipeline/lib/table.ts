import type { Occurrence, RawEvent } from "../types.ts";
import { languagesIn, parsePrice } from "./classify.ts";
import { MONTH_WORDS, monthNumber } from "./dates.ts";
import { addDays, instantToLocalIso, localIso, today } from "./time.ts";
import { decodeEntities, stripAccents } from "./text.ts";

/**
 * Reads the monthly table of events that people post by hand, in Markdown.
 *
 * Known header (r/moncton, "What's Happening in Greater Moncton"):
 *   Date & Time | Event Type | Event Information | Venue | Cost | Tickets
 * An older copy had separate Date, Time and sub-type columns. Hand-made tables drift, so columns
 * are found by meaning, not by position, and a row that cannot be read is reported, not guessed.
 */
export interface TableResult {
  events: RawEvent[];
  rows: number;
  skipped: string[];
}

type Column = "date" | "time" | "type" | "info" | "venue" | "cost" | "link";

const HEADERS: [Column, RegExp][] = [
  ["date", /\b(date|day|when|quand|jour)\b/],
  ["time", /\b(time|heure|start|doors)\b/],
  ["venue", /\b(venue|where|location|place|lieu|endroit)\b/],
  ["cost", /\b(cost|price|cover|admission|cout|prix)\b/],
  ["link", /\b(tickets?|links?|billets?|lien|more info|details|website|url)\b/],
  ["type", /\b(type|category|genre|kind|categorie|sub.?type)\b/],
  ["info", /\b(event|information|info|what|quoi|title|name|artist|description|evenement|titre)\b/],
];

const fold = (text: string) => stripAccents(text).toLowerCase();

/** Without a leading bar in the header, a row that starts with one has an empty first cell. */
function splitRow(line: string, leadingBar = true): string[] {
  const trimmed = leadingBar ? line.trim().replace(/^\|/, "") : line.trimEnd();
  const cells = trimmed.replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/);
  return cells.map((c) => c.replace(/\\\|/g, "|").trim());
}

const isSeparator = (line: string) => line.includes("-") && splitRow(line).every((c) => /^:?-+:?$/.test(c));

function mapHeader(cells: string[]): Map<Column, number[]> {
  const map = new Map<Column, number[]>();
  cells.forEach((cell, i) => {
    const text = fold(clean(cell));
    const column = HEADERS.find(([, re]) => re.test(text))?.[0];
    if (column) map.set(column, [...(map.get(column) ?? []), i]);
  });
  return map;
}

/** Cell text without Markdown. Line breaks inside a cell are kept as "\n". */
function clean(cell: string): string {
  return decodeEntities(cell)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!~|>])/g, "$1")
    .replace(/(\*\*|__|~~|\*|`|\^)/g, "")
    .replace(/[\u200b\ufeff]/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .split("\n")
    .map((l) => l.replace(/^\s*[-•]\s+/, "").trim())
    .filter(Boolean)
    .join("\n");
}

const linkIn = (cell: string) => (/\((https?:\/\/[^)\s]+)\)/.exec(cell) ?? /(https?:\/\/[^\s)|]+)/.exec(cell))?.[1];

const MONTH = new RegExp(`\\b(${MONTH_WORDS})\\b\\.?`, "gi");

/**
 * "jun. 14, 2024", "Fri, June 14", "14 juin", "June 14-16", "Jun 28 to Jul 1", "2024-06-14".
 * Without a year, the one that puts the date closest to `reference` is used.
 */
export function parseLooseDate(text: string, reference: Date): { start: string; end?: string } | undefined {
  const isoDates = text.match(/\b\d{4}-\d{2}-\d{2}\b/g);
  if (isoDates) return isoDates[1] && isoDates[1] > isoDates[0]! ? { start: isoDates[0]!, end: isoDates[1] } : { start: isoDates[0]! };

  const months = [...text.matchAll(MONTH)].map((m) => ({ at: m.index, end: m.index + m[0].length, month: monthNumber(m[1]!)! }));
  if (!months.length) return undefined;
  const year = Number(/\b(20\d{2})\b/.exec(text)?.[1]) || undefined;
  // Times and years are removed so that only day numbers are left.
  const days = [
    ...text
      .replace(/\b20\d{2}\b/g, (s) => " ".repeat(s.length))
      .replace(/\b\d{1,2}\s*(?:[:h]\s*\d{2})?\s*(?:[ap]\.?m\b\.?)|\b\d{1,2}\s*[:h]\s*\d{0,2}\b/gi, (s) => " ".repeat(s.length))
      .matchAll(/\b(\d{1,2})(?:st|nd|rd|th|er)?\b/g),
  ]
    .map((m) => ({ at: m.index, day: Number(m[1]) }))
    .filter((d) => d.day >= 1 && d.day <= 31);
  if (!days.length) return undefined;

  const monthFor = (at: number) => (months.filter((m) => m.at <= at).pop() ?? months[0]!).month;
  // French order, "14 juin": the month comes after its own day.
  const dayFirst = days[0]!.at < months[0]!.at;
  const nextMonth = (at: number) => (months.find((m) => m.at > at) ?? months[months.length - 1]!).month;
  const monthOf = (at: number) => (dayFirst ? nextMonth(at) : monthFor(at));

  const make = (month: number, day: number) => {
    const at = (y: number) => `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (year) return at(year);
    const now = today(reference);
    const y = Number(now.slice(0, 4));
    return [y - 1, y, y + 1].map(at).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(now)) - Math.abs(Date.parse(b) - Date.parse(now)))[0]!;
  };
  const start = make(monthOf(days[0]!.at), days[0]!.day);
  if (Number.isNaN(Date.parse(start)) || addDays(start, 0) !== start) return undefined;
  const second = days[1];
  if (!second || !/[-–—]|\b(to|au|until|through|thru)\b/i.test(text.slice(days[0]!.at, second.at))) return { start };
  let end = make(monthOf(second.at), second.day);
  if (end < start) end = addDays(end, 365);
  return addDays(end, 0) === end && end > start && Date.parse(end) - Date.parse(start) < 100 * 86400000 ? { start, end } : { start };
}

interface Clock {
  hour: number;
  minute: number;
}

/** "7:00 PM", "7pm - 10pm", "7-9 PM", "19 h 30", "19:30", "noon". Null when no time is given. */
export function parseTimes(text: string): { start: Clock; end?: Clock } | null {
  const t = fold(text).replace(/\bnoon\b|\bmidi\b/g, "12:00 pm").replace(/\bmidnight\b|\bminuit\b/g, "12:00 am");
  const found: (Clock & { at: number; stop: number; half?: string })[] = [];
  for (const m of t.matchAll(/\b(\d{1,2})(?:\s*[:h]\s*(\d{2})|\s*(h))?\s*([ap])?\.?(?:m\b)?/g)) {
    const [whole, h, min, bareH, half] = m;
    const marked = min !== undefined || bareH !== undefined || half !== undefined;
    // "7-9 PM": the first number takes its half of the day from the second.
    const leads = !marked && /^\s*(-|–|—|to|a)\s*\d{1,2}(?::\d{2})?\s*[ap]\.?m/.test(t.slice(m.index + whole.length));
    if (!marked && !leads) continue;
    const hour = Number(h);
    if (hour > 24 || Number(min ?? 0) > 59) continue;
    found.push({ hour, minute: Number(min ?? 0), at: m.index, stop: m.index + whole.length, half });
  }
  const first = found[0];
  if (!first) return null;
  const second = found[1] && /^\s*(-|–|—|to|a|until|jusqu)/.test(t.slice(first.stop, found[1].at) || " ") ? found[1] : undefined;
  const to24 = (c: Clock & { half?: string }, fallback?: string): Clock => {
    const half = c.half ?? fallback;
    if (!half || c.hour > 12) return { hour: c.hour % 24, minute: c.minute };
    return { hour: (c.hour % 12) + (half === "p" ? 12 : 0), minute: c.minute };
  };
  return { start: to24(first, second?.half), end: second ? to24(second) : undefined };
}

export function parseEventTable(
  markdown: string,
  context: { reference: Date; permalink: string; author?: string },
): TableResult {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const events: RawEvent[] = [];
  const skipped: string[] = [];
  let rows = 0;

  for (let i = 1; i < lines.length; i++) {
    if (!isSeparator(lines[i]!) || !lines[i - 1]!.includes("|")) continue;
    const leadingBar = /^\s*\|/.test(lines[i - 1]!);
    const header = mapHeader(splitRow(lines[i - 1]!));
    if (!header.has("date") || !header.has("info")) continue;
    let lastDate = "";
    for (i++; i < lines.length && lines[i]!.includes("|"); i++) {
      const cells = splitRow(lines[i]!, leadingBar);
      const raw = (c: Column) => (header.get(c) ?? []).map((n) => cells[n] ?? "").join(" ");
      const get = (c: Column) => clean(raw(c));
      if (!cells.some((c) => clean(c))) continue;
      rows++;

      const dateCell = get("date").replace(/\n/g, " ");
      const dateText = new RegExp(MONTH.source, "i").test(dateCell) || /\d{4}-\d{2}-\d{2}/.test(dateCell) ? dateCell : lastDate;
      const date = dateText ? parseLooseDate(dateText, context.reference) : undefined;
      if (date) lastDate = dateText;
      const info = get("info").split("\n");
      const type = get("type").replace(/\n/g, " ");
      if (!date || !info[0]) {
        skipped.push(lines[i]!.slice(0, 120));
        continue;
      }

      const lineup = /music|musique|concert/i.test(type) || /:$/.test(info[0]);
      const title = lineup ? info.join(", ").replace(/:,/g, ":") : info[0];
      const times = parseTimes(`${dateCell} ${get("time")}`.replace(new RegExp(`(${MONTH_WORDS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2})?|\\b20\\d{2}(?:-\\d{2}-\\d{2})?\\b`, "gi"), " "));
      let occurrence: Occurrence;
      if (!times || date.end) {
        occurrence = { start: date.start, end: date.end, allDay: true };
      } else {
        const start = localIso(date.start, times.start.hour, times.start.minute);
        let end = times.end && localIso(date.start, times.end.hour, times.end.minute);
        if (end && end <= start) end = localIso(addDays(date.start, 1), times.end!.hour, times.end!.minute);
        occurrence = { start, end };
      }

      const venue = get("venue").replace(/\n/g, ", ");
      const link = linkIn(raw("link")) ?? linkIn(raw("info")) ?? linkIn(raw("venue")) ?? linkIn(raw("cost"));
      events.push({
        title,
        occurrences: [occurrence],
        venue: /^(various|tba|tbd|divers|multiple|n\/?a|-+)\b/i.test(venue) ? "" : venue,
        price: parsePrice(get("cost")),
        languages: languagesIn(info.join(" ")),
        hints: `${type} ${info.join(" ")}`,
        status: /~~/.test(raw("info")) || /\bcancel(l)?ed\b/i.test(lines[i]!) ? "cancelled" : undefined,
        url: link ?? context.permalink,
        sourceUrl: context.permalink,
        credit: context.author,
      });
    }
  }
  return { events, rows, skipped };
}

/** The first day named in a post title such as "April 16-30, 2025", else when it was posted. */
export function referenceDate(title: string, posted: Date): Date {
  const named = parseLooseDate(title, posted)?.start ?? monthOnly(title, posted);
  return named ? new Date(localIso(named, 12, 0)) : posted;
}

function monthOnly(title: string, posted: Date): string | undefined {
  const m = new RegExp(MONTH.source, "i").exec(title);
  const month = m && monthNumber(m[1]!);
  if (!month) return undefined;
  const year = /\b(20\d{2})\b/.exec(title)?.[1] ?? instantToLocalIso(posted).slice(0, 4);
  return `${year}-${String(month).padStart(2, "0")}-01`;
}
