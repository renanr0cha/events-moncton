import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { pastEvents, updateArchive } from "../pipeline/archive.ts";
import { agesIn, categorize, isFamily, languagesIn, parsePrice } from "../pipeline/lib/classify.ts";
import { createHttp, HttpError, isRefusal } from "../pipeline/lib/http.ts";
import { mergeSources } from "../pipeline/lib/merge.ts";
import { cleanOccurrences, finish } from "../pipeline/lib/normalize.ts";
import { titleSimilarity } from "../pipeline/lib/text.ts";
import { instantToLocalIso, localIso, parseIso } from "../pipeline/lib/time.ts";
import { needsAttention, refresh } from "../pipeline/run.ts";
import { fileFor, pathsIn, readJson, type Paths } from "../pipeline/store.ts";
import type { Archive, EventRecord, RawEvent, Source, SourceFile } from "../pipeline/types.ts";
import { context, fakeHttp, NOW } from "./helpers.ts";

const raw = (over: Partial<RawEvent> = {}): RawEvent => ({
  title: "Example Show",
  occurrences: [{ start: "2027-01-10T19:30:00" }],
  venue: "Capitol Theatre",
  city: "Moncton",
  url: "https://example.org/show",
  ...over,
});

describe("Moncton time", () => {
  it("handles both offsets and the change between them", () => {
    expect(localIso("2027-01-10", 19, 30)).toBe("2027-01-10T19:30:00-04:00");
    expect(localIso("2027-07-10", 19, 30)).toBe("2027-07-10T19:30:00-03:00");
    expect(localIso("2027-03-14", 1, 0)).toBe("2027-03-14T01:00:00-04:00");
    expect(localIso("2027-03-14", 4, 0)).toBe("2027-03-14T04:00:00-03:00");
    expect(instantToLocalIso(new Date("2027-01-01T03:59:00Z"))).toBe("2026-12-31T23:59:00-04:00");
  });
  it("reads what sources publish", () => {
    expect(parseIso("2026-12-26 20:00:00")).toEqual({ iso: "2026-12-26T20:00:00-04:00", allDay: false });
    expect(parseIso("2026-12-26T23:00:00Z")).toEqual({ iso: "2026-12-26T19:00:00-04:00", allDay: false });
    expect(parseIso("2026-12-26")).toEqual({ iso: "2026-12-26", allDay: true });
    expect(parseIso("soon")).toBeNull();
  });
});

describe("normalizing", () => {
  it("drops what is over and keeps what is still on", () => {
    const list = cleanOccurrences(
      [{ start: "2026-12-22T19:00:00" }, { start: "2026-12-01", end: "2026-12-24" }, { start: "2026-12-23T07:00:00" }, { start: "2029-01-01" }],
      NOW,
    );
    expect(list.map((o) => o.start)).toEqual(["2026-12-01", "2026-12-23T07:00:00-04:00"]);
  });
  it("groups performances of one show and moves notices out of the title", () => {
    const events = finish({ id: "x" }, [raw(), raw({ occurrences: [{ start: "2027-01-11T19:30:00" }] }), raw({ title: "CANCELLED - Example Show", occurrences: [{ start: "2027-01-12T19:30:00" }] }), raw({ title: "FULL-Book Club (EN)" }), raw({ title: "Jazz Night (Sold Out)" }), raw({ title: "Atelier de tapis - COMPLET" })], NOW);
    expect(events.map((e) => [e.title, e.occurrences.length, e.status, e.registration])).toEqual([
      ["Atelier de tapis", 1, undefined, "full"],
      ["Book Club", 1, undefined, "full"],
      ["Example Show", 2, undefined, undefined],
      ["Jazz Night", 1, undefined, "soldout"],
      ["Example Show", 1, "cancelled", undefined],
    ]);
  });
  it("rejects other towns, school shows and links that are not web links", () => {
    expect(finish({ id: "x" }, [raw({ venue: "Hall", city: "Fredericton" }), raw({ title: "Glob (Scolaire)" }), raw({ url: "javascript:alert(1)" })], NOW)).toEqual([]);
  });
  it("keeps the address of a show that is cancelled or sold out", () => {
    const id = (list: RawEvent[]) => finish({ id: "x" }, list, NOW).map((e) => e.id);
    const [plain] = id([raw()]);
    expect(id([raw({ status: "cancelled" })])).toEqual([plain]);
    expect(id([raw({ title: "Example Show (Sold Out)" })])).toEqual([plain]);
    const both = id([raw({ occurrences: [{ start: "2027-01-12T19:30:00" }], status: "cancelled" }), raw({ occurrences: [{ start: "2027-01-13T19:30:00" }] })]);
    expect(new Set(both).size).toBe(2);
    expect(both[1]).toBe(plain);
  });
  it("gives the same id on every run", () => {
    expect(finish({ id: "x" }, [raw()], NOW)[0]!.id).toBe(finish({ id: "x" }, [raw({ occurrences: [{ start: "2027-02-01" }] })], NOW)[0]!.id);
  });
});

