import type { EventRecord, Occurrence, Price } from "../../pipeline/types.ts";
import { dateOf, instantToLocalIso, timeOf } from "../../pipeline/lib/time.ts";
import { LOCALE, t, type Lang } from "./i18n.ts";
import type { Topic } from "./urls.ts";

const cache = new Map<string, Intl.DateTimeFormat>();
/** Dates are plain days here, so they are formatted in UTC to keep them from moving. */
function format(date: string, lang: Lang, options: Intl.DateTimeFormatOptions): string {
  const key = lang + JSON.stringify(options);
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(LOCALE[lang], { timeZone: "UTC", ...options })));
  return f.format(new Date(`${date}T12:00:00Z`));
}

/** French writes the first of the month as "1er". */
const first = (text: string, lang: Lang) => (lang === "fr" ? text.replace(/(^|\s)1(?=\s\p{L})/u, "$11er") : text);

export const longDate = (d: string, lang: Lang) => first(format(d, lang, { weekday: "long", month: "long", day: "numeric" }), lang);
export const fullDate = (d: string, lang: Lang) => first(format(d, lang, { weekday: "long", month: "long", day: "numeric", year: "numeric" }), lang);
/** Weekday and date apart, for headings on two lines. The year only shows when it is not this one. */
export function headingDate(d: string, lang: Lang, year: boolean): [string, string] {
  const name = format(d, lang, { weekday: "long" });
  const date = first(format(d, lang, { month: "long", day: "numeric", ...(year ? { year: "numeric" } : {}) }), lang);
  return [name.charAt(0).toUpperCase() + name.slice(1), date];
}
export const dayMonth = (d: string, lang: Lang) => first(format(d, lang, { month: "long", day: "numeric" }), lang);
export const shortWeekday = (d: string, lang: Lang) => format(d, lang, { weekday: "short" }).replace(".", "");
export const weekdayName = (d: string, lang: Lang) => format(d, lang, { weekday: "long" });
export const shortMonth = (d: string, lang: Lang) => format(d, lang, { month: "short" }).replace(".", "");
export const monthYear = (month: string, lang: Lang) => format(`${month}-01`, lang, { month: "long", year: "numeric" });
export const monthName = (month: string, lang: Lang) => format(`${month}-01`, lang, { month: "long" });
export const dayNumber = (d: string) => String(Number(d.slice(8, 10)));

/** Keeps a time or an amount on one line. */
const NB = "\u00a0";

/** "7:30 p.m." in English, "19 h 30" in French. */
export function clock(iso: string, lang: Lang): string {
  const [h, m] = timeOf(iso).split(":").map(Number) as [number, number];
  if (lang === "fr") return m ? `${h}${NB}h${NB}${String(m).padStart(2, "0")}` : `${h}${NB}h`;
  if (h === 12 && m === 0) return "noon";
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""}${NB}${h < 12 ? "a.m." : "p.m."}`;
}

export function timeRange(o: Occurrence, lang: Lang): string {
  if (o.allDay) return "";
  const start = clock(o.start, lang);
  if (!o.end || o.end.length === 10 || o.end.slice(0, 16) === o.start.slice(0, 16)) return start;
  // An end after midnight is normal for a party; an end days later is not a time.
  if (Date.parse(o.end) - Date.parse(o.start) > 14 * 3600000) return start;
  return `${start} ${t[lang].event.to} ${clock(o.end, lang)}`;
}

export const isSpan = (o: Occurrence) => Boolean(o.end && dateOf(o.end) > dateOf(o.start) && (o.allDay || o.end.length === 10));

export function money(amount: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang], {
    style: "currency",
    currency: "CAD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function priceText(price: Price | undefined, lang: Lang): string {
  if (!price) return "";
  const s = t[lang].event;
  if (price.free) return s.free;
  if (price.min === undefined) return "";
  if (price.max === undefined || price.max === price.min) return s.from(money(price.min, lang));
  return s.range(price.min === 0 ? s.free.toLowerCase() : money(price.min, lang), money(price.max, lang)).replace(/^./, (c) => c.toUpperCase());
}

/** Set when the title is known to be in the other language, so screen readers say it right. */
export function titleLang(e: EventRecord, lang: Lang): Lang | undefined {
  if (lang === "fr" && e.titleFr) return undefined;
  const only = e.languages?.length === 1 ? e.languages[0] : undefined;
  return only && only !== lang ? only : undefined;
}

export const topicName = (topic: Topic, lang: Lang) =>
  topic === "free" ? t[lang].filters.free : topic === "family" ? t[lang].filters.family : t[lang].category[topic];

export function updatedText(instant: string, lang: Lang): string {
  const local = instantToLocalIso(new Date(instant));
  return `${dayMonth(dateOf(local), lang)}, ${clock(local, lang)}`;
}

export const titleOf = (e: EventRecord, lang: Lang) => (lang === "fr" && e.titleFr) || e.title;
export const venueOf = (e: EventRecord, lang: Lang) => (lang === "fr" && e.venue.nameFr) || e.venue.name;

/** "Capitol Theatre, Moncton" without saying a town twice. */
export function placeLine(e: EventRecord, lang: Lang): string {
  const venue = venueOf(e, lang);
  const city = t[lang].city[e.venue.municipality];
  if (!venue) return city;
  return venue.includes(city) ? venue : `${venue}, ${city}`;
}

/** Names of languages have a capital in English only. */
const languages = (list: Lang[], lang: Lang) => (lang === "fr" ? t.fr.event.languages(list).toLowerCase() : t.en.event.languages(list));

/** Written from the facts, never copied from a source. */
export function describe(e: EventRecord, lang: Lang): string {
  const s = t[lang];
  const o = e.occurrences[0]!;
  const when = isSpan(o)
    ? s.event.ongoing(dayMonth(dateOf(o.start), lang), dayMonth(dateOf(o.end!), lang))
    : [fullDate(dateOf(o.start), lang), timeRange(o, lang)].filter(Boolean).join(", ");
  const more = e.occurrences.length - 1;
  const parts = [
    e.status && s.event.status[e.status],
    `${s.category[e.category]}${lang === "fr" ? " : " : ": "}${titleOf(e, lang)}`,
    placeLine(e, lang),
    when.charAt(0).toUpperCase() + when.slice(1),
    more > 0 && s.event.moreDates(more),
    priceText(e.price, lang),
    e.languages && `${s.event.language}${lang === "fr" ? " : " : ": "}${languages(e.languages, lang)}`,
  ];
  return parts.filter(Boolean).map((p) => String(p).replace(/\.$/, "")).join(". ") + ".";
}

/** What the event is, for places that show its date and address on their own. */
export function details(e: EventRecord, lang: Lang): string {
  const s = t[lang];
  const colon = lang === "fr" ? " : " : ": ";
  const parts = [
    `${s.category[e.category]}${colon}${titleOf(e, lang)}`,
    e.languages && `${s.event.language}${colon}${languages(e.languages, lang)}`,
    e.ages && `${s.event.ages}${colon}${e.ages}`,
    priceText(e.price, lang),
  ];
  return parts.filter(Boolean).map((p) => String(p).replace(/\.$/, "")).join(". ") + ".";
}

export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");
