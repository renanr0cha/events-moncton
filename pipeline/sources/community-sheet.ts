import { parse, type HTMLElement } from "node-html-parser";
import type { Category, Occurrence, RawEvent, Source } from "../types.ts";
import { categorize, languagesIn, parsePrice } from "../lib/classify.ts";
import { monthNumber } from "../lib/dates.ts";
import { parseTimes } from "../lib/table.ts";
import { decodeEntities, plain, stripAccents } from "../lib/text.ts";
import { addDays, localIso } from "../lib/time.ts";
import { knownVenue, municipalityOf, resolveVenue } from "../lib/venues.ts";

/**
 * "What's Happening in Greater Moncton": the sheet behind the monthly post on r/moncton, which its
 * author publishes to the web. One tab for each month, with new addresses every month.
 *
 * People type it, and the layout is theirs to change. So nothing here is guessed: a tab, a column,
 * a date or a time that is not in the known form fails the whole source, and the last good list
 * stays on the site. A short list that looks complete would be worse than yesterday's.
 */
export const SHEET = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT30gBijfVqaBHnHklA4vMeOAJNt-F9kpVvQ1dtzMmRRCPw9fGK1WfG3nBbdLCEG9Rs4XDFGULnF0UN/pubhtml";

export interface Tab {
  name: string;
  gid: string;
  /** First day of the month it covers. */
  month: string;
}

/** The page of a published sheet lists its tabs in a script, one `items.push({name: …, gid: …})` each. */
export function parseTabs(html: string): Tab[] {
  const tabs = [...html.matchAll(/items\.push\(\{\s*name:\s*"((?:[^"\\]|\\.)*)"[^{}]*?\bgid:\s*"(-?\d+)"/g)].map((m) => {
    const name = unescapeScript(m[1]!).trim();
    const [, word, year] = /^(\p{L}+) (20\d{2})$/u.exec(name) ?? [];
    const month = word && monthNumber(word);
    if (!month) throw new Error(`The tab "${name.slice(0, 40)}" is not named after a month and a year`);
    return { name, gid: m[2]!, month: `${year}-${String(month).padStart(2, "0")}-01` };
  });
  if (!tabs.length) throw new Error("The sheet lists no tabs");
  return tabs;
}

const unescapeScript = (text: string) =>
  text.replace(/\\(?:x([0-9a-f]{2})|u([0-9a-f]{4})|(.))/gi, (_, x?: string, u?: string, c?: string) => (x || u ? String.fromCharCode(parseInt((x ?? u)!, 16)) : c!));

/** The date and the time share one heading. The last column holds the link and has none. */
const COLUMNS = ["Date / Time", "", "Event Type", "Event Information", "Venue", "Cost", ""];

const text = (cell: HTMLElement) => plain(cell.innerHTML);

/** One tab as a table of seven cells a row, without the row numbers and the line under the header. */
export function tabCells(html: string, name: string): HTMLElement[][] {
  const table = parse(html).querySelector("table.waffle");
  if (!table) throw new Error(`"${name}" came without a table`);
  const rows = table
    .querySelectorAll("tr")
    .map((tr) => tr.querySelectorAll("td").flatMap((td) => [td, ...Array.from({ length: Number(td.getAttribute("colspan") ?? 1) - 1 }, () => parse("<td></td>").querySelector("td")!)]))
    .filter((cells) => cells.some(text));
  const header = rows.shift()?.map(text) ?? [];
  if (header.join("|") !== COLUMNS.join("|")) throw new Error(`"${name}" has other columns than before: ${header.join(" | ").slice(0, 120) || "none"}`);
  return rows;
}

