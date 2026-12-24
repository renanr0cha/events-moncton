import type { EventRecord, Occurrence } from "../types.ts";
import { byDate, cleanOccurrences, isFull } from "./normalize.ts";
import { dateOf } from "./time.ts";
import { titleSimilarity } from "./text.ts";
import { isSingleStage, venueKey } from "./venues.ts";

const minutesApart = (a: Occurrence, b: Occurrence) => Math.abs(Date.parse(a.start) - Date.parse(b.start)) / 60000;

/** Do these two records describe the same event? They share a date, and a place, and a name. */
export function sameEvent(a: EventRecord, b: EventRecord): boolean {
  const similarity = titleSimilarity(a.title, b.title);
  const cross = Math.max(
    similarity,
    a.titleFr ? titleSimilarity(a.titleFr, b.title) : 0,
    b.titleFr ? titleSimilarity(a.title, b.titleFr) : 0,
    a.titleFr && b.titleFr ? titleSimilarity(a.titleFr, b.titleFr) : 0,
  );
  const sameVenue = venueKey(a.venue) === venueKey(b.venue);
  const unknownVenue = !a.venue.name || !b.venue.name;

  for (const x of a.occurrences) {
    for (const y of b.occurrences) {
      if (dateOf(x.start) !== dateOf(y.start)) continue;
      const timeless = Boolean(x.allDay || y.allDay);
      const close = timeless || minutesApart(x, y) <= 60;
      if (sameVenue && isSingleStage(a.venue) && !timeless && minutesApart(x, y) === 0) return true;
      if (sameVenue && cross >= 0.5) return true;
      if (unknownVenue && close && cross >= 0.6) return true;
      // Two sources can spell a hall differently; a very similar name at the same time settles it.
      if (close && cross >= 0.8 && a.venue.municipality === b.venue.municipality) return true;
    }
  }
  return false;
}

/** `main` comes from the more official source. It keeps its facts and gains what it lacks. */
function combine(main: EventRecord, other: EventRecord, now: Date): EventRecord {
  const covered = new Set(main.occurrences.map((o) => dateOf(o.start)));
  const extra = other.occurrences.filter((o) => !covered.has(dateOf(o.start)));
  const occurrences = main.occurrences.map((o) => {
    const twin = other.occurrences.find((p) => dateOf(p.start) === dateOf(o.start));
    if (!twin) return o;
    if (o.allDay && !o.end && !twin.allDay) return twin;
    return !o.end && twin.end && twin.start === o.start ? { ...o, end: twin.end } : o;
  });
  // "Sold out" on one night of three says nothing about the other two.
  const sameDates = main.occurrences.every((o) => other.occurrences.some((p) => dateOf(p.start) === dateOf(o.start)));
  const frenchTitle = main.titleFr ?? other.titleFr ?? (isFrenchOnly(other) && other.title !== main.title ? other.title : undefined);
  const merged: EventRecord = {
    ...main,
    titleFr: frenchTitle === main.title ? undefined : frenchTitle,
    occurrences: cleanOccurrences([...occurrences, ...extra], now),
    venue: main.venue.name ? main.venue : other.venue,
    category: main.category === "community" ? other.category : main.category,
    family: main.family || other.family,
    price: main.price ?? other.price,
    languages: main.languages ?? other.languages,
    ages: main.ages ?? other.ages,
    registration: main.registration ?? (sameDates || !isFull(other) ? other.registration : undefined),
    status: main.status ?? (sameDates ? other.status : undefined),
    sources: [...main.sources, ...other.sources.filter((s) => !main.sources.some((m) => m.id === s.id))],
  };
  return JSON.parse(JSON.stringify(merged)) as EventRecord;
}

const isFrenchOnly = (event: EventRecord) => event.languages?.length === 1 && event.languages[0] === "fr";

/** Joins the results of all sources, most official first, and drops what is over. */
export function mergeSources(lists: { priority: number; aggregator?: boolean; events: EventRecord[] }[], now: Date): EventRecord[] {
  const result: EventRecord[] = [];
  const byDay = new Map<string, Set<number>>();
  const index = (event: EventRecord, position: number) => {
    for (const o of event.occurrences) {
      const day = dateOf(o.start);
      let set = byDay.get(day);
      if (!set) byDay.set(day, (set = new Set()));
      set.add(position);
    }
  };

  for (const { events, aggregator } of [...lists].sort((a, b) => b.priority - a.priority)) {
    for (const event of events) {
      const occurrences = cleanOccurrences(event.occurrences, now);
      if (!occurrences.length) continue;
      const current = { ...event, occurrences };
      const candidates = new Set(occurrences.flatMap((o) => [...(byDay.get(dateOf(o.start)) ?? [])]));
      const match = [...candidates].find((i) => {
        const other = result[i]!;
        // An organizer that lists two items on one day means two events, however alike they look.
        const sameSource = !aggregator && other.sources.some((s) => s.id === current.sources[0]!.id);
        return !sameSource && sameEvent(other, current);
      });
      if (match === undefined) {
        index(current, result.push(current) - 1);
      } else {
        result[match] = combine(result[match]!, current, now);
        index(result[match], match);
      }
    }
  }
  return result.sort(byDate);
}
