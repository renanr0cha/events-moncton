import type { RawEvent, Source } from "../types.ts";
import { agesIn, categorize, languagesIn, parsePrice } from "../lib/classify.ts";
import { isEvent, jsonLd, str, type JsonLd } from "../lib/jsonld.ts";
import { oneLine, plain } from "../lib/text.ts";

const ORIGIN = "https://capitol.nb.ca";
const LIST = `${ORIGIN}/en/tickets-events`;
const MAX_PAGES = 10;

/** Each card is labelled "December 28, 2026 - Dufflebag Theatre - The Three Musketeers". */
export function parseCapitolList(html: string): { links: Map<string, string>; pages: string[] } {
  const links = new Map<string, string>();
  for (const m of html.matchAll(/href="(\/en\/tickets-events\/[^"?#]+)"[^>]*class="itemCard"[^>]*?(?:aria-label="([^"]*)")?>/g)) {
    links.set(ORIGIN + m[1], oneLine(m[2] ?? "").replace(/^[A-Z][a-z]+ \d{1,2}, \d{4}\s*-\s*/, ""));
  }
  const pages = [...html.matchAll(/href="(\/en\/tickets-events\?start=\d+)"/g)].map((m) => ORIGIN + m[1]);
  return { links, pages: [...new Set(pages)] };
}

/** "Figaro" alone says little; the card adds what the show is: "Figaro: The Barber's Return". */
function fullTitle(title: string, label = ""): string {
  const rest = label.startsWith(title) ? label.slice(title.length).replace(/^[\s\-–—:]+/, "") : "";
  return rest && !title.includes(":") ? `${title}: ${rest}` : title;
}

/** Each show page carries one schema.org Event per performance. */
export function parseCapitolShow(html: string, label?: string): RawEvent[] {
  return jsonLd(html)
    .filter(isEvent)
    .flatMap((node): RawEvent[] => {
      const title = str(node.name);
      const start = str(node.startDate);
      const url = str(node.url);
      if (!title || !start || !url) return [];
      const place = (node.location ?? {}) as JsonLd;
      const offer = ([node.offers].flat()[0] ?? {}) as JsonLd;
      const description = plain(str(node.description) ?? "");
      const amount = Number(offer.price);
      // The site publishes a price of 0 for "pay what you will", so 0 alone does not mean free.
      const price =
        amount > 0
          ? { free: false, min: amount }
          : /pay what you (will|can)|payez ce que vous/i.test(description)
            ? parsePrice(description.match(/minimum[^.]{0,60}\$\s?\d+/i)?.[0])
            : /free (admission|entry|event)|entr[ée]e (libre|gratuite)/i.test(description)
              ? { free: true }
              : undefined;
      const status = str(node.eventStatus) ?? "";
      return [
        {
          title: fullTitle(title, label),
          occurrences: [{ start, end: str(node.endDate) }],
          venue: str(place.name) ?? "Capitol Theatre",
          city: "Moncton",
          price,
          languages: languagesIn(description),
          ages: agesIn(description),
          status: /cancel/i.test(status) ? "cancelled" : /postpon/i.test(status) ? "postponed" : undefined,
          category: categorize(fullTitle(title, label), description.slice(0, 800), "stage"),
          hints: description.slice(0, 200),
          url,
        },
      ];
    });
}

export const capitol: Source = {
  id: "capitol",
  name: { en: "Capitol Theatre", fr: "Théâtre Capitol" },
  homepage: LIST,
  method: { en: "schema.org data in each show page", fr: "Données schema.org dans chaque page de spectacle" },
  gate: { type: "open" },
  storage: "repo",
  priority: 90,
  async fetch({ http, log }) {
    const first = parseCapitolList(await http.text(LIST));
    const links = new Map(first.links);
    for (const page of first.pages.slice(0, MAX_PAGES)) {
      parseCapitolList(await http.text(page)).links.forEach((label, link) => links.set(link, label));
    }
    log(`${links.size} shows`);
    const events: RawEvent[] = [];
    let failures = 0;
    for (const [link, label] of links) {
      try {
        events.push(...parseCapitolShow(await http.text(link), label));
      } catch (error) {
        failures++;
        log(`${link}: ${(error as Error).message}`);
      }
    }
    if (failures > links.size / 4) throw new Error(`${failures} of ${links.size} show pages failed`);
    return events;
  },
};
