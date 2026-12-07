# Live hiring: X / Reddit / Hacker News posts

Hiring posts from social platforms show up in the **Live hiring** tab a few minutes after they're posted.
Users who opt in can also get them as Telegram messages.

```
 ┌──────────── social_worker (Python, small VPS / Docker) ────────────┐
 │  hn       Algolia HN API: "Who is hiring?" thread     every ~10 min │
 │  x        twscrape + 1 dedicated account's cookies     every ~7 min │
 │  reddit   off | oauth (approved app) | session cookie  every ~7 min │
 │  state.json: ids already sent + outbox if the app is down           │
 └───────────────┬─────────────────────────────────────────────────────┘
                 │ POST /api/social-ingest   (x-ingest-secret)
                 ▼
 ┌──────────── Startup Finder (Next.js on Render) ─────────────────────┐
 │ normalize.ts: tech role? hiring (not seeker)? spam? → flags, tags   │
 │ insert … ON CONFLICT DO NOTHING  (source, external_id) + text hash  │
 │ after(): match NEW posts × opted-in users → social_notifications    │
 │          → one Telegram digest per user (max 1 per 15 min)          │
 │ GET /api/social → Live hiring tab · GET /api/social/unseen → badge  │
 └───────────────┬─────────────────────────────────────────────────────┘
                 ▼
        Postgres (Neon): social_hiring_posts, social_ingestion_runs,
        social_notifications, users.alert_prefs / telegram_chat_id
```

Nothing scrapes inside request handlers or `discover()`. The app only receives, filters and stores.

## Sources: what works, and the risks

