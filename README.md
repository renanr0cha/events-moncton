# Events Moncton

What's on in Moncton, Dieppe and Riverview, in English and French. The site fills itself: once a day
a program reads public calendars, joins the listings that describe the same event, and builds a
static site.

![The home page of Events Moncton](public/og-en.png)

## Run it

Node 24 or newer.

```sh
npm ci
npm run dev        # the site, with the data in data/
npm run refresh    # read the sources again (about two minutes, it waits between requests)
npm run check      # lint, types, tests and build
```

`npm run refresh -- library capitol` reads only the sources you name.

## How it works

- `pipeline/sources/` has one file per source. Each returns raw events. Everything after that is
  shared: Moncton time, venue and town, category, price, language, duplicates.
- `data/` holds the last good result of every source, and `data/status.json` says how the last run
  went. A source that fails keeps its last good result and turns the job red.
- `.cache/` does the same for sources whose terms do not allow keeping their content in git.
- `src/` is the site, built with [Astro](https://astro.build).
- `content/community/` is where the monthly table from r/moncton goes in, with its author's
  permission.
- `.github/workflows/refresh.yml` runs every day, and publishes to GitHub Pages once that is on.
  The `Dockerfile` builds the same site for a server.

To set it up, see [docs/OWNER-STEPS.md](docs/OWNER-STEPS.md).

## Adding a source

Read its robots.txt and terms first. If they do not allow it, ask, or leave it out. Prefer a feed
(iCalendar, RSS, schema.org, an API) to a page. Then copy the closest file in `pipeline/sources/`,
add it to `index.ts`, and write a test with a small invented or trimmed fixture. Facts only: no
descriptions, no pictures.

## Mistakes and removals

Write to support@northedge.app.

## Licence

The code is under the [MIT licence](LICENSE.txt). The events belong to the people who organize them.
