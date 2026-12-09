---
title: Reddit Data API for a personal read-only research helper
date: 2026-12-07
question: Can a personal, non-commercial script read Reddit (search a subreddit, read threads) through the official Data API, and on what terms?
confidence: medium on "approval is needed", low on how approvals go for hobbyists
---

# Reddit Data API for a personal read-only research helper

One sonnet web-researcher run. Reddit's own help-center pages (Responsible Builder Policy, Data API Wiki) returned Cloudflare 403 to every fetch, so the access question rests on secondary sources. No mirrors or scrapers were used.

## Answer

New "script" apps are probably **no longer plainly self-serve**. Secondary reports say self-service key creation closed on 11 Nov 2025 and that new credentials need approval under the Responsible Builder Policy, hobby use included. Reddit's Data API Terms (last revised 20 Jul 2026) confirm a restricted regime: use only for an "approved use case". Nobody has verified this from Reddit's own pages, and the reports conflict. **The decisive test is cheap: the user opens reddit.com/prefs/apps in a browser and tries "create another app".**

## Findings

- **Access.** Vendor blogs (tier 4, several sell competing APIs) say self-service closed 11 Nov 2025, existing keys were kept, new users must request access, small personal projects were rejected, waits of 2-4 weeks are mentioned (unverified), and `prefs/apps` sometimes loops. One user in Aug 2026 reported approval but still could not create a script app. Not confirmed by Reddit.
- **Rate limit.** Reddit's archived API wiki: "Clients connecting via OAuth2 may make up to 60 requests per minute." Headers: `X-Ratelimit-Used`, `X-Ratelimit-Remaining`, `X-Ratelimit-Reset`. Vendor blogs claim 100 per minute; use 60. No monthly cap found in primary text. Terms §3.1: Reddit may charge fees; commercial use and "research in excess of rate limits" need a separate agreement.
- **Terms.** [Data API Terms](https://redditinc.com/policies/data-api-terms):
  - §2.4: copying and displaying content only as necessary to run the app; no use "for training a machine learning or AI model" without rightsholder permission.
  - §3.2: no AI training; no use or retention of content beyond the approved use case; delete data not needed for it.
  - §6: on termination, delete cached content and models derived from it.
  - §1.3: accurate contact information.
  - Nothing read bars an LLM reading threads for in-session research with no training and no retention. That is an inference, not Reddit's statement.
- **User-Agent** (archived API wiki): `<platform>:<app ID>:<version string> (by /u/<reddit username>)`. Never fake it. Default agents are heavily limited.
- **Auth: application-only is enough to read.** `POST https://www.reddit.com/api/v1/access_token`, HTTP Basic (client_id : client_secret), body `grant_type=client_credentials` (script or web app) or `grant_type=https://oauth.reddit.com/grants/installed_client` plus `device_id` (installed app). The `password` grant (needs the user's Reddit password) is not required for public reads. API calls go to `https://oauth.reddit.com`. Read-only mode sees Reddit like a logged-out user (PRAW docs).
- **Read endpoints** (from the researcher's memory, not fetched; check against live docs when building):
  - `GET /r/{sub}/search`: `q`, `restrict_sr=1`, `sort` (relevance, hot, top, new, comments), `t`, `limit` (max 100), `after`, `type=link`.
  - `GET /comments/{post_id36}`: `sort`, `limit`, `depth`, `threaded`, `truncate`. Collapsed "more" stubs need `/api/morechildren`.
- **If not self-serve.** Request through Reddit Help (Developer Support). Reported rejection text: submission "is not in compliance with Reddit's Responsible Builder Policy and/or lacks necessary details". Reddit reportedly points hobby cases to Devvit; a separate researcher form is reportedly for principal investigators only (unverified).

## Not verified

- Whether `prefs/apps` lets a new user create a script app today.
- The Responsible Builder Policy text, current limits, and the application form fields.
- Approval rates for hobby users.
- Exact endpoint parameters.

## Sources

1. Data API Terms, https://redditinc.com/policies/data-api-terms, rev. 20 Jul 2026, tier 1
2. Reddit API wiki (archived), https://github.com/reddit-archive/reddit/wiki/API, undated, tier 1
3. Reddit OAuth2 wiki (archived), https://github.com/reddit-archive/reddit/wiki/OAuth2, undated, tier 1
4. PRAW authentication docs, https://praw.readthedocs.io/en/stable/getting_started/authentication.html, tier 2
5. https://www.redditapis.com/reddit-responsible-builder-policy, vendor, 2026, tier 4
6. https://data365.co/blog/reddit-api-pricing, vendor, 2026, tier 4
7. https://openhandle.dev/compare/reddit-api-alternative, vendor, 2026, tier 4
8. https://fetchlayer.dev/blog/reddit-api-closed-2026, vendor, 2026, tier 4
