import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mergeSources } from "../pipeline/lib/merge.ts";
import { finish } from "../pipeline/lib/normalize.ts";
import { plain } from "../pipeline/lib/text.ts";
import { refresh, skipReason } from "../pipeline/run.ts";
import { communitySheet, parseTab, parseTabs, SHEET, tabCells, unwrapLink, type Tab } from "../pipeline/sources/community-sheet.ts";
import { fileFor, pathsIn } from "../pipeline/store.ts";
import type { RawEvent } from "../pipeline/types.ts";
import { context, fakeHttp, fixture, NOW } from "./helpers.ts";

const december: Tab = { name: "December 2026", gid: "1745584999", month: "2026-12-01" };
const march: Tab = { name: "March 2026", gid: "1", month: "2026-03-01" };
const decemberHtml = fixture("sheet-december.html");
const marchHtml = fixture("sheet-march.html");
const read = (tab: Tab, html: string, log?: (m: string) => void) => parseTab(html, tab, "r/moncton", log);
/** A month with nothing in it but the header. */
const emptyTab = decemberHtml.replace(/\n<tr><th id="1745584999R(?!0")\d+".*?<\/tr>/g, "");
const pages = (over: Record<string, string> = {}) => ({
  [SHEET]: fixture("sheet-tabs.html"),
  [`${SHEET}/sheet?headers=false&gid=1175473015`]: emptyTab,
  [`${SHEET}/sheet?headers=false&gid=1745584999`]: decemberHtml,
  ...over,
});
const folder = async () => pathsIn(await mkdtemp(join(tmpdir(), "sheet-")));

/** Enough of a CSV reader for the file Google makes: quotes around cells with commas or line breaks. */
function csv(text: string): string[][] {
  const rows: string[][] = [[]];
  for (const [, quoted, bare, stop] of text.replace(/\r/g, "").trim().matchAll(/(?:"((?:[^"]|"")*)"|([^,\n]*))(,|\n|$)/g)) {
    rows.at(-1)!.push((quoted?.replaceAll('""', '"') ?? bare ?? "").trim());
    if (stop === "\n") rows.push([]);
    if (!stop) break;
  }
  return rows;
}

