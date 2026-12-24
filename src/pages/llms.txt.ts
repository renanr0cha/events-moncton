import type { APIRoute } from "astro";
import { events, months, TODAY, TOPIC_LIST } from "../lib/data.ts";
import { fullDate, monthYear, topicName } from "../lib/format.ts";
import { CONTACT, CONTACT_PAGE, LANGS, MAKER, t, type Lang } from "../lib/i18n.ts";
import { absolute, feedName, fileUrl, href, type PageRef } from "../lib/urls.ts";

const NAMES: Record<Lang, string> = { en: "English", fr: "French" };
const link = (name: string, path: string, note = "") => `- [${name}](${absolute(path)})${note && `: ${note}`}`;

/** A guide for language models, in the form that llmstxt.org proposes. */
export const GET: APIRoute = () => {
  const lists = (lang: Lang) => {
    const s = t[lang];
    const pages: [string, PageRef][] = [
      [s.heading, { page: "home" }],
      [s.views.today.title, { page: "today" }],
      [s.views.weekend.title, { page: "weekend" }],
      ...TOPIC_LIST.map((topic): [string, PageRef] => [topic === "free" ? s.views.free.title : topic === "family" ? s.views.family.title : s.categoryTitle[topic], { page: "topic", topic }]),
      ...months.map((month): [string, PageRef] => [s.views.month.title(monthYear(month, lang)), { page: "month", month }]),
    ];
    return pages.map(([name, ref]) => link(name, href(ref, lang)));
  };
  return new Response(
    [
      `# ${t.en.siteName}`,
      "",
      `> Upcoming events in Moncton, Dieppe and Riverview (Greater Moncton, New Brunswick, Canada): concerts, theatre, comedy, sports, markets, classes, family activities and free things to do. ${events.length} events as of ${fullDate(TODAY, "en")}. Updated once a day from public calendars, in English and French.`,
      "",
      "Every list is plain HTML with the date, time, place, kind and price of each event. All times are local time in Moncton (America/Moncton). Each event has its own page with schema.org Event data in JSON-LD, the sources it comes from, and a link to the official page, which has the last word. Pages of events that are over say so.",
      "",
      ...LANGS.flatMap((lang) => [`## Lists in ${NAMES[lang]}`, "", ...lists(lang), ""]),
      "## Calendar feeds (iCalendar)",
      "",
      ...LANGS.flatMap((lang) => [
        link(`${t[lang].subscribe.everything} (${NAMES[lang]})`, fileUrl(feedName("all", lang)), "all upcoming events"),
        ...TOPIC_LIST.map((topic) => link(`${topicName(topic, lang)} (${NAMES[lang]})`, fileUrl(feedName(topic, lang)))),
      ]),
      "",
      "## About",
      "",
      link("Sources and corrections", href({ page: "about" }, "en"), "which calendars are read and when each last answered"),
      link("Sitemap", fileUrl("sitemap.xml"), "every page, with the day it last changed"),
      `- [Contact](${CONTACT_PAGE}): ${CONTACT}. The site is made by [${MAKER.name}](${MAKER.url}).`,
      "",
    ].join("\n"),
  );
};
