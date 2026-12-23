import { defineConfig } from "astro/config";

// Both are set by the workflow for GitHub Pages and by build arguments for Docker.
const site = process.env.SITE_URL || "http://localhost:4321";
const base = process.env.BASE_PATH || "/";

export default defineConfig({
  site,
  base,
  output: "static",
  trailingSlash: "always",
  // Styles and scripts stay in files so the pages work under a strict Content-Security-Policy.
  build: { format: "directory", inlineStylesheets: "never" },
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});
