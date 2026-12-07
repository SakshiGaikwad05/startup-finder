"""Collectors return raw post dicts in the shape POST /api/social-ingest expects:

    {source, external_id, url, title?, text, author?, community?, posted_at?, application_url?,
     contact_info?, location?, company?, metadata?}

They don't filter much: hiring/spam filtering happens once, on the server (lib/social-hiring/normalize.ts),
so the rules live in one place and are covered by `npm test`. Collectors only drop obvious junk to
keep payloads small.
"""
import re

from .base import CollectorSkipped  # noqa: F401

URL_RE = re.compile(r"https?://[^\s<>\]\[()\"']+", re.IGNORECASE)
EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
APPLY_HOSTS = re.compile(
    r"greenhouse\.io|lever\.co|ashbyhq\.com|workable\.com|wellfound\.com|ycombinator\.com/companies|"
    r"forms\.gle|docs\.google\.com/forms|typeform\.com|tally\.so|notion\.site|/careers|/jobs|/apply",
    re.IGNORECASE,
)


def pick_apply_url(urls: list[str]) -> str:
    for u in urls:
        if APPLY_HOSTS.search(u):
            return u.rstrip(".,)")
    return ""


def first_email(text: str) -> str:
    m = EMAIL_RE.search(text or "")
    return m.group(0) if m else ""
