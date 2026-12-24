import { events, months, past, TOPIC_LIST } from "./data.ts";
import type { PageRef } from "./urls.ts";

export const allPages: PageRef[] = [
  { page: "home" },
  { page: "today" },
  { page: "weekend" },
  { page: "subscribe" },
  { page: "about" },
  ...months.map((month) => ({ page: "month" as const, month })),
  ...TOPIC_LIST.map((topic) => ({ page: "topic" as const, topic })),
  ...events.map((event) => ({ page: "event" as const, event })),
  ...past.map((event) => ({ page: "event" as const, event, past: true })),
];
