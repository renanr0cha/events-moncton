import { parse } from "node-html-parser";
import type { Occurrence, RawEvent, Source } from "../types.ts";
import { categorize, isFamily, parsePrice } from "../lib/classify.ts";
import { localIso } from "../lib/time.ts";
import { oneLine, plain } from "../lib/text.ts";
import { monthNumber } from "../lib/dates.ts";

const PAGE = "https://riverviewartscentre.ca/upcoming-events/";
const DATE_LINE = /^(?:\w+day),?\s+([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\s*@\s*(\d{1,2}):(\d{2})\s*([AP])\.?M/i;

/**
 * The Centre writes its shows by hand: a title, then "Saturday, January 30th, 2027 @ 7:00 PM".
 * Each show sits in a row with the ticket link.
 */
export function parseRiverviewArts(html: string): RawEvent[] {
  const events: RawEvent[] = [];
  for (const row of parse(html).querySelectorAll(".et_pb_row")) {
    const lines = plain(row.innerHTML).split("\n").map((l) => l.trim()).filter(Boolean);
    const firstDate = lines.findIndex((l) => DATE_LINE.test(l));
    if (firstDate < 1) continue;
    const occurrences = lines.flatMap((line): Occurrence[] => {
      const m = DATE_LINE.exec(line);
      const month = m && monthNumber(m[1]!);
      if (!m || !month) return [];
      const hour = (Number(m[4]) % 12) + (m[6]!.toUpperCase() === "P" ? 12 : 0);
      const date = `${m[3]}-${String(month).padStart(2, "0")}-${m[2]!.padStart(2, "0")}`;
      return [{ start: localIso(date, hour, Number(m[5])) }];
    });
    // A presenter line can sit between the title and the date; the title is always first.
    const title = oneLine(lines[0]!);
    const ticket = row.querySelectorAll("a").map((a) => a.getAttribute("href") ?? "").find((h) => /tuxedobillet\.com/.test(h));
    const text = lines.slice(0, 12).join(" ");
    events.push({
      title,
      occurrences,
      venue: "Riverview Arts Centre",
      city: "Riverview",
      price: parsePrice(lines.find((l) => /\$\s?\d/.test(l) && l.length < 80)),
      family: isFamily(title),
      category: categorize(title, text.slice(0, 600), "stage"),
      url: ticket ?? PAGE,
      sourceUrl: PAGE,
    });
  }
  return events;
}

export const riverviewArts: Source = {
  id: "riverview-arts",
  name: { en: "Riverview Arts Centre", fr: "Centre des arts de Riverview" },
  homepage: PAGE,
  method: { en: "Public events page", fr: "Page publique des événements" },
  gate: { type: "open" },
  storage: "repo",
  priority: 85,
  async fetch({ http }) {
    return parseRiverviewArts(await http.text(PAGE));
  },
};
