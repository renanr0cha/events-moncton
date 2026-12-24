import { describe, expect, it } from "vitest";
import { finish } from "../pipeline/lib/normalize.ts";
import { artsdata, parseArtsdata, type SparqlResult } from "../pipeline/sources/artsdata.ts";
import { capitol, parseCapitolList, parseCapitolShow } from "../pipeline/sources/capitol.ts";
import { parseDieppe } from "../pipeline/sources/city-of-dieppe.ts";
import { parseMonctonList } from "../pipeline/sources/city-of-moncton.ts";
import { parseCommunityFile } from "../pipeline/sources/community.ts";
import { parseMarket } from "../pipeline/sources/dieppe-market.ts";
import { parseTribe, type TribeResponse } from "../pipeline/sources/downtown.ts";
import { parseLibraryIcs } from "../pipeline/sources/library.ts";
import { parseRedditListing, reddit, type RedditListing } from "../pipeline/sources/reddit.ts";
import { parseRiverviewArts } from "../pipeline/sources/riverview-arts.ts";
import { parseTicketmaster, type TicketmasterResponse } from "../pipeline/sources/ticketmaster.ts";
import { mergeSources } from "../pipeline/lib/merge.ts";
import { context, fakeHttp, fixture, jsonFixture, NOW } from "./helpers.ts";

const starts = (e?: { occurrences: { start: string }[] }) => e?.occurrences.map((o) => o.start);