describe("reading facts from text", () => {
  it.each([
    ["Free 🥳", { free: true }],
    ["$81-$194", { free: false, min: 81, max: 194 }],
    ["26,50 $", { free: false, min: 26.5 }],
    ["Entrée libre", { free: true }],
    ["Free for members, $10 others", { free: false, min: 0, max: 10 }],
    ["TBA", undefined],
  ])("price: %s", (text, expected) => expect(parsePrice(text)).toEqual(expected));
  it("languages, ages, families", () => {
    expect(languagesIn("Storytime (EN/FR)")).toEqual(["en", "fr"]);
    expect(languagesIn("Ciné-club (FR)")).toEqual(["fr"]);
    expect(languagesIn("Something")).toBeUndefined();
    expect(agesIn("Age: 7-12 years old")).toBe("7–12");
    expect(agesIn("For ages 13+")).toBe("13+");
    expect(isFamily("Family Film")).toBe(true);
    expect(isFamily("Drunk Disney")).toBe(false);
  });
  it.each([
    ["HubCap Comedy Festival", "comedy"],
    ["Moncton Wildcats vs Halifax", "sports"],
    ["Marché du samedi", "market"],
    ["Verdi Requiem", "music"],
    ["Conversation Circle", "learning"],
    ["Grief Cafe", "community"],
  ])("category: %s", (title, expected) => expect(categorize(title)).toBe(expected));
});

describe("joining sources", () => {
  const list = (id: string, priority: number, raws: RawEvent[]) => ({ priority, events: finish({ id }, raws, NOW) });

  it("keeps the official link, lists every source and fills gaps", () => {
    const [event, ...rest] = mergeSources(
      [
        list("blog", 10, [raw({ title: "Hotel California - The Original Eagles Tribute", price: { free: false, min: 58 }, url: "https://blog.example" })]),
        list("theatre", 90, [raw({ title: "Hotel California", url: "https://theatre.example" })]),
      ],
      NOW,
    );
    expect(rest).toEqual([]);
    expect(event).toMatchObject({ title: "Hotel California", url: "https://theatre.example", price: { min: 58 } });
    expect(event!.sources.map((s) => s.id)).toEqual(["theatre", "blog"]);
  });
  it("joins different titles on one stage at one time, and takes the French one", () => {
    const [event, ...rest] = mergeSources(
      [list("a", 2, [raw({ title: "University Opera Workshop" })]), list("b", 1, [raw({ title: "L'atelier d'opéra", languages: ["fr"] })])],
      NOW,
    );
    expect(rest).toEqual([]);
    expect(event!.titleFr).toBe("L'atelier d'opéra");
  });
  it("keeps different events apart", () => {
    const other = [raw({ title: "Another Night", occurrences: [{ start: "2027-01-10T14:00:00" }] }), raw({ title: "Example Show", occurrences: [{ start: "2027-03-01T19:30:00" }] }), raw({ venue: "A Pub", title: "Trivia" })];
    expect(mergeSources([list("a", 2, [raw()]), list("b", 1, other)], NOW)).toHaveLength(4);
  });
  it("does not join two items of one organizer", () => {
    const raws = [raw({ venue: "Moncton Public Library", title: "Book Club Horror" }), raw({ venue: "Moncton Public Library", title: "Book Club" })];
    expect(mergeSources([list("library", 1, raws)], NOW)).toHaveLength(2);
  });
  it("compares titles without accents, articles or order", () => {
    expect(titleSimilarity("Luc LeBlanc : À Moitié Fou", "Luc Leblanc - A moitie fou")).toBe(1);
    expect(titleSimilarity("Forever Seger", "Kathleen Edwards")).toBe(0);
  });
});

