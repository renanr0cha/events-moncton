# Steps only you can do

Eight sources work without a key. Steps 1 and 2 put the site online, 3 to 5 make sure it is found and
stays up to date, and the rest add events. **Step 6 is a question to a person, and should not wait.**

## 1. Merge

Merge the pull request of the branch `multi-source` into `main`. GitHub only runs a daily schedule
from the default branch, so nothing updates by itself before that. The old packages go away with it,
so the Dependabot alerts close by themselves.

## 2. Put it online (Cloudflare)

1. In the Cloudflare dashboard, open **Account API tokens** in your personal account and choose
   **Create Token**. Under **Permission policies**, open **Custom** and pick **Edit Cloudflare
   Workers**. Limit it to your personal account and to the zone `northedge.app`.
2. Copy the account ID of the same account.
3. On GitHub: **Settings > Secrets and variables > Actions > New repository secret**, twice:
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. **Actions > Refresh events > Run workflow**, on `main`. It reads the sources, builds the site and
   sends it. Without the secrets it does the rest and says that nothing was published.
5. Once, for the domain: in the Worker `events-moncton`, **Settings > Domains & Routes > Add > Custom
   domain**, `events.northedge.app`. Cloudflare makes the DNS record and the certificate.

**Another address?** Add a repository **variable** (not a secret) `SITE_URL` with the new address, such
as `https://events.example.org` (no slash at the end), use the same name in step 5, and run the
workflow again. Canonical links, feeds, calendar files and the sitemap all follow it.

If the step "Save the result" cannot push, `main` is protected. Allow GitHub Actions to bypass that
rule, or remove it. The site is still published, but events that are over and the dates in the
sitemap would no longer be remembered.

### Settings of northedge.app to check

These are for the whole domain in Cloudflare, and some would change what this site promises.

- **AI crawlers** (Security > Settings > Bot traffic): allow Search and Agent, and Training if you want
  it. Turn off the managed robots.txt. Otherwise Cloudflare puts its own rules, which turn some
  assistants away, on top of ours.
- **Email Address Obfuscation**: off for this site. It is on by default, and replaces the contact
  address with a script that the site's security policy does not let in.
- **Bot Fight Mode**: it sets a cookie (`__cf_bm`). The site does not promise to have none, but it is
  good to know.

## 3. Visitor numbers

1. In Cloudflare, **Web Analytics**: add the site, choose the setup **with the JS snippet**, not the
   automatic one, and copy the token out of the snippet. The automatic setup would load a second copy.
2. On GitHub, add a repository **variable** `CLOUDFLARE_ANALYTICS_TOKEN` with it. It is public, since it
   is in every page.
3. Run the workflow. The privacy note on the About page then mentions the analytics by itself.

## 4. Tell the search engines

