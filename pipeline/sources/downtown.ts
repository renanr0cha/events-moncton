import type { RawEvent, Source } from "../types.ts";
import { parsePrice } from "../lib/classify.ts";
import { dateOf } from "../lib/time.ts";
import { oneLine } from "../lib/text.ts";

/** REST format of the WordPress plugin "The Events Calendar". */
export interface TribeResponse {
  events: {
    title: string;
    url: string;
    website?: string;
    start_date: string;
    end_date: string;
    all_day: boolean;
    cost?: string;
    description?: string;
    categories?: { name: string }[];
    venue?: { venue?: string; address?: string; city?: string } | unknown[];
  }[];
  next_rest_url?: string;
}

export function parseTribe(data: TribeResponse): RawEvent[] {
  return data.events.map((e) => {
    const venue = Array.isArray(e.venue) || !e.venue ? {} : (e.venue as { venue?: string; address?: string; city?: string });
    const wholeDays = e.all_day || (/ 00:00:00$/.test(e.start_date) && / 23:59:\d\d$/.test(e.end_date));
    // "Downtown" is an area. It is kept as the place, since nothing more exact is published.
    const place = oneLine(venue.venue ?? "");
    return {
      title: e.title,
      occurrences: [
        wholeDays
          ? { start: dateOf(e.start_date), end: dateOf(e.end_date), allDay: true }
          : { start: e.start_date, end: e.end_date },
      ],
      venue: place === "Downtown" ? "Downtown Moncton" : place,
      venueFr: place === "Downtown" ? "Centre-ville de Moncton" : undefined,
      address: venue.address ? oneLine(venue.address) : undefined,
      city: venue.city,
      price: parsePrice(e.cost),
      hints: (e.categories ?? []).map((c) => oneLine(c.name)).join(" "),
      url: e.website && /^https?:\/\//.test(e.website) ? e.website : e.url,
      sourceUrl: e.url,
    };
  });
}

export const downtown: Source = {
  id: "downtown",
  name: { en: "Downtown Moncton Centre-ville", fr: "Downtown Moncton Centre-ville" },
  homepage: "https://downtownmoncton.com/events/",
  method: { en: "Calendar API of the site", fr: "API du calendrier du site" },
  gate: { type: "open" },
  storage: "repo",
  priority: 60,
  mayBeEmpty: true,
  async fetch({ http }) {
    const events: RawEvent[] = [];
    let next: string | undefined = "https://downtownmoncton.com/wp-json/tribe/events/v1/events?per_page=50";
    for (let page = 0; next && page < 5; page++) {
      const data: TribeResponse = await http.json<TribeResponse>(next);
      events.push(...parseTribe(data));
      next = data.next_rest_url;
    }
    return events;
  },
};
