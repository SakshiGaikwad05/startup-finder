"""Hacker News "Ask HN: Who is hiring?" via the public Algolia HN API (free, no key, no login).

The safest source here: an official, documented, keyless API, and every top-level comment in the
monthly thread is a job post by convention ("Company | Role | Location | Remote | ...").
"""
import logging
import time

import httpx

from config import HN_ALGOLIA, USER_AGENT
from . import URL_RE, first_email, pick_apply_url

log = logging.getLogger("collector.hn")


async def _latest_thread(client: httpx.AsyncClient) -> dict | None:
    r = await client.get(f"{HN_ALGOLIA}/search_by_date", params={"tags": "story,author_whoishiring", "hitsPerPage": 10})
    r.raise_for_status()
    for hit in r.json().get("hits", []):
        if (hit.get("title") or "").lower().startswith("ask hn: who is hiring"):
            return hit
    return None


async def collect(state) -> list[dict]:
    async with httpx.AsyncClient(timeout=20, headers={"User-Agent": USER_AGENT}) as client:
        thread = await _latest_thread(client)
        if not thread:
            log.info("no 'Who is hiring' thread found")
            return []
        story_id = int(thread["objectID"])
        # First run on a thread: take its last 3 days. Afterwards: only comments newer than the cursor.
        key = f"hn_since_{story_id}"
        since = int(state.cursor(key, time.time() - 3 * 86400))
        items: list[dict] = []
        newest = since
        for page in range(5):  # at most 500 comments a tick
            r = await client.get(
                f"{HN_ALGOLIA}/search_by_date",
                params={
                    "tags": f"comment,story_{story_id}",
                    "numericFilters": f"created_at_i>{since}",
                    "hitsPerPage": 100,
                    "page": page,
                },
            )
            r.raise_for_status()
            hits = r.json().get("hits", [])
            for h in hits:
                if h.get("parent_id") != story_id:  # replies to job posts aren't job posts
                    continue
                text = h.get("comment_text") or ""
                if not text:
                    continue
                created = int(h.get("created_at_i") or 0)
                newest = max(newest, created)
                urls = URL_RE.findall(text.replace("&#x2F;", "/"))
                items.append(
                    {
                        "source": "hn",
                        "external_id": str(h["objectID"]),
                        "url": f"https://news.ycombinator.com/item?id={h['objectID']}",
                        "text": text,
                        "author": h.get("author") or "",
                        "community": "whoishiring",
                        "posted_at": created or None,
                        "application_url": pick_apply_url(urls),
                        "contact_info": first_email(text.replace("&#x40;", "@")),
                        "metadata": {"parent_id": story_id},
                    }
                )
            if len(hits) < 100:
                break
        state.set_cursor(key, newest)
        log.info("HN: %d new top-level posts in thread %s", len(items), story_id)
        return items
