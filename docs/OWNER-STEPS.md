# Steps only you can do

Nothing here is needed for the first run: seven sources work without a key. Steps 1 and 2 put the
site online. The others add events.

## 1. Merge

Push the branch `multi-source`, open a pull request, and merge it into `main`. The old packages go
away with it, so the Dependabot alerts close by themselves within a few minutes.

## 2. Put it online

Choose one.

### GitHub Pages (free, nothing to maintain)

1. On GitHub: **Settings > Pages > Build and deployment > Source: GitHub Actions**.
2. **Actions > Refresh events > Run workflow**, on `main`.
3. The address is in the `publish` job, normally `https://renanr0cha.github.io/events-moncton/`.
4. Your own domain: fill in **Settings > Pages > Custom domain**, add the DNS record GitHub shows,
   and run the workflow again so that the links use it.

If the step "Save the result" cannot push, `main` is protected. Allow GitHub Actions to bypass that
rule, or remove it.

### Coolify

1. Check the free disk space of the VPS first (`df -h`). It filled up once from many deployments.
2. New application from this repository, branch `main`, build pack **Dockerfile**, port **8080**,
   health check path `/healthz`.
3. Build arguments: `SITE_URL=https://your-domain` (no slash at the end). Leave `BASE_PATH` out.
4. The workflow still gathers the events and commits them to `main` every day. With automatic
   deployment on, that commit rebuilds the site. Turn on image cleanup, since this is one image a day.

Events from Ticketmaster are not in the repository (see step 3), so this version does not show them.

## 3. Ticketmaster key: big shows, Wildcats, casino

This one is worth the ten minutes. The Avenir Centre and the casino do not allow their own sites to
be collected, and most of their events are sold there.

1. Create an account on https://developer.ticketmaster.com and read the terms of use.
2. Copy the **Consumer Key** of the app it creates for you.
3. On GitHub: **Settings > Secrets and variables > Actions > New repository secret**, named
   `TICKETMASTER_API_KEY`.
4. Run the workflow, and check a few events against ticketmaster.ca. This source has only been
   tested with invented answers.

## 4. The monthly table from r/moncton

It is posted as "What's Happening in Greater Moncton". The posts we found are by **u/radapex**.

Since October 31, 2026 Reddit does not accept new apps for its data API, and the public API is
announced to end in March 2027. That comes from press reports of Reddit's announcements, since
Reddit's help pages refuse automated reading, so have a look yourself at https://support.reddithelp.com.
Reading Reddit's pages without the API is against its rules, and this project does not do it.

So the table comes in by hand, twice a month, with its author's agreement:

1. Ask the author. A message you can use:

   > Hi! I'm building a free, ad-free calendar of what's on in Greater Moncton, in English and
   > French. Your monthly table is the best list around. Would you be OK with me adding its events,
   > with credit to you and a link to your post on each one? Only the facts (what, where, when, price,
   > link). I can take them down whenever you ask. And if it's easier for you, you could send me the
   > table directly. Thanks for all the work you put into it.

2. If the answer is yes, follow [content/community/README.md](../content/community/README.md). It is
   a copy and paste.

If you already have a Reddit app from before that date, add the secrets `REDDIT_CLIENT_ID`,
`REDDIT_CLIENT_SECRET` and `REDDIT_USER_AGENT` (the form Reddit asks for is
`web:events-moncton:v1.0 (by /u/your-name)`), and the site reads the post by itself until the API
closes. Ask the author all the same. Whether Reddit answers from GitHub's servers has not been
tested. If it refuses, use the table above.

## 5. City of Moncton: written permission

Its calendar is the biggest one missing. The terms of moncton.ca do not allow republishing without
permission, so the source is written and switched off. Write to webmaster@moncton.ca:

> Hello,
>
> I run Events Moncton, a free, independent and ad-free calendar of events in Moncton, Dieppe and
> Riverview, in English and French. May I list the events of the City's public calendar? I would use
> the facts only (title, date, place, category), link every event to its page on moncton.ca, and name
> the City as the source. A program would read the calendar once a day, about ten pages. No text or
> pictures would be copied. If you offer a feed (iCal, RSS or open data), I would gladly use that.

When you have a yes in writing, keep it, then add a repository **variable** (not a secret) named
`CITY_OF_MONCTON_PERMISSION` with the value `granted`. This source has only been tested with an
invented page.

## 6. Dieppe and Riverview: ask for a feed

Only the next few events on the City of Dieppe's home page can be read, because its full calendar
blocks programs. The Town of Riverview's site blocks them too. The same message works, with a request
for a feed address or for access.

The library's calendars are public feeds meant for subscribers, and they are read once a day from the
address the library publishes. A short note to say so would be polite.

## 7. The address for mistakes and removals

The site gives support@northedge.app. Make sure somebody reads it. To take an event or a source off:

- a whole source: remove it from `pipeline/sources/index.ts` and delete its file in `data/sources/`
- the r/moncton table: delete its file in `content/community/`
- Ticketmaster or Reddit: delete the secret and run the workflow

## If a run turns red

The site keeps the last good events. The summary of the `refresh` job says which source failed and
why. Once is usually their server. Several days in a row means that the site changed: fix or remove
that source.
