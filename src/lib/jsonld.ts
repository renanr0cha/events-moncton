import type { EventRecord } from "../../pipeline/types.ts";
import { describe, titleOf, venueOf } from "./format.ts";
import { t, type Lang } from "./i18n.ts";

const STATUS = { cancelled: "EventCancelled", postponed: "EventPostponed", rescheduled: "EventRescheduled" } as const;
/** Enough for a season of weekly dates without filling the page. */
const MOST = 20;

/** schema.org has no list of dates on one event that search engines read, so each date is an event. */
export function eventJsonLd(event: EventRecord, lang: Lang, page: string): object {
  const { price, venue } = event;
  const city = t[lang].city[venue.municipality];
  const all = event.occurrences.slice(0, MOST).map((o) => ({
    "@type": "Event",
    name: titleOf(event, lang),
    description: describe({ ...event, occurrences: [o] }, lang),
    startDate: o.start,
    ...(o.end ? { endDate: o.end } : {}),
    eventStatus: `https://schema.org/${event.status ? STATUS[event.status] : "EventScheduled"}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: venueOf(event, lang) || city,
      address: {
        "@type": "PostalAddress",
        ...(venue.address ? { streetAddress: venue.address } : {}),
        addressLocality: city,
        addressRegion: "NB",
        addressCountry: "CA",
      },
    },
    ...(event.languages ? { inLanguage: event.languages } : {}),
    ...(price?.free ? { isAccessibleForFree: true } : {}),
    ...(price && !price.free && price.min !== undefined
      ? { offers: { "@type": "AggregateOffer", lowPrice: price.min, ...(price.max !== undefined ? { highPrice: price.max } : {}), priceCurrency: "CAD", url: event.url } }
      : {}),
    url: page,
    sameAs: event.url,
  }));
  return { "@context": "https://schema.org", "@graph": all };
}
