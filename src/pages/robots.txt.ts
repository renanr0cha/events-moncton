import type { APIRoute } from "astro";
import { absolute, fileUrl } from "../lib/urls.ts";

/**
 * The crawlers that let assistants find a page or open it for somebody. "*" already lets them in.
 * They are named because some look for their own name, and so that nobody has to guess. Each name
 * comes from its owner's documentation, listed in README.md.
 */
const ASSISTANTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Googlebot",
  "bingbot",
  "Applebot",
  "DuckAssistBot",
  "MistralAI-Index",
  "MistralAI-User",
  "Amzn-SearchBot",
  "Amzn-User",
  "meta-webindexer",
  "meta-externalfetcher",
];

export const GET: APIRoute = () =>
  new Response(
    [
      "User-agent: *",
      "Allow: /",
      "",
      "# Assistants that look things up for people are welcome too. See /llms.txt",
      ...ASSISTANTS.map((name) => `User-agent: ${name}`),
      "Allow: /",
      "",
      `Sitemap: ${absolute(fileUrl("sitemap.xml"))}`,
      "",
    ].join("\n"),
  );