describe("a source that fails", () => {
  let paths: Paths;
  beforeEach(async () => {
    const dir = await mkdtemp(join(tmpdir(), "events-"));
    paths = pathsIn(dir);
  });
  const source = (fetch: Source["fetch"], over: Partial<Source> = {}): Source => ({
    id: "x", name: { en: "X", fr: "X" }, homepage: "https://example.org", method: { en: "", fr: "" }, gate: { type: "open" }, storage: "repo", priority: 1, fetch, ...over,
  });
  const many = async () => Array.from({ length: 6 }, (_, i) => raw({ title: `Show number ${i + 1}` }));
  const ctx = context(fakeHttp({}));

  it("never wipes good data, and says so", async () => {
    await refresh([source(many)], ctx, paths);
    const good = await readFile(fileFor(source(many), paths), "utf8");
    const status = await refresh([source(async () => Promise.reject(new Error("503 from https://example.org")))], ctx, paths);
    expect(await readFile(fileFor(source(many), paths), "utf8")).toBe(good);
    expect(status.sources[0]).toMatchObject({ state: "failed", events: 6, reason: "503 from https://example.org", lastSuccess: NOW.toISOString() });
  });
  it("does not believe a sudden empty answer", async () => {
    await refresh([source(many, { mayBeEmpty: true })], ctx, paths);
    const status = await refresh([source(async () => [], { mayBeEmpty: true })], ctx, paths);
    expect(status.sources[0]).toMatchObject({ state: "failed", events: 6 });
  });
  it("believes an empty folder of files the owner manages", async () => {
    await refresh([source(many, { mayBeEmpty: "always" })], ctx, paths);
    const status = await refresh([source(async () => [], { mayBeEmpty: "always" })], ctx, paths);
    expect(status.sources[0]).toMatchObject({ state: "ok", events: 0 });
  });
  it("turns red when a source has been silent for too long, and says since when", async () => {
    const silent = source(async () => [], { mayBeEmpty: true, quietDays: 10 });
    const after = async (days: number, one = silent) => (await refresh([one], { ...ctx, now: new Date(NOW.getTime() + days * 86400000) }, paths)).sources[0]!;
    expect(await after(0)).toMatchObject({ state: "ok", emptySince: NOW.toISOString() });
    expect(await after(9)).toMatchObject({ state: "ok", emptySince: NOW.toISOString() });
    const quiet = await after(10);
    expect(quiet).toMatchObject({ state: "quiet", emptySince: NOW.toISOString(), reason: "Answers, but has had no events for 10 days" });
    expect(needsAttention(quiet)).toBe(true);
    // A day of trouble in between does not start the count again. One event does.
    expect(await after(11, source(async () => Promise.reject(new Error("503")), { mayBeEmpty: true }))).toMatchObject({ state: "failed", emptySince: NOW.toISOString() });
    expect((await after(12, source(many, { mayBeEmpty: true }))).emptySince).toBeUndefined();
  });
  describe("that refuses us", () => {
    const refusal = async () => Promise.reject(new HttpError(403, "https://example.org/events?locale=en"));
    const on = async (days: number, one: Source, env = {}) =>
      (await refresh([one], { ...ctx, env, now: new Date(NOW.getTime() + days * 86400000) }, paths)).sources[0]!;

    it("waits for 14 days before it turns red, and keeps the last good list all along", async () => {
      await on(0, source(many));
      const good = await readFile(fileFor(source(many), paths), "utf8");
      const first = await on(1, source(refusal));
      expect(first).toMatchObject({ state: "refused", events: 6, lastSuccess: NOW.toISOString() });
      expect(first.reason).toBe("403 from https://example.org/events. Last read on 2026-12-23, and that list is kept. Red after 14 days");
      expect(needsAttention(first)).toBe(false);
      expect(needsAttention(await on(13, source(refusal)))).toBe(false);
      const late = await on(14, source(refusal));
      expect(late).toMatchObject({ state: "failed", events: 6, reason: "403 from https://example.org/events. Not read for 14 days" });
      expect(needsAttention(late)).toBe(true);
      expect(await readFile(fileFor(source(many), paths), "utf8")).toBe(good);
    });
    it("starts the count again after one good answer", async () => {
      await on(0, source(many));
      await on(13, source(many));
      expect((await on(20, source(refusal))).state).toBe("refused");
    });
    it("counts days that failed in another way too", async () => {
      await on(0, source(many));
      expect((await on(8, source(async () => Promise.reject(new HttpError(503, "https://example.org"))))).state).toBe("failed");
      expect((await on(13, source(refusal))).state).toBe("refused");
      expect((await on(14, source(refusal))).state).toBe("failed");
    });
    it("is red at once when it was never read", async () => {
      expect(await on(0, source(refusal))).toMatchObject({ state: "failed", events: 0 });
    });
    it("is red at once when a key or an agreement is behind it", async () => {
      const gates: Source["gate"][] = [{ type: "key", env: ["OK"] }, { type: "permission", env: "OK" }, { type: "switch", env: "OK" }];
      for (const gate of gates) {
        await on(0, source(many, { gate }), { OK: "granted" });
        expect((await on(1, source(refusal, { gate }), { OK: "granted" })).state, gate.type).toBe("failed");
      }
    });
    it("is not the same as a page that is gone, or a server in trouble", () => {
      expect([401, 403, 429, 451].every((code) => isRefusal(new HttpError(code, "https://a.example")))).toBe(true);
      expect([404, 410, 500, 503].some((code) => isRefusal(new HttpError(code, "https://a.example")))).toBe(false);
      expect(isRefusal(new Error("Found no events"))).toBe(false);
    });
  });
  it("leaves the rest alone when only some sources run", async () => {
    const all = [source(many), source(many, { id: "y" })];
    await refresh(all, ctx, paths);
    const later = { ...ctx, now: new Date(NOW.getTime() + 3600000) };
    const status = await refresh([all[1]!], later, paths, all);
    expect(status.generatedAt).toBe(NOW.toISOString());
    expect(status.sources.map((s) => [s.id, s.lastAttempt])).toEqual([["x", NOW.toISOString()], ["y", later.now.toISOString()]]);
    const gone = await refresh([all[1]!], later, paths, [all[1]!]);
    expect(gone.sources.map((s) => s.id)).toEqual(["y"]);
  });
  it("does not stop the others", async () => {
    const status = await refresh([source(async () => Promise.reject(new Error("no"))), source(many, { id: "y" })], ctx, paths);
    expect(status.sources.map((s) => s.state)).toEqual(["failed", "ok"]);
  });
  it("skips a source without its key or permission, and removes what it had", async () => {
    const gated = source(many, { gate: { type: "permission", env: "OK" } });
    await refresh([gated], context(fakeHttp({}), { OK: "granted" }), paths);
    expect((await readJson<SourceFile>(fileFor(gated, paths)))?.events).toHaveLength(6);
    const status = await refresh([gated, source(many, { id: "k", gate: { type: "key", env: ["SOME_KEY"] } })], ctx, paths);
    expect(status.sources.map((s) => s.state)).toEqual(["skipped", "skipped"]);
    expect(status.sources[1]!.reason).toBe("Needs SOME_KEY");
    expect(await readJson(fileFor(gated, paths))).toBeUndefined();
  });
});