| Source | How | Keys | Risk | Status (Dec 2026) |
|---|---|---|---|---|
| Hacker News | Official Algolia API, top-level comments of the monthly "Ask HN: Who is hiring?" | none | none | Works. Turn on first |
| X | [twscrape](https://github.com/vladkens/twscrape): X's internal web API with a logged-in account's cookies | your account cookies | **Against X's Terms of Service.** The account can be locked or suspended. Breaks when X changes its API | Works while twscrape keeps up |
| Reddit `oauth` | Official Data API with an approved app | client id/secret | Compliant | New apps need approval, and most requests are denied |
| Reddit `session` | A logged-in account's cookie, `/r/a+b/new.json` | account cookie | Same class as twscrape: against Reddit's terms, possible ban. **Not verified** from here | Experimental |

There is currently no keyless Reddit access. Unauthenticated `.json` returns 403, and Reddit switched off RSS feeds on 13 Nov 2026.
That's why `REDDIT_MODE=off` is the default.

**How to limit the risk (X and Reddit session mode):**
- Use a **dedicated** account: never your personal one, and never one tied to the project's public identity.
- Keep volume low. The defaults are 1 search every ~7 minutes and ~40 results, about 200 requests a day.
  Don't add accounts to go faster: rotating many accounts is the pattern platforms ban.
- Run the worker from a normal residential or VPS IP. If X starts asking for verification, stop the X collector and let the account rest.
- Pin `twscrape` in requirements.txt. When X changes its API, the collector fails, backs off for up to an hour and logs the error, while HN keeps working.
- The site only stores and links public posts. It never posts, likes, DMs or follows.

## Phases (each one ships on its own)

1. **Day 1: app side + Hacker News (no risk).** Deploy the app changes and set `SOCIAL_INGEST_SECRET`.
   Run the worker with `SOCIAL_COLLECTORS=hn`. The tab fills from the current "Who is hiring" thread.
2. **Day 2: X via twscrape.** Add a dedicated account's cookies and set `SOCIAL_COLLECTORS=hn,x`. Watch the logs for a day.
3. **Day 3: alerts.** Create a Telegram bot, set the three `TELEGRAM_*` variables and register the webhook.
4. **Later: Reddit,** only if you get an approved OAuth app (`REDDIT_MODE=oauth`), or if you accept the risk of `session` mode.

## Setup

### App (Render environment)
| Variable | Purpose |
|---|---|
| `SOCIAL_INGEST_SECRET` | Shared with the worker (`openssl rand -hex 32`). Falls back to `CRON_SECRET` if unset |
| `PUBLIC_SITE_URL` | e.g. `https://startup-finder.sakshii.tech`, used for links in Telegram messages |
| `TELEGRAM_BOT_TOKEN` | From @BotFather → /newbot |
| `TELEGRAM_BOT_USERNAME` | The bot's username without `@` |
| `TELEGRAM_WEBHOOK_SECRET` | Random string; Telegram sends it with every update |

Register the webhook once, after deploy:
```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d url=https://startup-finder.sakshii.tech/api/telegram/webhook \
  -d secret_token=$TELEGRAM_WEBHOOK_SECRET -d allowed_updates='["message"]'
```
Tables and columns are created on the next request (`lib/database/schema.sql`, idempotent).

### Worker (any small Linux box: a $4–6/month VPS, Oracle Cloud free tier, or a Raspberry Pi)
```bash
cd social_worker
cp .env.example .env                 # set SOCIAL_INGEST_URL, SOCIAL_INGEST_SECRET, SOCIAL_COLLECTORS
python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt

# X: add the dedicated account (cookies from a logged-in browser: DevTools → Application → Cookies → x.com)
export TWS_TELEMETRY=0
twscrape --db data/accounts.db add_cookie sf_bot     # paste: auth_token=...; ct0=...
twscrape --db data/accounts.db accounts               # should show it as active

python run.py --once --dry-run     # prints what it would send, sends nothing
python run.py --once               # one real send; check the Live hiring tab
```
Run it permanently with **Docker** (`docker compose up -d --build`, with state in `./data`) or **systemd** (`social-worker.service`).
Free platform tiers (Render cron, Vercel) are the wrong fit: they're paid, or they stop long-running processes.

## Filtering (lib/social-hiring/normalize.ts)

A post is stored only if all of these hold:
1. **Platform URL** is the real post URL (x.com/twitter.com status, reddit.com comments, news.ycombinator.com item), over https.
2. **Tech role** is named: engineer/developer/intern/SDE/SWE/ML/AI/data/devops/… (not sales, HR or marketing).
3. **Not a job seeker**: `[For Hire]`, "hire me", "open to work", "I'm looking for a job" are rejected. A `[Hiring]` title wins.
4. **Not spam**: crypto signals, "earn $X per day", paid surveys, Telegram join links.
5. **Hiring score ≥ 3**: a strong signal ("we're hiring", "[Hiring]", "apply here", "send your CV", an ATS link), or HN's who-is-hiring thread.
6. **Posted in the last 30 days.**

Kept posts can carry **flags** that the UI shows as warnings: `unpaid`, `equity_only`, `commission_only`.
Every reject reason is counted in the ingest response, so you can tune the filters from the worker logs.

### X search queries (`social_worker/config.py`, override with `X_QUERIES`)
- Startup hiring: `("we're hiring" OR "now hiring" OR "is hiring") ("software engineer" OR "backend engineer" OR "frontend engineer" OR "full stack")`
- AI roles: `(hiring OR "join our team") ("AI engineer" OR "ML engineer" OR "LLM engineer" OR "founding engineer" OR "applied AI")`
- India and interns: `(hiring OR internship OR "apply now") ("SDE intern" OR "software intern" OR "SDE 1" OR fresher) (India OR remote OR Bengaluru OR Pune OR Hyderabad)`
- Early-stage: `(hiring) (startup OR YC OR "seed stage" OR "series a") (engineer OR developer) (remote OR India)`

All queries add `-"open to work" -"hire me" -"#opentowork" -filter:retweets -filter:replies`. They rotate, one per tick.

## Mapping

| Stored field | X (twscrape Tweet) | Reddit post | HN comment | Used in the UI / matching |
|---|---|---|---|---|
| `external_id` | `id_str` | `id` | `objectID` | dedupe |
| `original_post_url` | `https://x.com/{user}/status/{id}` | `reddit.com{permalink}` | `news.ycombinator.com/item?id=` | "Open post" button |
| `post_content` | `rawContent` | title + selftext | `comment_text` (HTML → text) | card body, skill matching |
| `job_title` | role phrase found in the text | `[Hiring] …` title or role phrase | role segment of `Company \| Role \| …` | card title, role match (40 pts) |
| `hiring_entity` | `@username` | `u/author` | company segment | card subtitle |
| `location`, `location_tags` | "Location:", "Remote (…)", city names; user profile location as a fallback | same | location segments | location match (20 pts) |
| `application_url` | first ATS / form / careers link | same | same | "Apply link in post" |
| `contact_info` | first email in the text | same | same | mailto button |

Scoring reuses `matchJob` (role 40 + skills 30 + location 20 + experience 10). Social posts aren't turned into `JobResult`s on purpose.
They aren't verified openings, and keeping them separate means they never count toward a startup's "verified openings".

## Alerts
- **Opt-in only.** Alerts start when a user connects Telegram (Profile → Live hiring alerts → Connect Telegram → Start in the bot chat).
  They stop with the switch, Disconnect, `/stop` in the bot, or automatically if the user blocks the bot.
- **When:** only for posts that are **new in this ingest**, match the user at or above their threshold (default 65%), and have a location they can take.
- **No duplicates:** `UNIQUE (user_id, post_id, channel)`. Rows are claimed by marking them sent *before* sending, so a crash or a second process can't double-send.
  The trade-off is that a failed send isn't retried.
- **Not spammy:** one digest per user per batch (up to 5 posts, then "…and N more"), at most one every 15 minutes. Pending alerts older than a day are skipped.
- **In-app:** the Live hiring tab shows a count of new matching posts since the user's last visit (polled every 5 minutes) and "New" badges.
- **Email:** not built. Users have no email address in this app, and the project avoids paid email tools.
  If you add it, use an SMTP provider's free tier and the same `social_notifications` table with `channel = 'email'`.

## Ops checklist
- [ ] `SOCIAL_INGEST_SECRET` set on both sides. The worker logs `ingest refused (401)` if they differ.
- [ ] Check `python run.py --once --dry-run` output before the first real run.
- [ ] Health: `SELECT started_at, status, inserted, results FROM social_ingestion_runs ORDER BY id DESC LIMIT 20;`.
      The `results` column shows each collector as ok, skipped or error, with the reason. The tab header shows "Last checked …".
- [ ] Alerts: `SELECT status, count(*) FROM social_notifications GROUP BY 1;`.
- [ ] Storage: posts are small. If you want a cap, delete rows older than 60 days, e.g. from a monthly cron.
- [ ] Failure handling: each collector backs off on its own (doubling, up to 1 hour). Posts wait in the outbox while the app is down.
      systemd and Docker restart a crashed worker. The X account is never retried in a tight loop.
- [ ] If X locks the account: stop the X collector (`SOCIAL_COLLECTORS=hn`), and don't log in again from the worker IP for a few days.
- [ ] Spend: $0 in API fees. The only cost is the VPS, if you use one.

## What NOT to do
- Don't merge DevHunt (or any scraper collection) wholesale. Its LinkedIn, Wellfound, Nitter and Bing paths are left out on purpose.
- Don't scrape LinkedIn or Wellfound: they need a login and their terms forbid it (same rule as the rest of this project).
- Don't run twscrape inside `discover()`, an API route, or on dashboard clicks. Serverless cold starts plus per-click scraping is the fastest way to get banned.
- Don't add more X accounts to go faster, and don't buy aged accounts or proxies to dodge limits.
- Don't treat social posts as verified jobs, and don't merge them into the `jobs` table.
- Don't send alerts for old posts, or to users who didn't opt in.
