import { describe, expect, it } from "vitest";
import { parseEventTable, parseLooseDate, parseTimes, referenceDate } from "../pipeline/lib/table.ts";
import { fixture } from "./helpers.ts";

const read = (name: string, reference: string) =>
  parseEventTable(fixture(name), { reference: new Date(reference), permalink: "https://example.org/post", author: "u/x" });

describe("event tables", () => {
  it("reads the current layout", () => {
    const { events, rows, skipped } = read("table-current.md", "2027-01-15T12:00:00Z");
    expect(rows).toBe(6);
    expect(skipped).toHaveLength(1);
    expect(events[0]).toMatchObject({
      title: "The Example Trio",
      occurrences: [{ start: "2027-01-15T19:00:00-04:00" }],
      venue: "Invented Pub",
      price: { free: true },
      url: "https://example.org/trio",
    });
    expect(events[1]).toMatchObject({ occurrences: [{ start: "2027-01-16T14:00:00-04:00", end: "2027-01-16T16:30:00-04:00" }], url: "https://example.org/post" });
    expect(events[2]).toMatchObject({ title: "Snow Days", venue: "", occurrences: [{ start: "2027-01-16", end: "2027-01-18", allDay: true }], price: { min: 5, max: 12.5 } });
    // An empty date cell means "same day as the row above".
    expect(events[3]).toMatchObject({ title: "Late Laughs | Open Stage", occurrences: [{ start: "2027-01-16" }] });
    expect(events[4]).toMatchObject({ status: "cancelled", occurrences: [{ start: "2027-01-24T19:00:00-04:00", end: "2027-01-24T21:00:00-04:00" }] });
  });

  it("reads the 2024 layout, with separate date, time and sub-type columns", () => {
    const { events, skipped } = read("table-2024.md", "2024-06-01T12:00:00Z");
    expect(skipped).toEqual([]);
    expect(events.map((e) => e.title)).toEqual(["Scottish Flag Raising", "TWRP, Rich Aucoin", "The Basement: Station 11, DJ Big S", "DansEncorps Presents: Recital 2024"]);
    expect(events[0]).toMatchObject({ occurrences: [{ start: "2024-06-14T11:00:00-03:00" }], url: "https://monctonhighlandgames.com/" });
    expect(events[3]!.occurrences).toEqual([{ start: "2024-06-16", allDay: true, end: undefined }]);
  });

  it("reads French headers, dates and prices", () => {
    const { events } = read("table-french.md", "2027-01-01T12:00:00Z");
    expect(events[0]).toMatchObject({ occurrences: [{ start: "2027-01-14T19:30:00-04:00" }], price: { free: true } });
    expect(events[1]).toMatchObject({ occurrences: [{ start: "2027-01-30", end: "2027-02-02" }], price: { min: 5 } });
  });

  it("ignores tables about something else", () => {
    expect(parseEventTable("a|b\n-|-\n1|2", { reference: new Date(), permalink: "https://example.org" }).rows).toBe(0);
  });
});

describe("dates and times people type", () => {
  const ref = new Date("2026-12-20T12:00:00Z");
  it.each([
    ["Jan 3", { start: "2027-01-03" }],
    ["Dec. 27th", { start: "2026-12-27" }],
    ["Dec 30 - Jan 2", { start: "2026-12-30", end: "2027-01-02" }],
    ["June 14-16, 2024 7:00 PM", { start: "2024-06-14", end: "2024-06-16" }],
    ["Thursday, 14 janvier", { start: "2027-01-14" }],
    ["1er janvier 2027", { start: "2027-01-01" }],
    ["2027-02-01", { start: "2027-02-01" }],
    ["Feb 30", undefined],
    ["every Tuesday", undefined],
  ])("%s", (text, expected) => expect(parseLooseDate(text, ref)).toEqual(expected));

  it.each([
    ["7:00 PM", 19, 0],
    ["7pm", 19, 0],
    ["12 AM", 0, 0],
    ["19 h 30", 19, 30],
    ["noon", 12, 0],
    ["7-9 PM", 19, 0],
    ["11 AM - 2 PM", 11, 0],
  ])("%s", (text, hour, minute) => expect(parseTimes(text)?.start).toEqual({ hour, minute }));

  it("knows when there is no time", () => expect(parseTimes("TBA")).toBeNull());

  it("takes the year from the post title", () => {
    expect(referenceDate("What's Happening in Greater Moncton - April 16-30, 2025", ref).toISOString()).toContain("2025-04-16");
    expect(referenceDate("What's Happening in Greater Moncton - May 2024", ref).toISOString()).toContain("2024-05-01");
  });
});
