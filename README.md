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

## Sources

| Source | How it is read | Runs |
| --- | --- | --- |
| Capitol Theatre | schema.org data in each show page | always |
| Riverview Arts Centre | public events page | always |
| Moncton Public Library | public calendar feeds (iCalendar) | always |
| Dieppe Market | data in the public events page | always |
| City of Dieppe | next events on the home page | always |
| Downtown Moncton Centre-ville | calendar API of the site | always |
| Artsdata | open data query (SPARQL) | always |
| What's Happening in Greater Moncton, the sheet behind the monthly r/moncton post | the published Google sheet, the tabs it lists that day | until `COMMUNITY_SHEET` is `off` |
| The same list, pasted by hand | files in `content/community/` | when there is a file |
| Ticketmaster | official Discovery API | with a key |
| r/moncton | official Reddit API | with a key |
| City of Moncton | public events calendar | with written permission |

The community sheet is the work of the person who keeps it. The owner of this site wants that
person's agreement, and [docs/OWNER-STEPS.md](docs/OWNER-STEPS.md) has the message to send and what to
switch off if the answer is no. Its events are credited, link to the sheet, and are not
kept in git, apart from a few old rows that the tests use.

## How it works

- `pipeline/sources/` has one file per source. Each returns raw events. Everything after that is
  shared: Moncton time, venue and town, category, price, language, duplicates.
- `data/` holds the last good result of every source, and `data/status.json` says how the last run
  went.
- `.cache/` does the same for sources whose content should not be kept in git.
- `src/` is the site, built with [Astro](https://astro.build).
- `.github/workflows/refresh.yml` runs every day: it reads the sources, builds the site, and sends it
  to Cloudflare. `wrangler.jsonc` and `public/_headers` are the settings of the hosting. No code runs
  on the server.

### When something breaks

A source is checked strictly. A renamed column, a new kind of tab name, a date that cannot be read or
a page that is not what it should be makes the source fail as a whole: its last good list stays on the
site and the job turns red. The job also turns red when a source still answers but has had no events
for 14 days (10 for the community sheet).

A site that refuses the program (401, 403, 429 or 451) is different: some of them turn away GitHub's
servers, and there is nothing to fix. Its last good list stays, the job summary and the About page say
that it was refused, and the job only turns red once it has not been read for 14 days. That goes for
the sources that are open to everybody. Where a key or somebody's agreement is behind it, a refusal
turns the job red at once.

The About page shows when each source last answered. If the daily job itself stops, every page says
so after three days.

### Events that are over

Their pages stay up for 180 days, say that the event has passed, and leave the lists, the feeds and
the sitemap. After that the address answers 404. An event that its source takes back before its day
goes away at once. `data/archive.json` keeps these events, and the day each page last changed, which
is the `lastmod` in the sitemap.

### Search engines and assistants

- Every page has its own title and description, a canonical address, its other language, and
  structured data: `Event` on event pages, following
  [Google's rules](https://developers.google.com/search/docs/appearance/structured-data/event), and
  `ItemList` on lists. What a source does not say (price, end, picture, organizer) is left out.
- `robots.txt` lets everybody in and names the crawlers that search and fetch pages for assistants.
  The names come from [OpenAI](https://developers.openai.com/api/docs/bots),
  [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler),
  [Perplexity](https://docs.perplexity.ai/guides/bots),
  [Google](https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers),
  [Apple](https://support.apple.com/en-us/119829),
  [DuckDuckGo](https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot),
  [Mistral](https://docs.mistral.ai/robots), [Amazon](https://developer.amazon.com/amazonbot) and
  [Meta](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers). Microsoft's page
  could not be read by a program, so `bingbot` comes from search results about it.
- `llms.txt` describes the site, its lists and its feeds. The lists are plain HTML and need no
  JavaScript.

### Settings of the build

| Variable | What it does |
| --- | --- |
| `SITE_URL` | Address of the site, for canonical links, feeds, calendar files and the sitemap. `https://events.northedge.app` when empty. |
| `CLOUDFLARE_ANALYTICS_TOKEN` | Site token of Cloudflare Web Analytics. Nothing is loaded when empty. |

`.env.example` lists the settings of the sources.

## Adding a source

Read its robots.txt and terms first. If they do not allow it, ask, or leave it out. Prefer a feed
(iCalendar, RSS, schema.org, an API) to a page. Then copy the closest file in `pipeline/sources/`,
add it to `index.ts`, and write a test with a small invented or trimmed fixture. Facts only: no
descriptions, no pictures.

## Mistakes and removals

Use the [contact page](https://northedge.app/contact/?about=events-moncton) or write to
support@northedge.app. The site is made by [Northedge](https://northedge.app).

## Licence

The code is under the [MIT licence](LICENSE.txt). The events belong to the people who organize them.