/** Google sends every link through its own redirect page. Returns the address behind it. */
export function unwrapLink(href: string | undefined): string | undefined {
  if (!href) return undefined;
  try {
    let url = new URL(decodeEntities(href));
    if (/(^|\.)google\.[a-z.]+$/.test(url.hostname) && url.pathname === "/url") url = new URL(url.searchParams.get("q") ?? "");
    return /^https?:$/.test(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const TYPES: [RegExp, Category][] = [
  [/^comedy/, "comedy"],
  [/^music/, "music"],
  [/^(theatre|theater|dance|variety)/, "stage"],
  [/^(film|literacy|literature|exhibition - art|other - art)/, "arts"],
  [/^sports?/, "sports"],
  [/^festival/, "festival"],
  [/^(community - market|market)/, "market"],
  [/^(community - (workshop|class)|workshop)/, "learning"],
  [/^(community|games?|trivia|exhibition|other - bingo)/, "community"],
];

function categoryOf(type: string, title: string, log: (m: string) => void): Category {
  const key = stripAccents(type).toLowerCase();
  const found = TYPES.find(([re]) => re.test(key))?.[1];
  if (!found) log(`unknown event type "${type}"`);
  return found ?? categorize(title, type);
}

/** The last column is the text of the link, or a word on how sales are going. "Low" and "Popular" change by the hour. */
function noticeOf(label: string): Pick<RawEvent, "status" | "registration"> {
  if (/^cancell?ed/i.test(label)) return { status: "cancelled" };
  if (/^postponed/i.test(label)) return { status: "postponed" };
  if (/^(rescheduled|moved|new date)/i.test(label)) return { status: "rescheduled" };
  if (/^sold.?out/i.test(label)) return { registration: "soldout" };
  if (/^(full|register)$/i.test(label)) return { registration: /full/i.test(label) ? "full" : "required" };
  return {};
}

const SUBTITLE = /^(with|by|presented by|featuring|celebrating|an? tribute|tribute)\b/i;

/** Acts under the headliner belong in the title of a concert. A subtitle, set in italics, does not. */
function titleOf(cell: HTMLElement, isMusic: boolean): { title: string; rest: string } {
  const lines = cell.innerHTML
    .split(/<br\s*\/?>/i)
    .map((html) => ({ line: plain(html).replace(/\s*\n\s*/g, " "), italic: /font-style:\s*italic/i.test(html) }))
    .filter((l) => l.line);
  const [first, ...others] = lines;
  const listed = others.length > 0 && others.every((l) => /^[-•]\s/.test(l.line));
  const acts = isMusic ? others.filter((l) => !l.italic && !SUBTITLE.test(l.line)).map((l) => l.line.replace(/^[-•]\s+/, "")) : [];
  const title = first?.line ?? "";
  return { title: acts.length ? `${title}${listed ? ": " : ", "}${acts.join(", ")}` : title, rest: others.map((l) => l.line).join(" ") };
}

function dateOf(value: string, tab: Tab): string {
  const [, word, day, year] = /^(\p{L}+)\.? (\d{1,2}), (20\d{2})$/u.exec(value) ?? [];
  const month = word && monthNumber(word);
  const date = month ? `${year}-${String(month).padStart(2, "0")}-${day!.padStart(2, "0")}` : "";
  if (!date || Number.isNaN(Date.parse(date)) || addDays(date, 0) !== date) throw new Error(`"${tab.name}" has a date that cannot be read: "${value.slice(0, 40)}"`);
  // New Year's Day may sit at the end of December. Anything further away is a wrong month or year.
  if (date < addDays(tab.month, -7) || date > addDays(tab.month, 38)) throw new Error(`"${tab.name}" has a date from another month: "${value}"`);
  return date;
}

function occurrenceOf(date: string, value: string, tab: Tab): Occurrence {
  if (!value || /^(tba|tbd|all day|various|-+)$/i.test(value)) return { start: date, allDay: true };
  const times = parseTimes(value);
  if (!times) throw new Error(`"${tab.name}" has a time that cannot be read: "${value.slice(0, 40)}"`);
  const start = localIso(date, times.start.hour, times.start.minute);
  if (!times.end) return { start };
  const end = localIso(date, times.end.hour, times.end.minute);
  return { start, end: end > start ? end : localIso(addDays(date, 1), times.end.hour, times.end.minute) };
}

export function parseTab(html: string, tab: Tab, credit?: string, log: (m: string) => void = () => {}): RawEvent[] {
  const strangers = new Set<string>();
  const page = `${SHEET}#gid=${tab.gid}`;
  const events = tabCells(html, tab.name).map((cells): RawEvent => {
    if (cells.length !== COLUMNS.length) throw new Error(`"${tab.name}" has a row of ${cells.length} cells`);
    const [when, clock, type, info, venue, cost, link] = cells as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    const date = dateOf(text(when), tab);
    const kind = text(type).replace(/\n/g, " ");
    const { title, rest } = titleOf(info, /^music/i.test(kind));
    if (!title) throw new Error(`"${tab.name}" has a row without an event on ${date}`);
    const place = text(venue).replace(/\n/g, ", ");
    const named = !/^(various|tba|tbd|multiple|n\/?a|-+)?$/i.test(place);
    if (named && !knownVenue(place) && !municipalityOf(place) && resolveVenue(place)) strangers.add(place);
    return {
      title,
      occurrences: [occurrenceOf(date, text(clock), tab)],
      venue: named ? place : "",
      category: categoryOf(kind.replace(/\s*\[.*?\]/g, "").trim(), title, log),
      hints: `${kind} ${rest}`,
      price: parsePrice(text(cost)),
      languages: languagesIn(kind) ?? languagesIn(title),
      ...noticeOf(text(link)),
      url: unwrapLink(link.querySelector("a")?.getAttribute("href")) ?? unwrapLink(info.querySelector("a")?.getAttribute("href")) ?? page,
      sourceUrl: page,
      credit,
    };
  });
  log(`"${tab.name}": ${events.length} rows`);
  // The sheet covers the whole region and gives no town, so a new name deserves a look.
  for (const place of strangers) log(`new place, taken to be in Moncton: "${place}". Add it to pipeline/lib/venues.ts`);
  return events;
}

export const communitySheet: Source = {
  id: "community-sheet",
  name: { en: "What’s Happening in Greater Moncton (community sheet)", fr: "What’s Happening in Greater Moncton (tableau communautaire)" },
  homepage: SHEET,
  method: { en: "Public Google sheet kept by its author", fr: "Feuille Google publique tenue par son auteur" },
  // Its author can say no. COMMUNITY_SHEET=off then takes it all down, see docs/OWNER-STEPS.md.
  gate: { type: "switch", env: "COMMUNITY_SHEET" },
  // Somebody's own work, so nothing of it goes into git history, where it could not be taken back.
  storage: "cache",
  priority: 40,
  // Between the last event of a month and the next tab there is nothing to come.
  mayBeEmpty: true,
  quietDays: 10,
  async fetch({ http, env, log }) {
    const events: RawEvent[] = [];
    for (const tab of parseTabs(await http.text(SHEET))) {
      const html = await http.text(`${SHEET}/sheet?headers=false&gid=${tab.gid}`);
      events.push(...parseTab(html, tab, env.COMMUNITY_SHEET_CREDIT?.trim() || "r/moncton", log));
    }
    return events;
  },
};
