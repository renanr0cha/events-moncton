import type { Occurrence, RawEvent, Source } from "../types.ts";
import { REPEAT_HORIZON_DAYS } from "../lib/normalize.ts";
import { addDays, dateOf, instantToLocalIso, localIso, timeOf, today } from "../lib/time.ts";

const ORIGIN = "https://marchedieppemarket.com";

interface MarketEvent {
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string | null;
  recurrence?: string | null;
  recurrenceUntil?: string | null;
}

/** The page is built with Next.js, which ships its data as strings of JSON inside script tags. */
export function readMarketData(html: string): MarketEvent[] {
  let data = "";
  for (const [, chunk] of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    data += JSON.parse(chunk!) as string;
  }
  const at = data.indexOf('"events":[');
  if (at < 0) return [];
  const list = JSON.parse(balanced(data, at + '"events":'.length)) as MarketEvent[];
  return list.filter((e) => e && typeof e.title === "string" && typeof e.startsAt === "string");
}

function balanced(text: string, start: number): string {
  let depth = 0;
  let quoted = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === "\\") i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "[" || c === "{") depth++;
    else if ((c === "]" || c === "}") && --depth === 0) return text.slice(start, i + 1);
  }
  throw new Error("The market page changed: its event list does not end");
}

/** The site stores the first date in UTC. A weekly market keeps its hour on the clock all year. */
function occurrencesOf(event: MarketEvent, now: Date): Occurrence[] {
  const first = instantToLocalIso(new Date(event.startsAt));
  const last = event.endsAt ? instantToLocalIso(new Date(event.endsAt)) : undefined;
  const at = (date: string, iso: string) => {
    const [h, m] = timeOf(iso).split(":").map(Number) as [number, number];
    return localIso(date, h, m);
  };
  const on = (date: string): Occurrence => ({
    start: at(date, first),
    end: last && dateOf(last) === dateOf(first) ? at(date, last) : undefined,
  });
  const step = event.recurrence === "weekly" ? 7 : event.recurrence === "daily" ? 1 : 0;
  if (!step) return [on(dateOf(first))];
  const from = today(now);
  const horizon = addDays(from, REPEAT_HORIZON_DAYS);
  const stop = event.recurrenceUntil ? dateOf(instantToLocalIso(new Date(event.recurrenceUntil))) : horizon;
  const dates: Occurrence[] = [];
  for (let d = dateOf(first); d <= stop && d <= horizon; d = addDays(d, step)) if (d >= from) dates.push(on(d));
  return dates;
}

export function parseMarket(htmlEn: string, htmlFr: string, now: Date): RawEvent[] {
  const french = new Map(readMarketData(htmlFr).map((e) => [e.id, e.title.trim()]));
  return readMarketData(htmlEn).map((e) => ({
    title: e.title.trim(),
    titleFr: french.get(e.id),
    occurrences: occurrencesOf(e, now),
    venue: "Dieppe Market",
    city: "Dieppe",
    category: /draw|tirage/i.test(e.title) ? "community" : "market",
    url: `${ORIGIN}/events/${encodeURIComponent(e.id)}?locale=en`,
  }));
}

export const dieppeMarket: Source = {
  id: "dieppe-market",
  name: { en: "Dieppe Market", fr: "Marché de Dieppe" },
  homepage: `${ORIGIN}/events`,
  method: { en: "Data in the public events page", fr: "Données de la page publique des événements" },
  gate: { type: "open" },
  storage: "repo",
  priority: 85,
  mayBeEmpty: true,
  async fetch({ http, now }) {
    const en = await http.text(`${ORIGIN}/events?locale=en`);
    const fr = await http.text(`${ORIGIN}/events?locale=fr`);
    if (!en.includes("__next_f")) throw new Error("The market page changed: no event data in it");
    return parseMarket(en, fr, now);
  },
};
