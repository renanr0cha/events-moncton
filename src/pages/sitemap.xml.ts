import type { APIRoute } from "astro";
import { updatedAt } from "../lib/data.ts";
import { LANGS } from "../lib/i18n.ts";
import { allPages } from "../lib/pages.ts";
import { absolute, href } from "../lib/urls.ts";

export const GET: APIRoute = () => {
  const urls = allPages.flatMap((page) => {
    const links = LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${absolute(href(page, l))}"/>`).join("");
    return LANGS.map((l) => `<url><loc>${absolute(href(page, l))}</loc><lastmod>${updatedAt.slice(0, 10)}</lastmod>${links}</url>`);
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
