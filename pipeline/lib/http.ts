import robotsParser from "robots-parser";
import type { Http, HttpOptions } from "../types.ts";

/** Generic on purpose: says what this is without naming a person. */
export const USER_AGENT = "EventsMonctonBot/1.0 (community events calendar)";

const DEFAULT_DELAY = 1500;
const MAX_DELAY = 20_000;
const TIMEOUT = 30_000;
const MAX_BYTES = 12_000_000;

type Fetch = typeof fetch;

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, url: string) {
    // The query string can hold an API key, so it never reaches a log or the public status file.
    super(`${status} from ${stripQuery(url)}`);
    this.status = status;
  }
}

/** The server answered, and the answer was no: to us, or to where we ask from. */
const REFUSALS = new Set([401, 403, 429, 451]);

/** True as well when it was robots.txt that was refused. */
export const isRefusal = (error: unknown): boolean =>
  error instanceof HttpError ? REFUSALS.has(error.status) : error instanceof Error && isRefusal(error.cause);

const stripQuery = (url: string) => url.replace(/\?.*$/, "");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Robots {
  allowed(url: string): boolean;
  delay: number;
}

export function createHttp(fetchImpl: Fetch = fetch, wait = sleep): Http {
  const robots = new Map<string, Promise<Robots>>();
  const lastHit = new Map<string, number>();

  async function request(url: string, options: HttpOptions): Promise<string> {
    const response = await fetchImpl(url, {
      method: options.method ?? "GET",
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "en-CA, fr-CA;q=0.9", ...options.headers },
      body: options.body,
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!response.ok) throw new HttpError(response.status, url);
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new Error(`Too much data from ${stripQuery(url)}`);
    return text;
  }

  function robotsFor(origin: string): Promise<Robots> {
    let found = robots.get(origin);
    if (!found) {
      found = (async () => {
        const address = `${origin}/robots.txt`;
        try {
          const rules = robotsParser(address, await request(address, {}));
          return {
            allowed: (url: string) => rules.isAllowed(url, USER_AGENT) !== false,
            delay: (rules.getCrawlDelay(USER_AGENT) ?? 0) * 1000,
          };
        } catch (error) {
          // No robots.txt means no rules. A server that cannot answer gets left alone.
          if (error instanceof HttpError && error.status >= 400 && error.status < 500 && error.status !== 403 && error.status !== 429) {
            return { allowed: () => true, delay: 0 };
          }
          throw new Error(`Could not read robots.txt at ${origin}`, { cause: error });
        }
      })();
      robots.set(origin, found);
    }
    return found;
  }

  async function text(url: string, options: HttpOptions = {}): Promise<string> {
    const { origin } = new URL(url);
    let delay = options.delay ?? DEFAULT_DELAY;
    if (!options.api) {
      const rules = await robotsFor(origin);
      if (!rules.allowed(url)) throw new Error(`robots.txt does not allow ${stripQuery(url)}`);
      delay = Math.min(Math.max(delay, rules.delay), MAX_DELAY);
    }
    for (let attempt = 1; ; attempt++) {
      const since = Date.now() - (lastHit.get(origin) ?? 0);
      if (since < delay) await wait(delay - since);
      lastHit.set(origin, Date.now());
      try {
        return await request(url, options);
      } catch (error) {
        // A refusal is an answer. Only server trouble and dropped connections are worth one retry.
        const refused = error instanceof HttpError && error.status < 500;
        if (refused || attempt === 2) throw error;
        await wait(5000);
      }
    }
  }

  return {
    text,
    json: async <T>(url: string, options: HttpOptions = {}) =>
      JSON.parse(await text(url, { ...options, headers: { Accept: "application/json", ...options.headers } })) as T,
  };
}
