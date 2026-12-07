"""Reddit hiring posts.

State of Reddit access (December 2026), which is why this is OFF by default:
- Unauthenticated /r/<sub>/new.json answers 403 (since mid-2026).
- Reddit turned off RSS feeds on 13 Nov 2026.
- New Data API (OAuth) apps need approval under the Responsible Builder Policy, and most requests
  are being denied.

Modes (REDDIT_MODE):
- off      default; collector is skipped.
- oauth    you HAVE an approved script app: REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET (+ REDDIT_USERNAME /
           REDDIT_PASSWORD for a script app). Compliant; free tier is ~100 requests/minute.
- session  a dedicated Reddit account's logged-in browser cookie (REDDIT_COOKIE="reddit_session=...; token_v2=...").
           Same risk class as twscrape: against Reddit's terms, the account can be banned, and it can
           stop working without notice. UNVERIFIED from here: test with `python run.py --once --dry-run`.

Either way it's ONE request per tick: /r/a+b+c/new returns the newest posts across all subs.
"""
import logging
import os

import httpx

from config import REDDIT_LIMIT, REDDIT_MODE, REDDIT_SUBREDDITS, USER_AGENT
from . import URL_RE, CollectorSkipped, first_email, pick_apply_url

log = logging.getLogger("collector.reddit")


async def _oauth_headers(client: httpx.AsyncClient) -> dict:
    cid, secret = os.getenv("REDDIT_CLIENT_ID", ""), os.getenv("REDDIT_CLIENT_SECRET", "")
    if not cid or not secret:
        raise CollectorSkipped("REDDIT_MODE=oauth needs REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET")
    user, pw = os.getenv("REDDIT_USERNAME", ""), os.getenv("REDDIT_PASSWORD", "")
    data = {"grant_type": "password", "username": user, "password": pw} if user and pw else {"grant_type": "client_credentials"}
    r = await client.post("https://www.reddit.com/api/v1/access_token", auth=(cid, secret), data=data, headers={"User-Agent": USER_AGENT})
    r.raise_for_status()
    token = r.json().get("access_token")
    if not token:
        raise RuntimeError(f"Reddit OAuth returned no token: {r.text[:200]}")
    return {"Authorization": f"Bearer {token}", "User-Agent": USER_AGENT}


def _to_item(post: dict) -> dict | None:
    if post.get("stickied") or post.get("over_18") or post.get("removed_by_category"):
        return None
    permalink = post.get("permalink") or ""
    if not permalink or not post.get("id"):
        return None
    title = (post.get("title") or "").strip()
    body = (post.get("selftext") or "").strip()
    urls = URL_RE.findall(body) + ([post["url"]] if post.get("url") and not post.get("is_self") else [])
    return {
        "source": "reddit",
        "external_id": post["id"],
        "url": f"https://www.reddit.com{permalink}",
        "title": title,
        "text": f"{title}\n\n{body}".strip() if body else title,
        "author": post.get("author") or "",
        "community": post.get("subreddit") or "",
        "posted_at": post.get("created_utc"),
        "application_url": pick_apply_url(urls),
        "contact_info": first_email(body),
        "metadata": {"score": post.get("score"), "flair": post.get("link_flair_text")},
    }


async def collect(state) -> list[dict]:
    if REDDIT_MODE == "off":
        raise CollectorSkipped("REDDIT_MODE=off (no keyless Reddit access exists right now; see collectors/reddit.py)")
    subs = "+".join(REDDIT_SUBREDDITS)
    async with httpx.AsyncClient(timeout=20, follow_redirects=False) as client:
        if REDDIT_MODE == "oauth":
            headers = await _oauth_headers(client)
            url = f"https://oauth.reddit.com/r/{subs}/new"
        elif REDDIT_MODE == "session":
            cookie = os.getenv("REDDIT_COOKIE", "")
            if not cookie:
                raise CollectorSkipped("REDDIT_MODE=session needs REDDIT_COOKIE")
            headers = {"Cookie": cookie, "User-Agent": USER_AGENT, "Accept": "application/json"}
            url = f"https://www.reddit.com/r/{subs}/new.json"
        else:
            raise CollectorSkipped(f"unknown REDDIT_MODE={REDDIT_MODE!r}")
        r = await client.get(url, params={"limit": REDDIT_LIMIT, "raw_json": 1}, headers=headers)
        if r.status_code in (401, 403):
            raise CollectorSkipped(f"Reddit refused access (HTTP {r.status_code}); session/keys expired or blocked")
        if r.status_code in (301, 302):
            raise CollectorSkipped(f"Reddit redirected to {r.headers.get('location', '?')} (logged out?)")
        r.raise_for_status()
        children = r.json().get("data", {}).get("children", [])
    items = [i for i in (_to_item(c.get("data", {})) for c in children) if i]
    log.info("Reddit (%s): %d posts from %d subreddits", REDDIT_MODE, len(items), len(REDDIT_SUBREDDITS))
    return items
