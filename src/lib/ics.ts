import type { EventRecord, Occurrence } from "../../pipeline/types.ts";
import { addDays, dateOf } from "../../pipeline/lib/time.ts";
import { describe, placeLine, titleOf } from "./format.ts";
import { t, type Lang } from "./i18n.ts";

const escape = (text: string) => text.replace(/([\\;,])/g, "\\$1").replace(/\r?\n/g, "\\n");

/** Lines are at most 75 bytes (RFC 5545), and a letter with an accent is two. */
export function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = Buffer.byteLength(ch);
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

const compactDate = (d: string) => d.replaceAll("-", "");
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");

/** Two hours is a guess for events that publish only a start, so that they show in a day view. */
export const endOf = (o: Occurrence) => (o.end && o.end.length > 10 ? o.end : new Date(Date.parse(o.start) + 2 * 3600000).toISOString());

export function toIcs(events: EventRecord[], options: { lang: Lang; name: string; stamp: string; page: (e: EventRecord) => string }): string {
  const { lang } = options;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Events Moncton//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escape(options.name)}`,
    "X-WR-TIMEZONE:America/Moncton",
    "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
    "X-PUBLISHED-TTL:PT12H",
  ];
  for (const event of events) {
    for (const o of event.occurrences) {
      const last = dateOf(o.end ?? o.start);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${event.id}-${compactDate(o.start.slice(0, 16)).replace(/[T:]/g, "")}@events-moncton`,
        `DTSTAMP:${utc(options.stamp)}`,
        ...(o.allDay
          ? [`DTSTART;VALUE=DATE:${compactDate(o.start)}`, `DTEND;VALUE=DATE:${compactDate(addDays(last, 1))}`]
          : [`DTSTART:${utc(o.start)}`, `DTEND:${utc(endOf(o))}`]),
        `SUMMARY:${escape((event.status ? `${t[lang].event.status[event.status]}${lang === "fr" ? " : " : ": "}` : "") + titleOf(event, lang))}`,
        `LOCATION:${escape([placeLine(event, lang), event.venue.address].filter(Boolean).join(", "))}`,
        `DESCRIPTION:${escape(`${describe({ ...event, occurrences: [o] }, lang)}\n${event.url}\n${options.page(event)}`)}`,
        `URL:${event.url}`,
        `STATUS:${event.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
        "TRANSP:TRANSPARENT",
        "END:VEVENT",
      );
    }
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/** A plain link. Google only learns about it when someone follows it. */
export function googleUrl(event: EventRecord, lang: Lang, page: string): string {
  const o = event.occurrences[0]!;
  const dates = o.allDay ? `${compactDate(o.start)}/${compactDate(addDays(dateOf(o.end ?? o.start), 1))}` : `${utc(o.start)}/${utc(endOf(o))}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: titleOf(event, lang),
    dates,
    location: [placeLine(event, lang), event.venue.address].filter(Boolean).join(", "),
    details: `${event.url}\n${page}`,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
