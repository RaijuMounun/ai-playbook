# Reddit helper (spec, awaiting approval)

Status: **shelved 2026-12-08** (see the decision entry of that date); never approved, not built. Kept in case Reddit access is picked up later. Build only after the user approves this spec **and** has working API credentials (see "Prerequisite"). Evidence: [../research/2026-12-07-reddit-data-api.md](../research/2026-12-07-reddit-data-api.md).

## Goal

`research:web-researcher` can read reddit.com through Reddit's official Data API: search posts in a subreddit, read one thread with its top comments. Output is JSON on stdout. The researcher calls it with Bash. No scraping, no mirrors.

## Prerequisite (user)

Register a Reddit app at reddit.com/prefs/apps (type "script"; the redirect URI can be `http://localhost:8080`). If Reddit now requires approval, apply through Reddit Help (Developer Support) with an honest use case: personal, non-commercial, read-only, no storage, no AI training. Then set these in the user's own environment, never in the repo or in chat:

- `REDDIT_CLIENT_ID`
- `REDDIT_CLIENT_SECRET`
- `REDDIT_USERNAME` (only used in the User-Agent string, not for login)

## Interface

`node plugins/research/scripts/reddit.js <command> [options]`

- `search --sub <name> --q <query> [--sort relevance|top|new|comments] [--time hour|day|week|month|year|all] [--limit N]` (default 10, max 25)
  → `{"query":…,"posts":[{"id","title","author","score","num_comments","created_utc","url","permalink","selftext_excerpt"}]}`
- `thread --id <post_id or permalink or URL> [--sort top|best|new] [--max-comments N] [--depth D]` (defaults 30 and 3)
  → `{"post":{…full selftext…},"comments":[{"author","score","depth","body"}],"truncated":true|false}`
- Errors: JSON `{"error":…}` on stderr, exit code 1. A missing variable names the variable, never prints values.

## Behaviour

- Auth: application-only (`grant_type=client_credentials`, HTTP Basic). No Reddit password is ever used. Token cached in memory only for the process.
- Requests go to `https://oauth.reddit.com` with User-Agent `windows:ai-playbook-research:0.1.0 (by /u/<REDDIT_USERNAME>)`.
- Respects `X-Ratelimit-Remaining`; stops with an error rather than retrying hard (limit 60/min). Max 3 requests per thread read (no `morechildren` expansion in v1; sets `truncated`).
- Stores nothing: no files, no cache. Terms require not retaining content beyond the approved use. The researcher quotes at most a few short lines in reports.
- No dependencies (Node 24 `fetch`). Unit tests with a stubbed `fetch`; live test on a public subreddit (r/unixporn) once credentials exist.

## Routing rule (research plugin)

Add to the `web-researcher` agent file and the SessionStart policy text: for `reddit.com` URLs or Reddit-focused questions, use the helper through Bash (WebFetch and plain curl are refused by Reddit and must not be worked around). If the variables are unset, report "Reddit not readable: credentials missing" under Not verified instead of trying other routes.

## Open points

- Reddit approval may be denied for a hobby project; then this spec is shelved and the decision entry says what to do instead (see research file, alternatives).
- Thread comment trees are cut at `--max-comments`; deeper expansion is a later version if needed.
