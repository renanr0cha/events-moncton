export type Lang = "en" | "fr";
export type Text = { en: string; fr: string };

export const CATEGORIES = [
  "music",
  "stage",
  "comedy",
  "arts",
  "sports",
  "festival",
  "market",
  "learning",
  "community",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const MUNICIPALITIES = ["moncton", "dieppe", "riverview"] as const;
export type Municipality = (typeof MUNICIPALITIES)[number];

/** One date on which an event happens. Times are ISO 8601 with the Moncton offset. */
export interface Occurrence {
  start: string;
  end?: string;
  /** No start time is known (or the event has none). `start` and `end` are then plain dates. */
  allDay?: boolean;
}

export interface Price {
  free: boolean;
  /** Canadian dollars. */
  min?: number;
  max?: number;
}

export interface Venue {
  /** Empty when the source does not say. */
  name: string;
  nameFr?: string;
  address?: string;
  municipality: Municipality;
}

export interface SourceRef {
  id: string;
  /** The page on the source where a person can check this event. */
  url: string;
  /** Person or organization to credit, when it is not the source itself. */
  credit?: string;
}

export type EventStatus = "cancelled" | "postponed" | "rescheduled";
/** "full" is about places in a class, "soldout" about tickets. */
export type Registration = "required" | "none" | "full" | "soldout";

export interface EventRecord {
  id: string;
  title: string;
  /** Only when a source publishes a different French title. */
  titleFr?: string;
  occurrences: Occurrence[];
  venue: Venue;
  category: Category;
  family: boolean;
  price?: Price;
  /** Languages the event is held in, when a source says so. */
  languages?: Lang[];
  /** Ages as the source gives them, e.g. "7-12". */
  ages?: string;
  registration?: Registration;
  status?: EventStatus;
  /** The most official page about the event. */
  url: string;
  sources: SourceRef[];
}

/** What an adapter returns. `finish()` in lib/normalize.ts turns it into an EventRecord. */
export interface RawEvent {
  title: string;
  titleFr?: string;
  occurrences: Occurrence[];
  venue?: string;
  venueFr?: string;
  address?: string;
  city?: string;
  /** Type words or a description from the source. Used to choose a category, then thrown away. */
  hints?: string;
  category?: Category;
  family?: boolean;
  price?: Price;
  languages?: Lang[];
  ages?: string;
  registration?: Registration;
  status?: EventStatus;
  url: string;
  sourceUrl?: string;
  credit?: string;
}

export interface FetchContext {
  now: Date;
  http: Http;
  env: Record<string, string | undefined>;
  log: (message: string) => void;
}

export interface Http {
  /** Polite GET: checks robots.txt, waits between requests to a host, retries once. */
  text(url: string, options?: HttpOptions): Promise<string>;
  json<T>(url: string, options?: HttpOptions): Promise<T>;
}

export interface HttpOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  /** Documented APIs with their own terms are not covered by robots.txt. */
  api?: boolean;
  /** Extra milliseconds to wait between two requests to this host. */
  delay?: number;
}

/**
 * Why a source may be skipped.
 * - open: runs every time
 * - key: needs credentials from the environment
 * - permission: the terms ask for permission first, so it stays off until the owner has it in writing
 * - switch: runs until the owner sets the variable to "off"
 */
export type Gate =
  | { type: "open" }
  | { type: "key"; env: string[] }
  | { type: "permission"; env: string }
  | { type: "switch"; env: string };

export interface Source {
  id: string;
  name: Text;
  homepage: string;
  method: Text;
  gate: Gate;
  /**
   * Where the last good result is kept. "repo" is committed to git. "cache" is for sources whose
   * terms do not allow keeping their content for good (git history is for good).
   */
  storage: "repo" | "cache";
  /** Higher wins when two sources describe the same event. */
  priority: number;
  /** This source collects from others, so it can hold the same event twice. */
  aggregator?: boolean;
  /** Set when everything in this source is put on by the one who publishes it. */
  organizer?: { name: Text; url: string };
  /**
   * Returning nothing is normal for this source. A sudden drop to nothing is still taken for a
   * failure, except with "always": that is for files the owner deletes on purpose.
   */
  mayBeEmpty?: boolean | "always";
  /** Days of answers without any event, or of refusals, before the run turns red. */
  quietDays?: number;
  /** Returns null when there is nothing to do, for example an empty inbox. */
  fetch(ctx: FetchContext): Promise<RawEvent[]>;
}

export interface SourceFile {
  source: string;
  fetchedAt: string;
  events: EventRecord[];
}

/**
 * "quiet": it answers, but has given nothing for so long that somebody should look.
 * "refused": it does not let us in, and its last good list is still young enough to wait.
 */
export type SourceState = "ok" | "quiet" | "refused" | "failed" | "skipped";

export interface SourceStatus {
  id: string;
  state: SourceState;
  /** Why it was skipped or how it failed. */
  reason?: string;
  /** Upcoming events the site currently has from this source. */
  events: number;
  lastAttempt: string;
  lastSuccess?: string;
  /** The first of the answers without any event, when the latest ones had none. */
  emptySince?: string;
}

/** What the site has shown of one event. It outlives the event, so that its page does too. */
export interface ArchiveEntry {
  /** Changes when anything on the page of the event changes. */
  hash: string;
  /** The day of the last change. */
  changed: string;
  /** Left out when a source of the event does not allow keeping it. */
  event?: EventRecord;
}
/** By the last six characters of the event id, which are also the end of its address. */
export type Archive = Record<string, ArchiveEntry>;

export interface StatusFile {
  generatedAt: string;
  sources: SourceStatus[];
}
