import type { EventRecord, Occurrence, RawEvent, Source } from "../types.ts";
import { categorize, isFamily } from "./classify.ts";
import { addDays, dateOf, daysBetween, parseIso, today } from "./time.ts";
import { hash, oneLine, titleWords } from "./text.ts";
import { resolveVenue, venueKey } from "./venues.ts";

/** How far ahead the site looks. */
export const HORIZON_DAYS = 370;
/** Weekly programs repeat for ever; two months is enough to plan and keeps the list readable. */
export const REPEAT_HORIZON_DAYS = 60;

const MAX_TITLE = 140;

/** Organizers often announce a change in front of the title: "CANCELLED - Chess Club". */
const PREFIXES: [RegExp, Pick<RawEvent, "status" | "registration">][] = [
  [/^\s*(cancell?ed|annul[ée]e?)\s*[-–—:!]+\s*/i, { status: "cancelled" }],
  [/^\s*(postponed|report[ée]e?)\s*[-–—:!]+\s*/i, { status: "postponed" }],
  [/^\s*(rescheduled|new date|nouvelle date)\s*[-–—:!]+\s*/i, { status: "rescheduled" }],
  [/^\s*(full|complet)\s*[-–—:!]+\s*/i, { registration: "full" }],
  [/\s*\((full|complet)\)\s*$/i, { registration: "full" }],
  [/^\s*sold out\s*[-–—:!]+\s*/i, { registration: "soldout" }],
  [/\s*\(sold out\)\s*$/i, { registration: "soldout" }],
  [/\s+[-–—]+\s*(full|complet)\s*$/i, { registration: "full" }],
];

/** Shows for school groups are listed by some venues but are not open to the public. */
const NOT_PUBLIC = /\b(scolaires?|school (show|matin[ée]e|group)s?)\b/i;

function cleanTitle(title: string): string {
  const t = oneLine(title)
    // The language tag is kept as data, not in the title.
    .replace(/\s*\(\s*(?:en|fr|bil)\s*(?:[/&,+-]\s*(?:en|fr)\s*)?\)\s*/gi, " ")
    .replace(/\s+([,;.])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s\-–—:]+$/, "")
    .trim();
  return t.length > MAX_TITLE ? `${t.slice(0, MAX_TITLE - 1).trimEnd()}…` : t;
}

export function cleanOccurrences(list: Occurrence[], now: Date): Occurrence[] {
  const from = today(now);
  const until = addDays(from, HORIZON_DAYS);
  const seen = new Map<string, Occurrence>();
  for (const raw of list) {
    const start = parseIso(raw.start);
    if (!start) continue;
    const end = raw.end ? parseIso(raw.end) : null;
    const allDay = raw.allDay || start.allDay;
    const occurrence: Occurrence = allDay ? { start: dateOf(start.iso), allDay: true } : { start: start.iso };
    if (end) {
      if (allDay) {
        if (dateOf(end.iso) > occurrence.start) occurrence.end = dateOf(end.iso);
      } else if (!end.allDay && Date.parse(end.iso) > Date.parse(start.iso)) {
        occurrence.end = end.iso;
      } else if (end.allDay && end.iso > dateOf(start.iso)) {
        occurrence.end = end.iso;
      }
    }
    const last = dateOf(occurrence.end ?? occurrence.start);
    if (last < from || dateOf(occurrence.start) > until) continue;
    // A one-day event that "ends" years later is a typing mistake at the source.
    if (daysBetween(dateOf(occurrence.start), last) > 400) delete occurrence.end;
    const previous = seen.get(occurrence.start);
    if (!previous || (!previous.end && occurrence.end)) seen.set(occurrence.start, occurrence);
  }
  return [...seen.values()].sort((a, b) => (a.start < b.start ? -1 : 1));
}

/** Nobody else can get in. */
export const isFull = (event: Pick<RawEvent, "registration">) => event.registration === "full" || event.registration === "soldout";

/** Validates, cleans and groups what an adapter returned. Repeated dates become one event. */
export function finish(source: Pick<Source, "id">, raws: RawEvent[], now: Date): EventRecord[] {
  const groups = new Map<string, EventRecord>();
  /** Title and place, for each group. The page address comes from it, so it leaves the status out. */
  const names = new Map<string, string>();
  for (const given of raws) {
    let raw = given;
    for (const [prefix, change] of PREFIXES) {
      if (prefix.test(raw.title)) raw = { ...raw, ...change, title: raw.title.replace(prefix, "") };
    }
    const title = cleanTitle(raw.title);
    if (NOT_PUBLIC.test(title)) continue;
    if (!title || !/^https?:\/\//.test(raw.url)) continue;
    const venue = resolveVenue(raw.venue, raw.venueFr, raw.address, raw.city);
    if (!venue) continue;
    const occurrences = cleanOccurrences(raw.occurrences, now);
    if (!occurrences.length) continue;

    const name = `${[...titleWords(title)].sort().join(" ")}|${venueKey(venue)}|`;
    const key = `${name}${raw.status ?? ""}${isFull(raw) ? "full" : ""}`;
    const existing = groups.get(key);
    if (existing) {
      existing.occurrences = cleanOccurrences([...existing.occurrences, ...occurrences], now);
      existing.price ??= raw.price;
      existing.languages ??= raw.languages;
      continue;
    }
    const titleFr = raw.titleFr ? cleanTitle(raw.titleFr) : undefined;
    const text = `${title} ${titleFr ?? ""} ${raw.hints ?? ""}`;
    const record: EventRecord = {
      id: `${source.id}-${hash(key)}`,
      title,
      titleFr: titleFr && titleFr !== title ? titleFr : undefined,
      occurrences,
      venue,
      category: raw.category ?? categorize(`${title} ${titleFr ?? ""}`, raw.hints),
      family: raw.family ?? isFamily(text),
      price: raw.price,
      languages: raw.languages,
      ages: raw.ages,
      registration: raw.registration,
      status: raw.status,
      url: raw.url,
      sources: [{ id: source.id, url: raw.sourceUrl ?? raw.url, credit: raw.credit }],
    };
    groups.set(key, JSON.parse(JSON.stringify(record)) as EventRecord);
    names.set(key, name);
  }
  // A cancelled show keeps its page. Only when other nights go on does the odd one get its own.
  for (const [key, name] of names) {
    if (key !== name && !groups.has(name) && [...names].find(([, n]) => n === name)![0] === key) groups.get(key)!.id = `${source.id}-${hash(name)}`;
  }
  return [...groups.values()].sort(byDate);
}

export const byDate = (a: EventRecord, b: EventRecord) =>
  a.occurrences[0]!.start.localeCompare(b.occurrences[0]!.start) || a.title.localeCompare(b.title);