describe("polite fetching", () => {
  const answer = (map: Record<string, [number, string]>) => {
    const calls: string[] = [];
    const impl = (async (url: string) => {
      calls.push(url);
      const [status, body] = map[url] ?? [404, ""];
      return new Response(body, { status });
    }) as unknown as typeof fetch;
    return { calls, impl };
  };
  const noWait = async () => {};

  it("obeys robots.txt", async () => {
    const { impl, calls } = answer({ "https://a.example/robots.txt": [200, "User-agent: *\nDisallow: /private"], "https://a.example/ok": [200, "yes"] });
    const http = createHttp(impl, noWait);
    await expect(http.text("https://a.example/ok")).resolves.toBe("yes");
    await expect(http.text("https://a.example/private/x")).rejects.toThrow("robots.txt does not allow");
    expect(calls).not.toContain("https://a.example/private/x");
  });
  it("leaves a site alone when robots.txt is refused", async () => {
    const { impl } = answer({ "https://b.example/robots.txt": [403, ""] });
    const error = await createHttp(impl, noWait).text("https://b.example/").catch((e: unknown) => e);
    expect(String(error)).toContain("Could not read robots.txt");
    expect(isRefusal(error)).toBe(true);
  });
  it("does not retry a refusal, retries server trouble once, and hides keys in errors", async () => {
    const { impl, calls } = answer({ "https://c.example/robots.txt": [404, ""], "https://c.example/no?apikey=hidden": [403, ""], "https://c.example/down": [503, ""] });
    const http = createHttp(impl, noWait);
    await expect(http.text("https://c.example/no?apikey=hidden")).rejects.toThrow(/^403 from https:\/\/c\.example\/no$/);
    await expect(http.text("https://c.example/down")).rejects.toThrow("503");
    expect(calls.filter((c) => c.endsWith("/no?apikey=hidden"))).toHaveLength(1);
    expect(calls.filter((c) => c.endsWith("/down"))).toHaveLength(2);
  });
  it("waits between two requests to one site", async () => {
    const waits: number[] = [];
    const { impl } = answer({ "https://d.example/robots.txt": [200, "User-agent: *\nCrawl-delay: 4"], "https://d.example/1": [200, ""], "https://d.example/2": [200, ""] });
    const http = createHttp(impl, async (ms) => void waits.push(ms));
    await http.text("https://d.example/1");
    await http.text("https://d.example/2");
    expect(waits[0]).toBeGreaterThan(3500);
  });
});

