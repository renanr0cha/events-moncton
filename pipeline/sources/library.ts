import ICAL from "ical.js";
import type { Occurrence, RawEvent, Source } from "../types.ts";
import { agesIn, categorize, isFamily, languagesIn, parsePrice, registrationIn } from "../lib/classify.ts";
import { REPEAT_HORIZON_DAYS } from "../lib/normalize.ts";
import { addDays, dateOf, instantToLocalIso, localIso, today } from "../lib/time.ts";
import { plain } from "../lib/text.ts";

const PAGE = "https://monctonpubliclibrary.ca/activities/";
/** The two public calendars the library embeds on its activities page. */
const CALENDARS = [
  { id: "qh7d230tkph8p5qpn59ooh4dt0@group.calendar.google.com", audience: "adults" },
  { id: "0ugr5tbr6qabd6cra85fq9tgq4@group.calendar.google.com", audience: "children" },
] as const;

const CLOSED = /\b(closed|closure|ferm[ée]e?|holiday hours|no program)\b/i;

function toIso(time: ICAL.Time): string {
  if (time.isDate) return time.toString().slice(0, 10);
  const zone = time.zone?.tzid;
  // Halifax and Moncton keep the same time, and floating times are local by definition.
  if (zone === "floating" || zone === "America/Halifax" || zone === "America/Moncton") {
    return localIso(time.toString().slice(0, 10), time.hour, time.minute);
  }
  return instantToLocalIso(time.toJSDate());
}

export function parseLibraryIcs(ics: string, audience: "adults" | "children", now: Date): RawEvent[] {
  const root = new ICAL.Component(ICAL.parse(ics) as [string, unknown[], unknown[]]);
  for (const zone of root.getAllSubcomponents("vtimezone")) {
    ICAL.TimezoneService.register(new ICAL.Timezone(zone));
  }
  const from = today(now);
  const until = addDays(from, REPEAT_HORIZON_DAYS);
  const masters: ICAL.Event[] = [];
  const changes = new Map<string, ICAL.Component[]>();
  for (const component of root.getAllSubcomponents("vevent")) {
    if (component.getFirstPropertyValue("recurrence-id")) {
      const uid = String(component.getFirstPropertyValue("uid"));
      changes.set(uid, [...(changes.get(uid) ?? []), component]);
    } else {
      masters.push(new ICAL.Event(component));
    }
  }

  const events: RawEvent[] = [];
  /** In iCalendar the end of a whole-day event is the day after its last day. */
  const range = (start: ICAL.Time, end: ICAL.Time | null): Occurrence => {
    if (!start.isDate) return { start: toIso(start), end: end ? toIso(end) : undefined };
    return { start: toIso(start), end: end ? addDays(toIso(end), -1) : undefined, allDay: true };
  };
  const add = (event: ICAL.Event, occurrences: Occurrence[]) => {
    const title = plain(event.summary ?? "").replace(/\n/g, " ");
    if (!title || !occurrences.length || CLOSED.test(title)) return;
    const details = plain(event.description ?? "").replace(/\n/g, " ");
    const text = `${title}. ${details}`;
    events.push({
      title,
      occurrences,
      venue: "Moncton Public Library",
      city: "Moncton",
      // Policy 1085 of the New Brunswick Public Library Service: programs are free, with rare exceptions.
      price: parsePrice(/\$/.test(details) ? details : "free"),
      languages: languagesIn(title) ?? languagesIn(details),
      ages: agesIn(text),
      registration: registrationIn(text),
      family: audience === "children" || isFamily(title),
      category: categorize(title),
      status: String(event.component.getFirstPropertyValue("status")) === "CANCELLED" ? "cancelled" : undefined,
      url: PAGE,
    });
  };

  for (const event of masters) {
    if (!event.startDate) continue;
    if (!event.isRecurring()) {
      const only = range(event.startDate, event.endDate);
      if (dateOf(only.end ?? only.start) >= from) add(event, [only]);
      continue;
    }
    const overrides = changes.get(event.uid) ?? [];
    for (const change of overrides) event.relateException(change);
    const regular: Occurrence[] = [];
    const iterator = event.iterator();
    for (let next = iterator.next(), n = 0; next && n < 6000; next = iterator.next(), n++) {
      const date = next.toString().slice(0, 10);
      if (date > until) break;
      if (date < from) continue;
      const details = event.getOccurrenceDetails(next);
      const occurrence = range(details.startDate, details.endDate);
      if (details.item === event || details.item.summary === event.summary) {
        if (String(details.item.component.getFirstPropertyValue("status")) !== "CANCELLED") regular.push(occurrence);
      } else {
        add(details.item, [occurrence]);
      }
    }
    add(event, regular);
  }
  return events;
}

export const library: Source = {
  id: "library",
  name: { en: "Moncton Public Library", fr: "Bibliothèque publique de Moncton" },
  homepage: PAGE,
  method: { en: "Public calendar feeds (iCalendar)", fr: "Flux de calendrier publics (iCalendar)" },
  gate: { type: "open" },
  storage: "repo",
  priority: 80,
  organizer: { name: { en: "Moncton Public Library", fr: "Bibliothèque publique de Moncton" }, url: "https://monctonpubliclibrary.ca/" },
  async fetch({ http, now }) {
    const events: RawEvent[] = [];
    for (const { id, audience } of CALENDARS) {
      // The public iCal address exists for calendar programs to subscribe to, so it is used as one
      // does: once a day, whole. (robots.txt on that host is about crawling its web pages.)
      const url = `https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics`;
      events.push(...parseLibraryIcs(await http.text(url, { api: true }), audience, now));
    }
    return events;
  },
};
