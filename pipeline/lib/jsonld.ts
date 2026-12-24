import { decodeEntities } from "./text.ts";

export type JsonLd = Record<string, unknown>;

/** All schema.org nodes in a page, with @graph and arrays flattened. */
export function jsonLd(html: string): JsonLd[] {
  const nodes: JsonLd[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") {
      nodes.push(value as JsonLd);
      visit((value as JsonLd)["@graph"]);
    }
  };
  for (const [, body] of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      visit(JSON.parse(body!));
    } catch {
      // One broken block must not hide the others.
    }
  }
  return nodes;
}

export const isEvent = (node: JsonLd) => [node["@type"]].flat().some((t) => typeof t === "string" && /Event$/.test(t));
export const str = (value: unknown) => (typeof value === "string" && value.trim() ? decodeEntities(value.trim()) : undefined);