describe("the community sheet", () => {
  it("finds the tabs of the day, whatever their addresses are", () => {
    expect(parseTabs(fixture("sheet-tabs.html"))).toEqual([{ name: "November 2026", gid: "1175473015", month: "2026-11-01" }, december]);
  });

  it("sees the same table as the CSV that Google makes of it", () => {
    const cells = tabCells(decemberHtml, "December 2026").map((row) => row.map((cell) => plain(cell.innerHTML)));
    expect(cells).toHaveLength(13);
    expect(cells).toEqual(csv(fixture("sheet-december.csv")).slice(1));
  });

  it("reads a month and joins what repeats", () => {
    const log: string[] = [];
    const raws = read(december, decemberHtml, (m) => log.push(m));
    expect(log).toEqual(['"December 2026": 13 rows']);
    expect(raws[2]).toMatchObject({ title: "Smokey Mountain Songbird", category: "music", url: "https://capitol.nb.ca/en/tickets-events/smokey-mountain-songbird" });
    const events = finish(communitySheet, raws, NOW);
    expect(events.map((e) => [e.title, e.venue.municipality, e.category, e.price, e.occurrences.map((o) => o.start)])).toEqual([
      ["Trivia Night O'Creek Brewing", "moncton", "community", { free: true }, ["2026-12-28T19:00:00-04:00"]],
      ["Wednesday Night Bingo", "riverview", "community", { free: false, min: 15 }, ["2026-12-30T19:00:00-04:00"]],
      ["Wednesday Night Euchre", "moncton", "community", { free: false, min: 7 }, ["2026-12-30T19:00:00-04:00"]],
    ]);
    expect(events[0]!.sources).toEqual([{ id: "community-sheet", url: `${SHEET}#gid=1745584999`, credit: "r/moncton" }]);
    expect(finish(communitySheet, raws, new Date("2026-12-01T12:00:00Z")).find((e) => /Bingo/.test(e.title))!.occurrences).toHaveLength(4);
  });

  it("reads kinds, languages, prices and notices", () => {
    const byTitle = new Map(read(march, marchHtml).map((e) => [e.title, e]));
    expect([...byTitle.keys()]).toEqual([
      "Creative march break camp",
      "Megadeth, Anthrax, Exodus",
      "Ceramics introduction workshops - Thursday PM",
      "Phil Black",
      "Alistair Ogden",
      "Rencontres travaux d'aiguilles - Knitting and crochet gatherings",
      "Coucou Passe-Partout",
      "April Wine",
      "Alan Doyle, The East Pointers",
      "Tunes and Tales: Under the same sky",
      "Ceramics introduction workshops - Tuesday PM",
      "Kids ceramics workshop",
      "Samantha Robichaud, Louise Vautour, Mary Beth Carty",
      "Moncton RV Show",
      "Gregory Charles: Une voix, dix doigts",
    ]);
    expect(byTitle.get("Creative march break camp")).toMatchObject({ category: "learning", registration: "soldout", price: { free: true } });
    expect(byTitle.get("April Wine")).toMatchObject({ status: "cancelled", price: { min: 54, max: 92 } });
    expect(byTitle.get("Coucou Passe-Partout")).toMatchObject({ category: "stage", languages: ["fr"] });
    expect(byTitle.get("Kids ceramics workshop")).toMatchObject({ registration: "required", price: { min: 138 }, occurrences: [{ start: "2026-03-11T18:00:00-03:00" }] });
    expect(byTitle.get("Moncton RV Show")).toMatchObject({ occurrences: [{ start: "2026-03-19", allDay: true }], price: undefined, url: "https://tickets.example/show?id=129&lang=en" });
    // "Low" and "Popular" are out of date within hours, and "pay what you will" is not free.
    expect(byTitle.get("Gregory Charles: Une voix, dix doigts")?.registration).toBeUndefined();
    expect(byTitle.get("Tunes and Tales: Under the same sky")!.price).toBeUndefined();
  });

  it("puts places in their own town, and leaves out towns this site is not about", () => {
    const events = finish(communitySheet, read(march, marchHtml), new Date("2026-03-01T12:00:00Z"));
    const town = (title: RegExp) => events.find((e) => title.test(e.title))?.venue.municipality;
    expect(town(/Samantha/)).toBe("riverview");
    expect(town(/Ceramics intro/)).toBe("dieppe");
    expect(town(/Megadeth/)).toBe("moncton");
    expect(town(/crochet/)).toBeUndefined();
  });

  it("says which places it does not know yet", () => {
    const log: string[] = [];
    read(december, decemberHtml.replace("Capitol Theatre", "The Brand New Hall"), (m) => log.push(m));
    expect(log.join("\n")).toContain('new place, taken to be in Moncton: "The Brand New Hall"');
  });

  it("joins a show that the theatre lists too, and keeps the theatre's link", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    const show: RawEvent = { title: "Smokey Mountain Songbird: A Tribute to Dolly Parton", occurrences: [{ start: "2026-12-04T19:30:00" }], venue: "Capitol Theatre", url: "https://capitol.nb.ca/x" };
    const list = mergeSources([{ priority: 90, events: finish({ id: "capitol" }, [show], now) }, { priority: 40, events: finish(communitySheet, read(december, decemberHtml), now) }], now);
    expect(list).toHaveLength(4);
    const joined = list.find((e) => /Songbird/.test(e.title))!;
    expect(joined).toMatchObject({ url: "https://capitol.nb.ca/x", price: { min: 57 } });
    expect(joined.sources.map((s) => s.id)).toEqual(["capitol", "community-sheet"]);
  });

  it("does not call a whole run cancelled because of one night", () => {
    const now = new Date("2026-03-01T12:00:00Z");
    const merged = (...dates: string[]) => {
      const show: RawEvent = { title: "April Wine", occurrences: dates.map((start) => ({ start })), venue: "Molson Canadian Centre", url: "https://tickets.example/" };
      return mergeSources([{ priority: 90, events: finish({ id: "x" }, [show], now) }, { priority: 40, events: finish(communitySheet, read(march, marchHtml), now) }], now).find((e) => e.title === "April Wine")!;
    };
    expect(merged("2026-03-06T19:00:00", "2026-03-07T19:00:00").status).toBeUndefined();
    expect(merged("2026-03-06T19:00:00").status).toBe("cancelled");
  });
});

