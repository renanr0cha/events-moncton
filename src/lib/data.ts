import { CATEGORIES, type EventRecord, type Occurrence } from "../../pipeline/types.ts";
import { addDays, dateOf, timeOf, today, weekday } from "../../pipeline/lib/time.ts";
import { loadEvents, loadStatus, pathsIn } from "../../pipeline/store.ts";
import type { Topic } from "./urls.ts";

// This module is bundled during the build, so files are found from the folder the build runs in.
const paths = pathsIn(process.cwd());

export const now = process.env.BUILD_NOW ? new Date(process.env.BUILD_NOW) : new Date();
export const TODAY = today(now);
export const events = await loadEvents(now, paths);
export const status = await loadStatus(paths);
export const updatedAt = status?.generatedAt ?? now.toISOString();

export interface Item {
  event: EventRecord;
  occurrence: Occurrence;
}
export interface Day {
  date: string;
  items: Item[];
}

/** Every date in the list, in order. Events without a time come after the ones that have one. */
export function items(list: EventRecord[]): Item[] {
  const key = (i: Item) => `${dateOf(i.occurrence.start)} ${timeOf(i.occurrence.start) || "99"} ${i.event.title}`;
  return list
    .flatMap((event) => event.occurrences.map((occurrence) => ({ event, occurrence })))
    .sort((a, b) => key(a).localeCompare(key(b)));
}

/** Started before today and still on, such as an exhibition. */
export const ongoing = (list: Item[]) => list.filter((i) => dateOf(i.occurrence.start) < TODAY);

export function daysOf(list: Item[], from = TODAY, to = "9999"): Day[] {
  const days = new Map<string, Item[]>();
  for (const item of list) {
    const date = dateOf(item.occurrence.start);
    if (date < from || date > to) continue;
    const day = days.get(date);
    if (day) day.push(item);
    else days.set(date, [item]);
  }
  return [...days].map(([date, dayItems]) => ({ date, items: dayItems }));
}

export const dateRange = (from: string, length: number) => Array.from({ length }, (_, i) => addDays(from, i));

export function monthDates(month: string): string[] {
  const first = `${month}-01`;
  return dateRange(first, 31).filter((d) => d.startsWith(month) && d >= TODAY);
}

/** The current weekend from Friday on, the coming one before that. `ahead` counts weekends. */
export function weekendOf(date: string, ahead = 0): { friday: string; sunday: string } {
  const wd = weekday(date);
  const friday = addDays(date, (wd === 0 ? -2 : 5 - wd) + ahead * 7);
  return { friday, sunday: addDays(friday, 2) };
}

const EVENING = "17:00";
export function weekendDays(list: Item[], ahead = 0): Day[] {
  const { friday, sunday } = weekendOf(TODAY, ahead);
  return daysOf(list, friday > TODAY ? friday : TODAY, sunday)
    .map((day) => ({
      ...day,
      items: day.date === friday ? day.items.filter((i) => i.occurrence.allDay || timeOf(i.occurrence.start) >= EVENING) : day.items,
    }))
    .filter((day) => day.items.length);
}

/** Months that have events, this month always included. */
export const months = [...new Set([TODAY.slice(0, 7), ...items(events).map((i) => dateOf(i.occurrence.start).slice(0, 7))])]
  .filter((m) => m >= TODAY.slice(0, 7))
  .sort();

export const TOPIC_LIST: Topic[] = ["free", "family", ...CATEGORIES];
export const inTopic = (event: EventRecord, topic: Topic) =>
  topic === "free" ? Boolean(event.price?.free) : topic === "family" ? event.family : event.category === topic;
