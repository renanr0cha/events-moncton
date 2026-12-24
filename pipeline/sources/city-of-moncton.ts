import { parse } from "node-html-parser";
import type { Occurrence, RawEvent, Source } from "../types.ts";
import { addDays, today } from "../lib/time.ts";
import { REPEAT_HORIZON_DAYS } from "../lib/normalize.ts";
import { parseLooseDate } from "../lib/table.ts";
import { oneLine } from "../lib/text.ts";

const ORIGIN = "https://www.moncton.ca";
const LIST = `${ORIGIN}/en/things-do/events/calendar`;
const MAX_PAGES = 15;

export function parseMonctonList(html: string, now: Date): RawEvent[] {
  // Date ranges come with crossed <time> and <span> tags, which no parser can nest.
  const tidy = html.replace(/<time datetime="([^"]*)"[^>]*>[\s\S]*?<\/time>/g, '<time datetime="$1"></time>');
  return parse(tidy)
    .querySelectorAll("h2 a[href*='/things-do/events/calendar/']")
    .flatMap((link): RawEvent[] => {
      const box = link.closest(".row");
      if (!box) return [];
      const times = box.querySelectorAll("time").map((t) => t.getAttribute("datetime") ?? "");
      const rule = oneLine(box.querySelector(".rule-text")?.innerHTML ?? "");
      let occurrences: Occurrence[] = times.length ? [{ start: times[0]!, end: times[1] }] : [];
      if (rule) occurrences = repeat(rule, now);
      const href = link.getAttribute("href")!;
      const url = href.startsWith("http") ? href : ORIGIN + href;
      return [
        {
          title: link.textContent,
          occurrences,
          venue: oneLine(box.querySelector(".geo-icon")?.innerHTML ?? ""),
          city: "Moncton",
          hints: box.querySelectorAll("[data-event-tag]").map((t) => oneLine(t.innerHTML)).join(" "),
          url,
        },
      ];
    });
}

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** "Daily until Jan. 3, 2027", "Weekly on Saturday until May 1, 2027" */
function repeat(rule: string, now: Date): Occurrence[] {
  const from = today(now);
  const untilText = /until (.+)$/i.exec(rule)?.[1];
  const until = (untilText && parseLooseDate(untilText, now)?.start) || addDays(from, REPEAT_HORIZON_DAYS);
  if (/^daily/i.test(rule)) return [{ start: from, end: until, allDay: true }];
  const days = DAYS.flatMap((d, i) => (new RegExp(`\\b${d}`, "i").test(rule) ? [i] : []));
  if (!/weekly/i.test(rule) || !days.length) return [];
  const list: Occurrence[] = [];
  const stop = addDays(from, REPEAT_HORIZON_DAYS);
  for (let d = from; d <= until && d <= stop; d = addDays(d, 1)) {
    if (days.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) list.push({ start: d, allDay: true });
  }
  return list;
}

/**
 * Off by default. The City's terms of use say that nobody may "store, redistribute or republish"
 * material from the site without permission. Set the variable once the City has said yes.
 */
export const cityOfMoncton: Source = {
  id: "city-of-moncton",
  name: { en: "City of Moncton", fr: "Ville de Moncton" },
  homepage: LIST,
  method: { en: "Public events calendar, with permission", fr: "Calendrier public des événements, avec permission" },
  gate: { type: "permission", env: "CITY_OF_MONCTON_PERMISSION" },
  storage: "repo",
  priority: 85,
  async fetch({ http, now }) {
    const events: RawEvent[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const html = await http.text(page ? `${LIST}?page=${page}` : LIST);
      const found = parseMonctonList(html, now);
      events.push(...found);
      if (!found.length || !html.includes(`page=${page + 1}`)) break;
    }
    return events;
  },
};
