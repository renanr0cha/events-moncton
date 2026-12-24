import { readFileSync } from "node:fs";
import { join } from "node:path";
import ICAL from "ical.js";
import { describe, expect, it, vi } from "vitest";
import type { EventRecord } from "../pipeline/types.ts";
import { clock, describe as sentence, dayMonth, placeLine, priceText, timeRange, titleLang } from "../src/lib/format.ts";
import { fold, googleUrl, toIcs } from "../src/lib/ics.ts";
import { eventGraph, listGraph } from "../src/lib/jsonld.ts";
import { GET as robots } from "../src/pages/robots.txt.ts";
import { level, LEVELS, tidePath } from "../src/lib/tide.ts";

vi.stubEnv("SITE", "https://site.example");

const event: EventRecord = {
  id: "abc123def456",
  title: "Soirée; contes, légendes",
  occurrences: [
    { start: "2027-01-15T19:30:00-04:00", end: "2027-01-15T21:00:00-04:00" },
    { start: "2027-07-01", end: "2027-07-03", allDay: true },
  ],
  venue: { name: "Capitol Theatre", nameFr: "Théâtre Capitol", address: "811 Main Street", municipality: "moncton" },
  category: "stage",
  family: false,
  price: { free: false, min: 20, max: 35.5 },
  languages: ["fr"],
  url: "https://example.org/show?a=1&b=2",
  sources: [{ id: "capitol", url: "https://example.org/show" }],
};
const nb = (text: string) => text.replaceAll("\u00a0", " ");

describe("dates and prices in both languages", () => {
  it("times", () => {
    expect(nb(clock("2027-01-15T19:30:00-04:00", "en"))).toBe("7:30 p.m.");
    expect(nb(clock("2027-01-15T19:30:00-04:00", "fr"))).toBe("19 h 30");
    expect(nb(clock("2027-01-15T12:00:00-04:00", "en"))).toBe("noon");
    expect(nb(timeRange(event.occurrences[0]!, "fr"))).toBe("19 h 30 à 21 h");
  });
  it("the first of the month", () => {
    expect(dayMonth("2027-07-01", "fr")).toBe("1er juillet");
    expect(dayMonth("2027-07-21", "fr")).toBe("21 juillet");
    expect(dayMonth("2027-07-01", "en")).toBe("July 1");
  });
  it("prices", () => {
    expect(nb(priceText(event.price, "en"))).toBe("$20 to $35.50");
    expect(nb(priceText(event.price, "fr"))).toBe("De 20 $ à 35,50 $");
    expect(priceText({ free: true }, "fr")).toBe("Gratuit");
    expect(nb(priceText({ free: false, min: 0, max: 10 }, "en"))).toBe("Free to $10");
  });
  it("places and title language", () => {
    expect(placeLine(event, "fr")).toBe("Théâtre Capitol, Moncton");
    expect(placeLine({ ...event, venue: { name: "Dieppe Market", municipality: "dieppe" } }, "en")).toBe("Dieppe Market");
    expect(titleLang(event, "en")).toBe("fr");
    expect(titleLang(event, "fr")).toBeUndefined();
  });
  it("writes a description from the facts", () => {
    expect(nb(sentence(event, "en"))).toBe(
      "Theatre and dance: Soirée; contes, légendes. Capitol Theatre, Moncton. Friday, January 15, 2027, 7:30 p.m. to 9 p.m. 1 more date. $20 to $35.50. Language: French.",
    );
  });
});

describe("calendar files", () => {
  const ics = toIcs([event], { lang: "fr", name: "Événements Moncton", stamp: "2026-12-23T12:00:00Z", page: () => "https://site.example/e/" });

  it("can be read back by a calendar library", () => {
    const events = new ICAL.Component(ICAL.parse(ics)).getAllSubcomponents("vevent").map((c) => new ICAL.Event(c));
    expect(events).toHaveLength(2);
    expect(events[0]!.summary).toBe("Soirée; contes, légendes");
    expect(events[0]!.startDate.toJSDate().toISOString()).toBe("2027-01-15T23:30:00.000Z");
    expect(events[0]!.location).toBe("Théâtre Capitol, Moncton, 811 Main Street");
    expect(events[1]!.startDate.isDate).toBe(true);
    // The end of a whole-day event is the day after its last day.
    expect(events[1]!.endDate.toString()).toBe("2027-07-04");
    expect(new Set(events.map((e) => e.uid)).size).toBe(2);
  });
  it("keeps every line under 75 bytes without cutting a letter", () => {
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(fold("é".repeat(80)).replaceAll("\r\n ", "")).toBe("é".repeat(80));
  });
  it("marks cancelled events", () => {
    const off = toIcs([{ ...event, status: "cancelled" }], { lang: "en", name: "x", stamp: "2026-12-23T12:00:00Z", page: () => "" });
    expect(off).toContain("STATUS:CANCELLED");
    expect(off).toContain("SUMMARY:Cancelled: ");
  });
  it("builds a Google Calendar link", () => {
    expect(new URL(googleUrl(event, "en", "https://site.example/")).searchParams.get("dates")).toBe("20270115T233000Z/20270116T010000Z");
  });
});