describe("the archive", () => {
  const day = (n: number) => new Date(NOW.getTime() + n * 86400000);
  const base = { homepage: "https://example.org", method: { en: "", fr: "" }, priority: 1, fetch: async () => [], name: { en: "", fr: "" } };
  const sources: Source[] = [
    { ...base, id: "open", gate: { type: "open" }, storage: "repo" },
    { ...base, id: "sheet", gate: { type: "switch", env: "SHEET" }, storage: "cache" },
    { ...base, id: "key", gate: { type: "key", env: ["KEY"] }, storage: "cache" },
  ];
  const make = (id: string, title: string, start = "2026-12-24T19:00:00", price?: number) => finish({ id }, [raw({ title, occurrences: [{ start }], price: price ? { free: false, min: price } : undefined })], NOW);
  const keys = (archive: Archive) => Object.values(archive).map((e) => e.event?.title);
  let paths: Paths;
  let run: (events: EventRecord[], n: number, env?: Record<string, string>) => Promise<Archive>;
  beforeEach(async () => {
    paths = pathsIn(await mkdtemp(join(tmpdir(), "archive-")));
    run = (events, n, env = { KEY: "k" }) => updateArchive(events, { now: day(n), env, sources }, paths);
  });

  it("remembers the day of the last change", async () => {
    const changed = async (events: EventRecord[], n: number) => Object.values(await run(events, n))[0]!.changed;
    expect(await changed(make("open", "Gala", undefined, 10), 0)).toBe("2026-12-23");
    expect(await changed(make("open", "Gala", undefined, 10), 1)).toBe("2026-12-23");
    expect(await changed(make("open", "Gala", undefined, 12), 1)).toBe("2026-12-24");
  });
  it("keeps what is over for half a year, and nothing that was taken down before its day", async () => {
    await run([...make("open", "Gala"), ...make("open", "Withdrawn", "2027-02-01T19:00:00")], 0);
    const after = await run([], 2);
    expect(keys(after)).toEqual(["Gala"]);
    expect(pastEvents(after, [], day(2)).map((e) => e.title)).toEqual(["Gala"]);
    expect(pastEvents(after, [], day(1))).toEqual([]);
    expect(keys(await run([], 181))).toEqual(["Gala"]);
    expect(keys(await run([], 183))).toEqual([]);
  });
  it("keeps out of git what does not belong there, and does not keep what comes with a key", async () => {
    await run([...make("open", "Gala"), ...make("sheet", "Bingo"), ...make("key", "Hockey")], 0);
    expect(keys((await readJson<Archive>(paths.archive.repo))!)).toEqual(["Gala"]);
    expect(keys((await readJson<Archive>(paths.archive.cache))!).sort()).toEqual(["Bingo", undefined]);
    expect(keys(await run([], 2)).sort()).toEqual(["Bingo", "Gala"]);
  });
  it("drops the past events of a source that is switched off", async () => {
    await run([...make("open", "Gala"), ...make("sheet", "Bingo")], 0);
    expect(keys(await run([], 2, { SHEET: "off" }))).toEqual(["Gala"]);
  });
});
