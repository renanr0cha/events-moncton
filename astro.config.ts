import { defineConfig } from "astro/config";

export default defineConfig({
  // The one place for the address of the site: canonical links, feeds, calendar files, sitemap.
  site: process.env.SITE_URL || "https://events.northedge.app",
  output: "static",
  trailingSlash: "always",
  // Styles and scripts stay in files so the pages work under a strict Content-Security-Policy.
  build: { format: "directory", inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});
