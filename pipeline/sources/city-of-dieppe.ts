import type { RawEvent, Source } from "../types.ts";
import { localIso } from "../lib/time.ts";
import { oneLine } from "../lib/text.ts";

const LINK =
  /href="(https:\/\/calendrier-calendar\.dieppe\.ca\/[^"]*?\/detail\/(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})-[^"]*)"[^>]*>([^<]+)</g;

function read(html: string) {
  return [...html.matchAll(LINK)].map((m) => ({
    url: m[1]!,
    start: localIso(m[2]!, Number(m[3]), Number(m[4])),
    title: oneLine(m[5]!),
  }));
}

/** The home page shows the next few events of the City calendar, in the same order in both languages. */
export function parseDieppe(htmlEn: string, htmlFr: string): RawEvent[] {
  const french = read(htmlFr);
  return read(htmlEn).map((e, i) => {
    const twin = french[i]?.start === e.start ? french[i] : french.find((f) => f.start === e.start);
    return {
      title: e.title,
      titleFr: twin?.title,
      occurrences: [{ start: e.start }],
      city: "Dieppe",
      hints: twin?.title,
      url: e.url,
      sourceUrl: "https://www.dieppe.ca/en/",
    };
  });
}

export const cityOfDieppe: Source = {
  id: "city-of-dieppe",
  name: { en: "City of Dieppe", fr: "Ville de Dieppe" },
  homepage: "https://www.dieppe.ca/en/",
  method: { en: "Next events on the City home page", fr: "Prochains événements sur la page d’accueil de la Ville" },
  gate: { type: "open" },
  storage: "repo",
  priority: 85,
  mayBeEmpty: true,
  async fetch({ http }) {
    const en = await http.text("https://www.dieppe.ca/en/");
    const fr = await http.text("https://www.dieppe.ca/fr/");
    if (!en.includes("gs-feed-list-events")) throw new Error("The home page changed: no event list in it");
    return parseDieppe(en, fr);
  },
};