describe("Artsdata", () => {
  it("reads events, joins its own duplicates and finds French titles", () => {
    const raws = parseArtsdata(jsonFixture<SparqlResult>("artsdata.json"));
    const list = mergeSources([{ priority: 1, aggregator: true, events: finish(artsdata, raws, NOW) }], NOW);
    const yamato = list.filter((e) => /yamato/i.test(e.title));
    expect(yamato).toHaveLength(1);
    expect(starts(yamato[0])).toEqual(["2027-01-26T19:00:00-04:00"]);
    expect(yamato[0]!.venue).toMatchObject({ name: "Capitol Theatre", nameFr: "Théâtre Capitol", municipality: "moncton" });
    const toutCa = list.find((e) => /tout ça/i.test(e.title));
    expect(toutCa?.languages).toEqual(["fr"]);
    expect(toutCa?.occurrences).toHaveLength(2);
    expect(list.some((e) => e.titleFr)).toBe(true);
    for (const e of list) expect(e.url).toMatch(/^https:\/\//);
  });
});

describe("Capitol Theatre", () => {
  it("lists shows with their labels and the other pages", () => {
    const { links, pages } = parseCapitolList(fixture("capitol-list.html"));
    expect([...links][0]).toEqual([
      "https://capitol.nb.ca/en/tickets-events/dufflebag-theatre-2026",
      "Dufflebag Theatre - The Three Musketeers",
    ]);
    expect(links.size).toBe(3);
    expect(pages).toHaveLength(2);
  });

  it("reads one event per performance and does not call pay-what-you-will free", () => {
    const [show] = parseCapitolShow(fixture("capitol-show.html"), "Dufflebag Theatre - The Three Musketeers");
    expect(show).toMatchObject({
      title: "Dufflebag Theatre: The Three Musketeers",
      venue: "Capitol Theatre",
      price: { free: false, min: 10 },
      url: "https://capitol.nb.ca/en/tickets-events/dufflebag-theatre-2026",
    });
  });

  it("fails when many show pages fail, instead of returning a short list", async () => {
    const http = fakeHttp({ "https://capitol.nb.ca/en/tickets-events": fixture("capitol-list.html"), "https://capitol.nb.ca/en/tickets-events/dufflebag": fixture("capitol-show.html") });
    const failing = { ...http, text: async (url: string) => (/art-opening|universite/.test(url) ? Promise.reject(new Error("500")) : http.text(url)) };
    await expect(capitol.fetch(context(failing))).rejects.toThrow("2 of 3 show pages failed");
  });
});

describe("Downtown Moncton", () => {
  it("reads the calendar API", () => {
    const events = finish({ id: "downtown" }, parseTribe(jsonFixture<TribeResponse>("downtown.json")), NOW);
    expect(events).toHaveLength(4);
    const nye = events.find((e) => /New Year/.test(e.title));
    expect(nye?.title).toBe("New Year’s Eve Family Fun Fest");
    expect(nye?.family).toBe(true);
    const hubcap = events.find((e) => /HubCap/.test(e.title));
    expect(hubcap?.occurrences).toEqual([{ start: "2027-01-20", end: "2027-01-30", allDay: true }]);
    expect(hubcap?.category).toBe("comedy");
  });
});

describe("Riverview Arts Centre", () => {
  it("reads hand-written dates, one row per show", () => {
    const events = finish({ id: "r" }, parseRiverviewArts(fixture("riverview-arts.html")), NOW);
    expect(events.map((e) => e.title)).toEqual(["Banff Mountain Film Festival", "Outlaws Tribute", "Disney’s Frozen The Musical"]);
    expect(starts(events[2])).toEqual(["2027-04-15T19:00:00-03:00", "2027-04-16T19:00:00-03:00", "2027-04-18T13:00:00-03:00"]);
    expect(events[2]!.price).toEqual({ free: false, min: 25 });
    expect(events[1]!.url).toBe("https://riverviewartscentre.tuxedobillet.com/main/outlaws");
    expect(events[0]!.venue.municipality).toBe("riverview");
  });
});

describe("Moncton Public Library", () => {
  const events = finish({ id: "library" }, parseLibraryIcs(fixture("library.ics"), "adults", NOW), NOW);
  const find = (t: string, status?: string) => events.find((e) => e.title === t && e.status === status);

  it("repeats weekly programs, minus skipped dates, for two months", () => {
    const chess = find("Moncton Chess Club");
    expect(starts(chess)?.slice(0, 4)).toEqual([
      "2027-01-04T17:30:00-04:00",
      "2027-01-11T18:00:00-04:00", // moved by half an hour
      "2027-01-25T17:30:00-04:00", // the 18th is cancelled
      "2027-02-01T17:30:00-04:00",
    ]);
    expect(starts(chess)?.at(-1)?.slice(0, 10)).toBe("2027-02-15");
    expect(chess).toMatchObject({ ages: "13+", languages: ["en"], registration: "none", price: { free: true } });
  });

  it("keeps a cancelled date as cancelled", () => {
    expect(starts(find("Moncton Chess Club", "cancelled"))).toEqual(["2027-01-18T17:30:00-04:00"]);
  });

  it("reads UTC times, ages, languages and registration", () => {
    expect(find("Printing on Paper Bags")).toMatchObject({
      occurrences: [{ start: "2027-01-16T15:00:00-04:00", end: "2027-01-16T16:30:00-04:00" }],
      ages: "8–12",
      languages: ["en", "fr"],
      registration: "required",
    });
  });

  it("ends a whole-day event on its last day, and leaves out closures and the past", () => {
    expect(find("Art Exhibit")?.occurrences).toEqual([{ start: "2027-01-02", end: "2027-01-03", allDay: true }]);
    expect(events.some((e) => /closed|years ago/i.test(e.title))).toBe(false);
  });
});

describe("Dieppe Market", () => {
  const events = finish({ id: "m" }, parseMarket(fixture("dieppe-market-en.html"), fixture("dieppe-market-fr.html"), NOW), NOW);
  it("keeps 8 a.m. in winter for a weekly market first saved in summer", () => {
    const saturday = events.find((e) => e.title === "Saturday Market");
    expect(starts(saturday)?.[0]).toBe("2026-12-26T08:00:00-04:00");
    expect(saturday).toMatchObject({ titleFr: "Marché du samedi", category: "market" });
  });
  it("stops when the repeat stops", () => {
    expect(starts(events.find((e) => /Friday/.test(e.title)))).toEqual(["2026-12-25T11:00:00-04:00", "2027-01-01T11:00:00-04:00", "2027-01-08T11:00:00-04:00"]);
  });
});

describe("City of Dieppe", () => {
  it("pairs English and French titles", () => {
    const events = parseDieppe(fixture("city-of-dieppe-en.html"), fixture("city-of-dieppe-fr.html"));
    expect(events[0]).toMatchObject({ title: "Fun on Ice", titleFr: "Plaisirs sur glace", occurrences: [{ start: "2026-12-25T18:30:00-04:00" }] });
    expect(events).toHaveLength(5);
  });
});

describe("City of Moncton (off until the City agrees)", () => {
  it("reads dates, ranges and daily events", () => {
    const events = finish({ id: "c" }, parseMonctonList(fixture("city-of-moncton.html"), NOW), NOW);
    expect(events.find((e) => e.title === "Example Expo")).toMatchObject({ occurrences: [{ start: "2027-01-16", end: "2027-01-17", allDay: true }], family: true });
    expect(events.find((e) => e.title === "Example Lights")?.occurrences).toEqual([{ start: "2026-12-23", end: "2027-01-03", allDay: true }]);
    expect(starts(events.find((e) => e.title === "Example Concert"))).toEqual(["2027-07-22T17:30:00-03:00"]);
  });
});

describe("Ticketmaster", () => {
  it("reads events near Moncton, skips unknown dates and other towns", () => {
    const events = finish({ id: "t" }, parseTicketmaster(jsonFixture<TicketmasterResponse>("ticketmaster.json")), NOW);
    expect(events.map((e) => e.title)).toEqual(["Moncton Wildcats vs. Example Team", "Example Comedy Night"]);
    expect(events[0]).toMatchObject({ category: "sports", price: { min: 18.5, max: 39 }, venue: { name: "Avenir Centre" } });
    expect(events[1]).toMatchObject({ status: "cancelled", category: "comedy", venue: { name: "Molson Canadian Centre" } });
  });
});

describe("Reddit", () => {
  it("picks the monthly post only, and credits its author with a link", () => {
    const events = parseRedditListing(jsonFixture<RedditListing>("reddit-listing.json"), new Date("2027-01-12T12:00:00Z"));
    expect(events).toHaveLength(5);
    for (const e of events) {
      expect(e.credit).toBe("u/example_poster");
      expect(e.sourceUrl).toBe("https://www.reddit.com/r/moncton/comments/abc123/whats_happening/");
    }
  });

  it("goes through the official API with a token", async () => {
    const http = fakeHttp({
      "https://www.reddit.com/api/v1/access_token": JSON.stringify({ access_token: "test-token" }),
      "https://oauth.reddit.com/r/moncton/search": fixture("reddit-listing.json"),
    });
    const env = { REDDIT_CLIENT_ID: "test-id", REDDIT_CLIENT_SECRET: "test-secret", REDDIT_USER_AGENT: "test" };
    await reddit.fetch({ ...context(http, env), now: new Date("2027-01-12T12:00:00Z") });
    expect(http.calls).toHaveLength(2);
  });
});

describe("Community table", () => {
  const file = (head: string) => `---\n${head}\n---\n\n${fixture("table-current.md")}`;
  const good = "title: What's Happening in Greater Moncton - January 15-31, 2027\nauthor: Example Person\nlink: https://example.org/post\npermission: yes";
  it("reads a pasted table", () => {
    expect(parseCommunityFile(file(good), "2027-01.md")).toHaveLength(5);
  });
  it("needs the author's permission and a link", () => {
    expect(() => parseCommunityFile(file(good.replace("permission: yes", "permission: asked")), "a.md")).toThrow("permission: yes");
    expect(() => parseCommunityFile(file(good.replace(/link: .*/, "")), "a.md")).toThrow("link");
    expect(() => parseCommunityFile(`---\n${good}\n---\nno table`, "a.md")).toThrow("no table");
  });
});
