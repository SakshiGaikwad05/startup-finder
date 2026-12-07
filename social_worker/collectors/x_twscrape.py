"""X / Twitter via twscrape (https://github.com/vladkens/twscrape): X's own web GraphQL API, called
with a logged-in account's cookies. No official API key and no paid plan.

RISKS (read before enabling):
- This is against X's Terms of Service. The account whose cookies you use can be rate-limited,
  locked, or suspended at any time. Use a DEDICATED account, never your personal one.
- X changes its internal API often; twscrape then breaks until it ships a fix (pin + update it).
- Keep volume tiny: by default 1 search every ~7 minutes, ~40 results. Don't add more accounts to go
  faster: rotating many accounts is exactly the pattern X bans for.

Setup (once, on the worker machine):
    export TWS_TELEMETRY=0
    twscrape --db data/accounts.db add_cookie sf_bot      # paste "auth_token=...; ct0=..." when asked
    twscrape --db data/accounts.db accounts               # should list sf_bot as active
"""
import contextlib
import logging
import os

os.environ.setdefault("TWS_TELEMETRY", "0")  # twscrape sends anonymous usage stats unless told not to

from config import TWS_DB, X_PER_QUERY_LIMIT, X_PROXY, X_QUERIES, X_QUERIES_PER_TICK  # noqa: E402
from . import CollectorSkipped, first_email, pick_apply_url  # noqa: E402

log = logging.getLogger("collector.x")
_api = None


def _get_api():
    global _api
    if _api is None:
        try:
            from twscrape import API
        except ImportError as exc:
            raise CollectorSkipped("twscrape is not installed (pip install -r requirements.txt)") from exc
        if not os.path.exists(TWS_DB):
            raise CollectorSkipped(f"no twscrape account database at {TWS_DB}; add an account with `twscrape --db {TWS_DB} add_cookie <name>`")
        # raise_when_no_account: if every account is rate-limited or locked, fail this tick instead of
        # sleeping inside twscrape for up to 15 minutes. The main loop then backs off.
        _api = API(TWS_DB, proxy=X_PROXY, raise_when_no_account=True)
    return _api


def _tweet_to_item(t) -> dict | None:
    if getattr(t, "retweetedTweet", None) is not None:
        return None
    user = getattr(t, "user", None)
    username = getattr(user, "username", "") or ""
    links = [getattr(link, "url", "") for link in (getattr(t, "links", None) or [])]
    text = getattr(t, "rawContent", "") or ""
    tid = str(getattr(t, "id_str", "") or getattr(t, "id", ""))
    if not tid or not text:
        return None
    date = getattr(t, "date", None)
    return {
        "source": "x",
        "external_id": tid,
        "url": f"https://x.com/{username or 'i'}/status/{tid}",
        "text": text,
        "author": username,
        "community": "x",
        "posted_at": date.isoformat() if date else None,
        "application_url": pick_apply_url([u for u in links if u]),
        "contact_info": first_email(text),
        "location": getattr(user, "location", None) or None,  # profile location: a weak hint, better than nothing
        "metadata": {"likes": getattr(t, "likeCount", None), "retweets": getattr(t, "retweetCount", None)},
    }


async def collect(state) -> list[dict]:
    api = _get_api()
    from twscrape import NoAccountError

    stats = await api.pool.stats()
    if not stats.get("active", 0):
        raise CollectorSkipped("no active X account in the pool (cookies expired or account locked?)")

    # Rotate through the queries: one (or a few) per tick, so each runs every ~N ticks.
    start = int(state.cursor("x_query_index", 0))
    picked = [(start + i) % len(X_QUERIES) for i in range(min(X_QUERIES_PER_TICK, len(X_QUERIES)))]
    state.set_cursor("x_query_index", (start + len(picked)) % len(X_QUERIES))

    items: list[dict] = []
    for qi in picked:
        q = X_QUERIES[qi]
        try:
            # aclosing releases the account lock promptly if we stop early.
            async with contextlib.aclosing(api.search(q, limit=X_PER_QUERY_LIMIT)) as gen:
                async for t in gen:
                    item = _tweet_to_item(t)
                    if item:
                        items.append(item)
        except NoAccountError as exc:
            raise CollectorSkipped(f"all X accounts are rate-limited or locked: {exc}") from exc
        log.info("X: query %d returned %d posts so far", qi, len(items))
    return items