1. [Google Search Console](https://search.google.com/search-console): add the domain and send
   `https://events.northedge.app/sitemap.xml`. Check there that the site may appear in Google's
   generative AI features.
2. [Bing Webmaster Tools](https://www.bing.com/webmasters): the same sitemap. It can import from
   Search Console.
3. Try two or three event pages in the
   [Rich Results Test](https://search.google.com/test/rich-results).

## 5. Know when it stops

- **A failed run.** GitHub tells the person who last changed the schedule in the workflow file. Check
  that you are told: **GitHub settings > Notifications > System > Actions**.
- **A source that goes silent** turns the run red as well, after 14 days without events (10 for the
  community sheet). The About page shows when each one last answered.
- **A source that refuses the job** keeps its last good list, is marked `refused` in the summary of the
  `refresh` job, and turns the run red once it has not been read for 14 days. The Dieppe Market does
  this to GitHub's servers.
- **The schedule itself.** In public repositories GitHub stops schedules after 60 days without
  activity. The daily run saves its result in a commit, so there is activity every day. GitHub does
  not say in writing whether commits by its own bot count. We found a public repository with nothing
  but such commits for more than two years and a schedule that still runs, so it should hold. If it
  ever stops: **Actions > Refresh events > Enable workflow**. The site itself warns its visitors when it
  is more than three days old.

## 6. Ask the author of the community sheet

The site reads "What's Happening in Greater Moncton", the Google sheet behind the monthly post on
r/moncton, once a day. The sheet is public, and Google's terms allow programs that follow its
robots.txt, as this one does. But the list is somebody's own work, and Google's terms also say that
other people's content needs their permission. **You said that you want the author's OK, and it has not
been asked for yet.**

The posts we found are by **u/radapex**. The sheet does not name anybody, so ask whether it is
theirs. A message you can use:

> Hi! I'm building a free calendar of what's on in Greater Moncton, in English and French. It has no
> ads, but it does carry the name of my company, Northedge, which makes it.
> Your "What's Happening in Greater Moncton" sheet is the best list around. Would you be OK with my
> site reading it by itself, once a day, and adding its events? Only the facts (what, where, when,
> price, link), with credit and a link to your sheet on each one. How would you like to be named? If
> you'd rather not, tell me and I'll take them all down the same day. If you'd prefer to send me the
> table yourself, that works too. Thanks for all the work you put into it.

- **Yes:** add a repository variable `COMMUNITY_SHEET_CREDIT` with the name they want, such as
  `u/their-name`. Until then the credit is "r/moncton".
- **No, or no answer and you would rather wait:** add a repository variable `COMMUNITY_SHEET` with the
  value `off` and run the workflow. Every event that only came from the sheet leaves the site, past
  ones too. What the daily run reads is never saved in git. A few old rows are, as test data: if they
  should go as well, delete `tests/fixtures/sheet-*` and `tests/community-sheet.test.ts`.
- **"I'll send it to you":** set `COMMUNITY_SHEET` to `off` as above, and follow
  [content/community/README.md](../content/community/README.md).

The sheet has a new tab every month, and only the tabs it shows that day are read. Its shape can
change at any time. The job then turns red and says what it did not recognize.

## 7. Ticketmaster key: big shows, Wildcats, casino

This one is worth the ten minutes. The Avenir Centre and the casino do not allow their own sites to
be collected, and most of their events are sold there.

1. Create an account on https://developer.ticketmaster.com and read the terms of use.
2. Copy the **Consumer Key** of the app it creates for you.
3. On GitHub, add the repository secret `TICKETMASTER_API_KEY`.
4. Run the workflow, and check a few events against ticketmaster.ca. This source has only been
   tested with invented answers.

## 8. Reddit's own API, only if you already have an app

Since October 31, 2026 Reddit does not accept new apps for its data API, and the public API is
announced to end in March 2027. That comes from press reports, since Reddit's help pages refuse
automated reading, so have a look yourself at https://support.reddithelp.com. Reading Reddit's pages
without the API is against its rules, and this project does not do it. The sheet has the same list.

If you do have an app from before that date, the secrets are `REDDIT_CLIENT_ID`,
`REDDIT_CLIENT_SECRET` and `REDDIT_USER_AGENT`. The author's OK is needed all the same.

## 9. City of Moncton: written permission

Its calendar is the biggest one missing. The terms of moncton.ca do not allow republishing without
permission, so the source is written and switched off. Write to webmaster@moncton.ca:

> Hello,
>
> I run Events Moncton, a free and independent calendar of events in Moncton, Dieppe and Riverview, in
> English and French. It has no ads. It names my company, Northedge, as its maker. May I list the events of the City's public calendar? I would use
> the facts only (title, date, place, category), link every event to its page on moncton.ca, and name
> the City as the source. A program would read the calendar once a day, about ten pages. No text or
> pictures would be copied. If you offer a feed (iCal, RSS or open data), I would gladly use that.

When you have a yes in writing, keep it, then add a repository **variable** named
`CITY_OF_MONCTON_PERMISSION` with the value `granted`. This source has only been tested with an
invented page.

## 10. Dieppe and Riverview: ask for a feed

Only the next few events on the City of Dieppe's home page can be read, because its full calendar
blocks programs. The Town of Riverview's site blocks them too. The same message works, with a request
for a feed address or for access.

The library's calendars are public feeds meant for subscribers, and they are read once a day from the
address the library publishes. A short note to say so would be polite.

## 11. Mistakes and removals

The site sends people to `https://northedge.app/contact/?about=events-moncton` and gives
support@northedge.app. That page has to be online, and somebody has to read the messages. To take
something off:

- a whole source: remove it from `pipeline/sources/index.ts` and delete its file in `data/sources/`
- the community sheet: `COMMUNITY_SHEET` = `off`
- a pasted table: delete its file in `content/community/`
- Ticketmaster or Reddit: delete the secret and run the workflow
- one event that is over: delete its entry in `data/archive.json`
- one event that is coming up: there is no switch for that. Leave it out in the file of its source,
  in `pipeline/sources/`, or it comes back the next day

## If a run turns red

The site keeps the last good events. The summary of the `refresh` job says which source failed and
why. Once is usually their server. Several days in a row means that the site changed: fix or remove
that source. "Not read for 14 days" means that the site refuses the job: ask the publisher for a way
in, or remove that source.
