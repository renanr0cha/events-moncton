import type { EventRecord } from "../../pipeline/types.ts";
import { isFull } from "../../pipeline/lib/normalize.ts";
import { sourceById } from "../../pipeline/sources/index.ts";
import { details, titleOf, topicName, venueOf } from "./format.ts";
import { CONTACT, LANGS, MAKER, t, type Lang } from "./i18n.ts";
import { absolute, href } from "./urls.ts";

const STATUS = { cancelled: "EventCancelled", postponed: "EventPostponed", rescheduled: "EventRescheduled" } as const;
/** Enough for a season of weekly dates without filling the page. */
const MOST = 20;

type Node = Record<string, unknown>;
export const graph = (...nodes: Node[]) => ({ "@context": "https://schema.org", "@graph": nodes });

/**
 * One Event for each date, which is what Google asks for when a show has several. Written to its
 * rules for events: nothing is made up to fill a field, so an unknown price, picture or organizer
 * is left out.
 */
export function eventNodes(event: EventRecord, lang: Lang, page: string): Node[] {
  const { price, venue } = event;
  const lowest = price?.free ? 0 : price?.min;
  const organizer = event.sources.map((s) => sourceById.get(s.id)?.organizer).find(Boolean);
  return event.occurrences.slice(0, MOST).map((o) => ({
    "@type": "Event",
    name: titleOf(event, lang),
    description: details(event, lang),
    startDate: o.start,
    ...(o.end ? { endDate: o.end } : {}),
    eventStatus: `https://schema.org/${event.status ? STATUS[event.status] : "EventScheduled"}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      ...(venue.name ? { name: venueOf(event, lang) } : {}),
      address: {
        "@type": "PostalAddress",
        ...(venue.address ? { streetAddress: venue.address } : {}),
        addressLocality: t[lang].city[venue.municipality],
        addressRegion: "NB",
        addressCountry: "CA",
      },
    },
    ...(event.languages ? { inLanguage: event.languages } : {}),
    ...(price?.free ? { isAccessibleForFree: true } : {}),
    ...(lowest !== undefined
      ? { offers: { "@type": "Offer", price: lowest, priceCurrency: "CAD", url: event.url, ...(isFull(event) ? { availability: "https://schema.org/SoldOut" } : {}) } }
      : {}),
    ...(organizer ? { organizer: { "@type": "Organization", name: organizer.name[lang], url: organizer.url } } : {}),
    url: page,
    sameAs: event.url,
  }));
}

const crumbs = (trail: [string, string][]): Node => ({
  "@type": "BreadcrumbList",
  itemListElement: trail.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
});

const home = (lang: Lang): [string, string] => [t[lang].siteName, absolute(href({ page: "home" }, lang))];

export const eventGraph = (event: EventRecord, lang: Lang, page: string) =>
  graph(
    ...eventNodes(event, lang, page),
    crumbs([home(lang), [topicName(event.category, lang), absolute(href({ page: "topic", topic: event.category }, lang))], [titleOf(event, lang), page]]),
  );

/** Google reads Event data only on the page of a single event, so a list only points there. */
const itemList = (events: EventRecord[], lang: Lang): Node => {
  const once = [...new Set(events)].slice(0, 100);
  return {
    "@type": "ItemList",
    numberOfItems: once.length,
    itemListElement: once.map((event, i) => ({ "@type": "ListItem", position: i + 1, name: titleOf(event, lang), url: absolute(href({ page: "event", event }, lang)) })),
  };
};

export const listGraph = (title: string, page: string, events: EventRecord[], lang: Lang) =>
  graph({ "@type": "CollectionPage", name: title, url: page, inLanguage: lang, mainEntity: itemList(events, lang) }, crumbs([home(lang), [title, page]]));

export function homeGraph(events: EventRecord[], lang: Lang): object {
  const [name, url] = home(lang);
  const maker = { "@id": `${MAKER.url}/#organization` };
  return graph(
    { "@type": "WebSite", name, alternateName: LANGS.filter((l) => l !== lang).map((l) => t[l].siteName), url, inLanguage: lang, description: t[lang].tagline, publisher: maker },
    { "@type": "Organization", ...maker, name: MAKER.name, url: MAKER.url, email: CONTACT },
    { "@type": "CollectionPage", name: t[lang].seo.home, url, inLanguage: lang, mainEntity: itemList(events, lang) },
  );
}
