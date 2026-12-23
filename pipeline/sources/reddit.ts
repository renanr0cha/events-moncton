import type { FetchContext, RawEvent, Source } from "../types.ts";
import { parseEventTable, referenceDate } from "../lib/table.ts";

/** Fits "What's Happening in Greater Moncton - April 16-30, 2025" and small changes to it. */
export const TITLE = /what.{0,3}s\s+(happening|on|going on)\b.*\bmoncton|moncton.*\bevents?\b.*(month|week|january|february|march|april|may|june|july|august|september|october|november|december)/i;

export interface RedditListing {
  data: {
    children: {
      data: {
        title: string;
        author: string;
        selftext: string;
        permalink: string;
        created_utc: number;
        subreddit?: string;
        removed_by_category?: string | null;
      };
    }[];
  };
}

const MAX_AGE_DAYS = 45;

export function parseRedditListing(listing: RedditListing, now: Date, log: (m: string) => void = () => {}): RawEvent[] {
  const oldest = now.getTime() / 1000 - MAX_AGE_DAYS * 86400;
  return listing.data.children
    .map((c) => c.data)
    .filter((p) => TITLE.test(p.title) && p.created_utc > oldest && !p.removed_by_category && p.selftext.includes("|") && p.author !== "[deleted]")
    .flatMap((post) => {
      const { events, rows, skipped } = parseEventTable(post.selftext, {
        reference: referenceDate(post.title, new Date(post.created_utc * 1000)),
        permalink: `https://www.reddit.com${post.permalink}`,
        author: `u/${post.author}`,
      });
      log(`"${post.title}": ${events.length} of ${rows} rows read`);
      skipped.forEach((s) => log(`  could not read: ${s}`));
      if (rows && events.length < rows * 0.6) throw new Error(`Only ${events.length} of ${rows} table rows could be read`);
      return events;
    });
}

/**
 * Official API only. Reddit stopped accepting new API applications on October 31, 2026 and has
 * announced the end of public API access in March 2027, so this works only for an owner who
 * already has an approved app. The other way in is content/community (see its README).
 */
export const reddit: Source = {
  id: "reddit",
  name: { en: "r/moncton monthly table", fr: "Tableau mensuel de r/moncton" },
  homepage: "https://www.reddit.com/r/moncton/",
  method: { en: "Official Reddit API", fr: "API officielle de Reddit" },
  gate: { type: "key", env: ["REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET", "REDDIT_USER_AGENT"] },
  // Reddit requires deleting what its users delete, so nothing from it goes into git history.
  storage: "cache",
  priority: 40,
  mayBeEmpty: true,
  async fetch({ http, env, now, log }: FetchContext) {
    const agent = { "User-Agent": env.REDDIT_USER_AGENT! };
    const basic = Buffer.from(`${env.REDDIT_CLIENT_ID}:${env.REDDIT_CLIENT_SECRET}`).toString("base64");
    const { access_token } = await http.json<{ access_token?: string }>("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      api: true,
      headers: { ...agent, Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!access_token) throw new Error("Reddit did not give an access token");
    const query = new URLSearchParams({ q: "title:happening moncton", restrict_sr: "1", sort: "new", t: "year", limit: "25", raw_json: "1" });
    const listing = await http.json<RedditListing>(`https://oauth.reddit.com/r/moncton/search?${query}`, {
      api: true,
      headers: { ...agent, Authorization: `Bearer ${access_token}` },
    });
    return parseRedditListing(listing, now, log);
  },
};
