import ICAL from "ical.js";
import { describe, expect, it } from "vitest";
import type { EventRecord } from "../pipeline/types.ts";
import { clock, describe as sentence, dayMonth, placeLine, priceText, timeRange, titleLang } from "../src/lib/format.ts";
import { fold, googleUrl, toIcs } from "../src/lib/ics.ts";
import { eventJsonLd } from "../src/lib/jsonld.ts";
import { level, LEVELS, tidePath } from "../src/lib/tide.ts";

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
  it("has one event for each date", () => {
    const graph = (eventJsonLd(event, "en", "https://site.example/e/") as { "@graph": Record<string, unknown>[] })["@graph"];
    expect(graph).toHaveLength(2);
    expect(graph[0]).toMatchObject({
      "@type": "Event",
      startDate: "2027-01-15T19:30:00-04:00",
      eventStatus: "https://schema.org/EventScheduled",
      offers: { lowPrice: 20, highPrice: 35.5, priceCurrency: "CAD" },
      location: { address: { addressLocality: "Moncton", addressRegion: "NB" } },
    });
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
