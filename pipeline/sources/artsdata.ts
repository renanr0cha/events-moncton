import type { FetchContext, RawEvent, Source } from "../types.ts";
import { categorize } from "../lib/classify.ts";
import { plain } from "../lib/text.ts";
import { addDays, today } from "../lib/time.ts";

const ENDPOINT = "https://query.artsdata.ca/query";

/**
 * Artsdata is a public knowledge graph of performing arts events. Contributors agree to CC0 or
 * another open licence. One query covers venues that would otherwise each need a scraper.
 */
export function buildQuery(from: string, until: string): string {
  return `PREFIX schema: <http://schema.org/>
SELECT ?event ?graph
  (SAMPLE(?start_) AS ?start) (SAMPLE(?end_) AS ?end) (SAMPLE(?status_) AS ?status)
  (SAMPLE(?nameEn_) AS ?nameEn) (SAMPLE(?nameFr_) AS ?nameFr) (SAMPLE(?name_) AS ?name)
  (SAMPLE(?place_) AS ?place) (SAMPLE(?placeFr_) AS ?placeFr) (SAMPLE(?street_) AS ?street)
  (SAMPLE(?city_) AS ?city) (SAMPLE(?region_) AS ?region) (SAMPLE(?url_) AS ?url)
  (SAMPLE(?about_) AS ?about)
WHERE {
  GRAPH ?graph {
    ?event a schema:Event ; schema:startDate ?start_ ; schema:name ?name_ ; schema:location ?where .
  }
  ?where schema:address ?address .
  ?address schema:addressLocality ?city_ .
  FILTER(REGEX(STR(?city_), "^(moncton|dieppe|riverview)$", "i"))
  FILTER(STR(?start_) >= "${from}" && STR(?start_) < "${until}")
  OPTIONAL { ?address schema:addressRegion ?region_ }
  OPTIONAL { ?address schema:streetAddress ?street_ }
  OPTIONAL { ?where schema:name ?place_ . FILTER(LANG(?place_) != "fr") }
  OPTIONAL { ?where schema:name ?placeFr_ . FILTER(LANG(?placeFr_) = "fr") }
  OPTIONAL { ?event schema:name ?nameEn_ . FILTER(LANG(?nameEn_) = "en") }
  OPTIONAL { ?event schema:name ?nameFr_ . FILTER(LANG(?nameFr_) = "fr") }
  OPTIONAL { ?event schema:endDate ?end_ }
  OPTIONAL { ?event schema:eventStatus ?status_ }
  OPTIONAL { ?event schema:url ?url_ }
  OPTIONAL { ?event schema:description ?about_ }
}
GROUP BY ?event ?graph
LIMIT 1500`;
}

type Row = Record<string, { value: string } | undefined>;
export interface SparqlResult {
  results: { bindings: Row[] };
}

const WORDLESS = /ballet|dans(e|ce)|cirqu|circus|instrumental|orch?estr|symphon|jazz|pian/i;
const OUTSIDE = /ontario|qu[eé]bec|nova scotia|nouvelle-|alberta|manitoba|\b(on|qc|ns|ab|bc|mb|sk|pe|nl)\b/i;

export function parseArtsdata(data: SparqlResult): RawEvent[] {
  return data.results.bindings.flatMap((row): RawEvent[] => {
    const v = (key: string) => row[key]?.value.trim() || undefined;
    const title = v("nameEn") ?? v("name") ?? v("nameFr");
    const start = v("start");
    const id = v("event");
    if (!title || !start || !id || OUTSIDE.test(v("region") ?? "")) return [];
    const graph = v("graph") ?? "";
    const francophone = graph.includes("scenesfrancophones");
    const official = v("url");
    const page = `https://kg.artsdata.ca/entity?uri=${encodeURIComponent(id)}`;
    const url = official?.startsWith("http") ? official : page;
    const status = v("status") ?? "";
    const about = plain(v("about") ?? "").slice(0, 800);
    return [
      {
        title,
        titleFr: v("nameFr") ?? (francophone ? title : undefined),
        // endDate repeats the start date for one-evening shows, which says nothing about the hour.
        occurrences: [{ start, end: v("end") }],
        venue: v("place") ?? v("placeFr"),
        venueFr: v("placeFr"),
        address: v("street"),
        city: v("city"),
        // Listed for a French-speaking audience, which only says something when there are words.
        languages: francophone && !WORDLESS.test(`${title} ${about}`) ? ["fr"] : undefined,
        status: /cancel/i.test(status) ? "cancelled" : /postpon/i.test(status) ? "postponed" : undefined,
        category: categorize(title, about, "stage"),
        hints: about.slice(0, 200),
        url,
        sourceUrl: graph.endsWith("/core") ? page : url,
      },
    ];
  });
}

export const artsdata: Source = {
  id: "artsdata",
  name: { en: "Artsdata", fr: "Artsdata" },
  homepage: "https://www.artsdata.ca/",
  method: { en: "Open data query (SPARQL)", fr: "Requête de données ouvertes (SPARQL)" },
  gate: { type: "open" },
  storage: "repo",
  priority: 50,
  aggregator: true,
  async fetch({ http, now }: FetchContext) {
    const from = today(now);
    const data = await http.json<SparqlResult>(ENDPOINT, {
      method: "POST",
      headers: {
        Accept: "application/sparql-results+json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ query: buildQuery(from, addDays(from, 370)) }).toString(),
    });
    return parseArtsdata(data);
  },
};
