import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { FetchContext, Http } from "../pipeline/types.ts";

/** All tests run as if it were this moment: Wednesday, December 23, 2026, 8 a.m. in Moncton. */
export const NOW = new Date("2026-12-23T12:00:00Z");

export const fixture = (name: string) => readFileSync(join(import.meta.dirname, "fixtures", name), "utf8");
export const jsonFixture = <T>(name: string) => JSON.parse(fixture(name)) as T;

/** Answers from a map of URL prefix to body, and refuses everything else. */
export function fakeHttp(pages: Record<string, string>): Http & { calls: string[] } {
  const calls: string[] = [];
  const text = async (url: string) => {
    calls.push(url);
    const key = Object.keys(pages)
      .filter((k) => url.startsWith(k))
      .sort((a, b) => b.length - a.length)[0];
    if (key === undefined) throw new Error(`404 from ${url}`);
    return pages[key]!;
  };
  return { calls, text, json: async <T>(url: string) => JSON.parse(await text(url)) as T };
}

export const context = (http: Http, env: FetchContext["env"] = {}): FetchContext => ({ now: NOW, http, env, log: () => {} });
