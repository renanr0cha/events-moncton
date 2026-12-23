import type { Category, EventRecord } from "../../pipeline/types.ts";
import { slug } from "../../pipeline/lib/text.ts";
import type { Lang } from "./i18n.ts";

export type Topic = Category | "free" | "family";

export type PageRef =
  | { page: "home" | "subscribe" | "about" }
  | { page: "today" | "weekend" }
  | { page: "month"; month: string }
  | { page: "topic"; topic: Topic }
  | { page: "event"; event: EventRecord };

const FIXED: Record<Lang, Record<"home" | "today" | "weekend" | "subscribe" | "about", string>> = {
  en: { home: "", today: "today", weekend: "weekend", subscribe: "subscribe", about: "about" },
  fr: { home: "fr", today: "fr/aujourdhui", weekend: "fr/fin-de-semaine", subscribe: "fr/abonnement", about: "fr/a-propos" },
};

export const TOPICS: Record<Topic, Record<Lang, string>> = {
  free: { en: "free", fr: "gratuit" },
  family: { en: "family", fr: "famille" },
  music: { en: "music", fr: "musique" },
  stage: { en: "theatre-dance", fr: "theatre-danse" },
  comedy: { en: "comedy", fr: "humour" },
  arts: { en: "arts-books-film", fr: "arts-livres-cinema" },
  sports: { en: "sports", fr: "sports" },
  festival: { en: "festivals", fr: "festivals" },
  market: { en: "markets", fr: "marches" },
  learning: { en: "classes-talks", fr: "cours-causeries" },
  community: { en: "community", fr: "communaute" },
};

/** The end of the id depends on the title and place only, so an address stays the same. */
export const eventSlug = (e: EventRecord) => `${slug(e.title, 60)}-${e.id.slice(-6)}`;

/** Path inside the site, without the base and without slashes around it. */
export function pathOf(ref: PageRef, lang: Lang): string {
  const root = lang === "fr" ? "fr/" : "";
  switch (ref.page) {
    case "month":
      return `${root}${lang === "fr" ? "mois" : "month"}/${ref.month}`;
    case "topic":
      return `${root}${TOPICS[ref.topic][lang]}`;
    case "event":
      return `${root}${lang === "fr" ? "evenement" : "event"}/${eventSlug(ref.event)}`;
    default:
      return FIXED[lang][ref.page];
  }
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Address of a file such as "calendar.ics", with the base path of the site. */
export const fileUrl = (path: string) => `${BASE}/${path}`;
export const href = (ref: PageRef, lang: Lang) => {
  const path = pathOf(ref, lang);
  return path ? `${BASE}/${path}/` : `${BASE}/`;
};
export const absolute = (path: string) => new URL(path, import.meta.env.SITE).href;

export const feedName = (topic: Topic | "all", lang: Lang) =>
  lang === "fr" ? `fr/calendrier${topic === "all" ? "" : `-${TOPICS[topic].fr}`}.ics` : `calendar${topic === "all" ? "" : `-${TOPICS[topic].en}`}.ics`;
export const eventFile = (e: EventRecord, lang: Lang) => `${pathOf({ page: "event", event: e }, lang)}.ics`;