describe("links from a Google sheet", () => {
  it.each([
    ["https://www.google.com/url?q=https://a.example/x?b%3D1%26c%3D2&amp;sa=D&amp;usg=0", "https://a.example/x?b=1&c=2"],
    ["https://a.example/direct", "https://a.example/direct"],
    ["https://www.google.com/url?q=javascript:alert(1)&sa=D", undefined],
    ["https://www.google.com/url?sa=D", undefined],
    ["#gid=0", undefined],
  ])("%s", (href, expected) => expect(unwrapLink(href)).toBe(expected));
});

describe("a sheet that changed", () => {
  it.each<[string, string | RegExp, string, RegExp]>([
    ["a renamed column", ">Venue<", ">Where<", /other columns than before/],
    ["a column more", '<td class="s0">Cost</td>', '<td class="s0">Cost</td><td class="s0">Ages</td>', /other columns than before/],
    ["a date in another form", "Dec 28, 2026", "28/12/2026", /date that cannot be read: "28\/12\/2026"/],
    ["a date that does not exist", "Dec 28, 2026", "Dec 32, 2026", /date that cannot be read/],
    ["last year's date", "Dec 28, 2026", "Dec 28, 2025", /date from another month/],
    ["a time in words", "7:00 PM", "after supper", /time that cannot be read/],
    ["a row without a title", />Wednesday Night Bingo</, "><", /row without an event on 2026-12-02/],
    ["no table", "<table", "<div", /without a table/],
  ])("%s stops the source", (_, from, to, message) => {
    const changed = decemberHtml.replace(from, to);
    expect(changed).not.toBe(decemberHtml);
    expect(() => read(december, changed)).toThrow(message);
  });

  it("tabs with other names, or none, stop the source", () => {
    expect(() => parseTabs(fixture("sheet-tabs.html").replace("December 2026", "Dec 1-15"))).toThrow('"Dec 1-15" is not named after a month');
    expect(() => parseTabs("<html><body>Sign in</body></html>")).toThrow("lists no tabs");
  });

  it("keeps the last good list and turns the run red", async () => {
    const paths = await folder();
    await refresh([communitySheet], context(fakeHttp(pages())), paths);
    const good = await readFile(fileFor(communitySheet, paths), "utf8");
    const changed = pages({ [`${SHEET}/sheet?headers=false&gid=1745584999`]: decemberHtml.replace(">Venue<", ">Where<") });
    const status = await refresh([communitySheet], context(fakeHttp(changed)), paths);
    expect(status.sources[0]).toMatchObject({ state: "failed", events: 3 });
    expect(status.sources[0]!.reason).toContain("other columns");
    expect(await readFile(fileFor(communitySheet, paths), "utf8")).toBe(good);
  });
});

describe("reading and switching off", () => {
  it("asks for the list of tabs and each tab once, on one host", async () => {
    const http = fakeHttp(pages());
    expect(await communitySheet.fetch(context(http))).toHaveLength(13);
    expect(http.calls).toEqual([SHEET, `${SHEET}/sheet?headers=false&gid=1175473015`, `${SHEET}/sheet?headers=false&gid=1745584999`]);
  });
  it("names the author the owner gives", async () => {
    const [first] = await communitySheet.fetch(context(fakeHttp(pages()), { COMMUNITY_SHEET_CREDIT: "u/example" }));
    expect(first!.credit).toBe("u/example");
  });
  it("runs unless it is switched off, and then leaves nothing behind", async () => {
    expect(skipReason(communitySheet, {})).toBeUndefined();
    expect(skipReason(communitySheet, { COMMUNITY_SHEET: "" })).toBeUndefined();
    const paths = await folder();
    await refresh([communitySheet], context(fakeHttp(pages())), paths);
    const http = fakeHttp(pages());
    const status = await refresh([communitySheet], context(http, { COMMUNITY_SHEET: "Off" }), paths);
    expect(status.sources[0]).toMatchObject({ state: "skipped", events: 0, reason: "Switched off with COMMUNITY_SHEET" });
    expect(http.calls).toEqual([]);
    await expect(readFile(fileFor(communitySheet, paths), "utf8")).rejects.toThrow();
  });
});