describe("search engine data", () => {
  type Nodes = Record<string, unknown>[];
  const nodes = (over: Partial<EventRecord> = {}, lang: "en" | "fr" = "en") => (eventGraph({ ...event, ...over }, lang, "https://site.example/e/") as { "@graph": Nodes })["@graph"];

  it("has one event for each date, as Google asks", () => {
    const [first, second, crumbs] = nodes();
    expect(first).toMatchObject({
      "@type": "Event",
      name: event.title,
      startDate: "2027-01-15T19:30:00-04:00",
      endDate: "2027-01-15T21:00:00-04:00",
      eventStatus: "https://schema.org/EventScheduled",
      offers: { "@type": "Offer", price: 20, priceCurrency: "CAD", url: event.url },
      location: { "@type": "Place", name: "Capitol Theatre", address: { "@type": "PostalAddress", streetAddress: "811 Main Street", addressLocality: "Moncton", addressRegion: "NB", addressCountry: "CA" } },
    });
    // No time is known, so there is none.
    expect(second).toMatchObject({ startDate: "2027-07-01", endDate: "2027-07-03" });
    expect(crumbs).toMatchObject({ "@type": "BreadcrumbList" });
  });
  it("tells about the event and not about its date and place, which have their own fields", () => {
    expect(nb(String(nodes()[0]!.description))).toBe("Theatre and dance: Soirée; contes, légendes. Language: French. $20 to $35.50.");
    expect(nb(String(nodes({}, "fr")[0]!.description))).toBe("Théâtre et danse : Soirée; contes, légendes. Langue : français. De 20 $ à 35,50 $.");
  });
  it("says what is cancelled, sold out or free, and leaves out what is not known", () => {
    expect(nodes({ status: "cancelled" })[0]).toMatchObject({ eventStatus: "https://schema.org/EventCancelled", startDate: "2027-01-15T19:30:00-04:00" });
    expect(nodes({ registration: "soldout" })[0]).toMatchObject({ offers: { availability: "https://schema.org/SoldOut" } });
    expect(nodes({ price: { free: true } })[0]).toMatchObject({ isAccessibleForFree: true, offers: { price: 0 } });
    const [bare] = nodes({ price: undefined, venue: { name: "", municipality: "dieppe" } });
    expect(bare).not.toHaveProperty("offers");
    expect(bare).not.toHaveProperty("organizer");
    expect(bare!.location).not.toHaveProperty("name");
  });
  it("names the organizer when the source is the organizer", () => {
    expect(nodes({ sources: [{ id: "library", url: "https://example.org" }] }, "fr")[0]).toMatchObject({ organizer: { "@type": "Organization", name: "Bibliothèque publique de Moncton" } });
  });
  it("points from a list to the pages of its events, once each", () => {
    const [page] = (listGraph("Comedy", "https://site.example/comedy/", [event, event], "en") as { "@graph": Nodes })["@graph"];
    expect(page).toMatchObject({ "@type": "CollectionPage", mainEntity: { "@type": "ItemList", numberOfItems: 1, itemListElement: [{ position: 1, url: expect.stringMatching(/^https:.*\/event\/soiree-contes-legendes-def456\/$/) as string }] } });
  });
});

describe("robots.txt", () => {
  it("lets everybody in and names the sitemap", async () => {
    const text = await ((await robots({} as never)) as Response).text();
    expect(text).toMatch(/^User-agent: \*\nAllow: \/\n/);
    expect(text).not.toMatch(/disallow|noindex/i);
    for (const name of ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "Googlebot", "bingbot"]) expect(text).toContain(`User-agent: ${name}\n`);
    expect(text).toContain("Sitemap: https://site.example/sitemap.xml");
  });
});

describe("what Cloudflare sends", () => {
  const rules = readFileSync(join(import.meta.dirname, "../public/_headers"), "utf8");
  it("keeps to the limits, and replaces instead of joining the cache rule", () => {
    for (const line of rules.split("\n")) expect(line.length).toBeLessThan(2000);
    const blocks = rules.split(/\n(?=\S)/).filter((b) => /Cache-Control:/.test(b));
    expect(blocks).toHaveLength(4);
    for (const block of blocks.filter((b) => !b.startsWith("/*\n"))) expect(block).toMatch(/! Cache-Control\n/);
  });
  it("lets scripts in from this site and from Web Analytics only", () => {
    // By host: the copy that Cloudflare adds itself is at beacon.min.js/v<hash>, and a path would block it.
    expect(/script-src ([^;]+);/.exec(rules)?.[1]).toBe("'self' https://static.cloudflareinsights.com");
    expect(/connect-src ([^;]+);/.exec(rules)?.[1]).toBe("'self' https://cloudflareinsights.com");
  });
});

describe("tide chart", () => {
  it("is flat without events and full on the busiest day", () => {
    expect(level(0, 10)).toBe(0);
    expect(level(10, 10)).toBe(LEVELS);
    expect(level(1, 100)).toBe(2);
    expect(level(1, 1)).toBeLessThan(LEVELS);
  });
  it("draws a closed shape and an open line", () => {
    expect(tidePath([0, 3, 12], true)).toMatch(/^M0 .* Z$/);
    expect(tidePath([0, 3, 12], false)).not.toContain("Z");
  });
});
