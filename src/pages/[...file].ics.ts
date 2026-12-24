import type { APIRoute, GetStaticPaths } from "astro";
import type { EventRecord } from "../../pipeline/types.ts";
import { events, inTopic, TOPIC_LIST, updatedAt } from "../lib/data.ts";
import { titleOf, topicName } from "../lib/format.ts";
import { LANGS, t, type Lang } from "../lib/i18n.ts";
import { toIcs } from "../lib/ics.ts";
import { absolute, eventFile, feedName, href, type Topic } from "../lib/urls.ts";

type Props = { lang: Lang; name: string; list: EventRecord[] };
const entry = (path: string, props: Props) => ({ params: { file: path.replace(/\.ics$/, "") }, props });

export const getStaticPaths = (() =>
  LANGS.flatMap((lang) => [
    ...(["all", ...TOPIC_LIST] as (Topic | "all")[]).map((topic) =>
      entry(feedName(topic, lang), {
        lang,
        name: topic === "all" ? t[lang].siteName : `${t[lang].siteName}, ${topicName(topic, lang).toLowerCase()}`,
        list: topic === "all" ? events : events.filter((e) => inTopic(e, topic)),
      }),
    ),
    ...events.map((event) => entry(eventFile(event, lang), { lang, name: titleOf(event, lang), list: [event] })),
  ])) satisfies GetStaticPaths;

export const GET: APIRoute<Props> = ({ props: { lang, name, list } }) =>
  new Response(toIcs(list, { lang, name, stamp: updatedAt, page: (event) => absolute(href({ page: "event", event }, lang)) }), {
    headers: { "Content-Type": "text/calendar; charset=utf-8" },
  });
