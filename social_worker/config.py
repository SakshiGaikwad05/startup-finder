"""Worker settings. Everything comes from environment variables so the same image runs anywhere."""
import os


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


def _list(name: str, default: list[str]) -> list[str]:
    raw = os.getenv(name, "").strip()
    return [x.strip() for x in raw.split(",") if x.strip()] if raw else default


# Where to send posts (Startup Finder) and the shared secret (SOCIAL_INGEST_SECRET on the app side).
INGEST_URL = os.getenv("SOCIAL_INGEST_URL", "").strip()
INGEST_SECRET = os.getenv("SOCIAL_INGEST_SECRET", "") or os.getenv("CRON_SECRET", "")

DATA_DIR = os.getenv("WORKER_DATA_DIR", os.path.join(os.path.dirname(__file__), "data"))
USER_AGENT = os.getenv(
    "WORKER_USER_AGENT",
    "DailyStartupFinderSocialWorker/2.0 (+https://startup-finder.sakshii.tech; low-volume hiring-post reader)",
)

# Which collectors run: any of x, reddit, hn.
ENABLED = _list("SOCIAL_COLLECTORS", ["hn", "x", "reddit"])

# Poll intervals in seconds (each gets +-25% jitter). Keep X and Reddit slow: volume is what gets accounts flagged.
INTERVAL = {
    "hn": _int("HN_INTERVAL_SEC", 600),
    "x": _int("X_INTERVAL_SEC", 420),
    "reddit": _int("REDDIT_INTERVAL_SEC", 420),
}
MAX_BACKOFF_SEC = _int("MAX_BACKOFF_SEC", 3600)

# ---------- X (twscrape) ----------
TWS_DB = os.getenv("TWS_DB", os.path.join(DATA_DIR, "accounts.db"))
X_PER_QUERY_LIMIT = _int("X_PER_QUERY_LIMIT", 40)
X_QUERIES_PER_TICK = _int("X_QUERIES_PER_TICK", 1)
X_PROXY = os.getenv("X_PROXY") or None
_EXCLUDE = '-"open to work" -"hire me" -"#opentowork" -"looking for a job" -filter:retweets -filter:replies'
X_QUERIES = _list(
    "X_QUERIES",
    [
        f'("we\'re hiring" OR "we are hiring" OR "now hiring" OR "is hiring") ("software engineer" OR "backend engineer" OR "frontend engineer" OR "full stack" OR "fullstack") lang:en {_EXCLUDE}',
        f'(hiring OR "join our team") ("AI engineer" OR "ML engineer" OR "LLM engineer" OR "founding engineer" OR "applied AI") lang:en {_EXCLUDE}',
        f'(hiring OR internship OR "apply now") ("SDE intern" OR "software intern" OR "engineering intern" OR "developer intern" OR "SDE 1" OR fresher) (India OR remote OR Bengaluru OR Bangalore OR Pune OR Hyderabad) {_EXCLUDE}',
        f'(hiring OR "we\'re hiring") (startup OR YC OR "seed stage" OR "series a") (engineer OR developer) (remote OR India) lang:en {_EXCLUDE}',
    ],
)

# ---------- Reddit ----------
# off (default) | oauth (approved Data API app) | session (a dedicated account's logged-in cookie; fragile)
REDDIT_MODE = os.getenv("REDDIT_MODE", "off").lower()
REDDIT_SUBREDDITS = _list(
    "REDDIT_SUBREDDITS",
    ["forhire", "jobbit", "hiring", "remotejs", "remotepython", "devopsjobs", "MLjobs", "developersIndia"],
)
REDDIT_LIMIT = _int("REDDIT_LIMIT", 100)

# ---------- Hacker News ----------
HN_ALGOLIA = "https://hn.algolia.com/api/v1"
