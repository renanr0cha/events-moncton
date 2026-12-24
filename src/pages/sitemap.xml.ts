import type { APIRoute } from "astro";
import { changedOn } from "../lib/data.ts";
import { LANGS } from "../lib/i18n.ts";
import { allPages } from "../lib/pages.ts";
import { absolute, href } from "../lib/urls.ts";

export const GET: APIRoute = () => {
  // Events that are over keep their page, but there is no reason to send anyone there.
  const urls = allPages.filter((page) => !(page.page === "event" && page.past)).flatMap((page) => {
    const changed = changedOn(page);
    const links = [...LANGS.map((l) => [l, l] as const), ["x-default", "en"] as const].map(([code, l]) => `<xhtml:link rel="alternate" hreflang="${code}" href="${absolute(href(page, l))}"/>`).join("");
    return LANGS.map((l) => `<url><loc>${absolute(href(page, l))}</loc>${changed ? `<lastmod>${changed}</lastmod>` : ""}${links}</url>`);
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
