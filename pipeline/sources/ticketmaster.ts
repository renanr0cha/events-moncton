import type { Category, RawEvent, Source } from "../types.ts";

/** Fields used from the Discovery API v2. */
export interface TicketmasterResponse {
  _embedded?: { events: TicketmasterEvent[] };
  page?: { totalPages: number; number: number };
}
interface TicketmasterEvent {
  id: string;
  name: string;
  url: string;
  dates: {
    start: { localDate: string; localTime?: string; dateTBA?: boolean; dateTBD?: boolean; timeTBA?: boolean; noSpecificTime?: boolean };
    end?: { localDate?: string };
    status?: { code?: string };
  };
  priceRanges?: { min?: number; max?: number; currency?: string }[];
  classifications?: { primary?: boolean; family?: boolean; segment?: { name?: string }; genre?: { name?: string } }[];
  _embedded?: { venues?: { name?: string; city?: { name?: string }; address?: { line1?: string } }[] };
}

const SEGMENTS: Record<string, Category> = { Music: "music", Sports: "sports", "Arts & Theatre": "stage" };

export function parseTicketmaster(data: TicketmasterResponse): RawEvent[] {
  return (data._embedded?.events ?? []).flatMap((e): RawEvent[] => {
    const { start, status, end } = e.dates;
    if (!start?.localDate || start.dateTBA || start.dateTBD) return [];
    const venue = e._embedded?.venues?.[0];
    const kind = e.classifications?.find((c) => c.primary) ?? e.classifications?.[0];
    const range = e.priceRanges?.find((p) => !p.currency || p.currency === "CAD");
    const timed = start.localTime && !start.timeTBA && !start.noSpecificTime;
    const genre = kind?.genre?.name ?? "";
    return [
      {
        title: e.name,
        occurrences: [
          timed ? { start: `${start.localDate}T${start.localTime}` } : { start: start.localDate, end: end?.localDate, allDay: true },
        ],
        venue: venue?.name,
        address: venue?.address?.line1,
        city: venue?.city?.name,
        category: /comedy/i.test(genre) ? "comedy" : SEGMENTS[kind?.segment?.name ?? ""],
        family: kind?.family === true || undefined,
        price: range?.min === undefined ? undefined : { free: range.max === 0, min: range.min, max: range.max },
        status: status?.code === "cancelled" || status?.code === "canceled" ? "cancelled" : status?.code === "postponed" ? "postponed" : undefined,
        hints: genre,
        url: e.url,
      },
    ];
  });
}

/** Covers the Avenir Centre, Wildcats home games and Casino NB, whose own sites do not allow reuse. */
export const ticketmaster: Source = {
  id: "ticketmaster",
  name: { en: "Ticketmaster", fr: "Ticketmaster" },
  homepage: "https://www.ticketmaster.ca/",
  method: { en: "Official Discovery API", fr: "API officielle Discovery" },
  gate: { type: "key", env: ["TICKETMASTER_API_KEY"] },
  // Their terms allow keeping content for "reasonable periods" only, so not in git history.
  storage: "cache",
  priority: 95,
  async fetch({ http, env }) {
    const events: RawEvent[] = [];
    for (let page = 0, pages = 1; page < pages && page < 5; page++) {
      const query = new URLSearchParams({
        apikey: env.TICKETMASTER_API_KEY!,
        latlong: "46.0878,-64.7782",
        radius: "20",
        unit: "km",
        countryCode: "CA",
        locale: "*",
        sort: "date,asc",
        size: "100",
        page: String(page),
      });
      const data = await http.json<TicketmasterResponse>(`https://app.ticketmaster.com/discovery/v2/events.json?${query}`, { api: true });
      events.push(...parseTicketmaster(data));
      pages = data.page?.totalPages ?? 1;
    }
    return events;
  },
};
