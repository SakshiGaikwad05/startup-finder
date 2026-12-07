"""Live hiring worker: polls X / Reddit / Hacker News and POSTs new posts to Startup Finder.

    python run.py              # run forever (systemd / Docker)
    python run.py --once       # one tick of every enabled collector, then exit (cron-style)
    python run.py --dry-run    # collect and print, send nothing, don't touch state

Each collector runs on its own interval with jitter, backs off exponentially when it fails, and is
isolated: X breaking never stops Hacker News. Posts are marked "seen" only after the app accepted
them; if the app is down they wait in an outbox and go with the next send.
"""
import argparse
import asyncio
import json
import logging
import random
import signal
import sys
import time
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parent))

import config  # noqa: E402
from collectors import CollectorSkipped  # noqa: E402
from collectors import hn, reddit, x_twscrape  # noqa: E402
from state import State  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("worker")

COLLECTORS = {"hn": hn.collect, "x": x_twscrape.collect, "reddit": reddit.collect}
BATCH = 300


async def send(items: list[dict], results: dict) -> dict:
    if not config.INGEST_URL or not config.INGEST_SECRET:
        raise RuntimeError("SOCIAL_INGEST_URL and SOCIAL_INGEST_SECRET must be set")
    out: dict = {"inserted": 0, "accepted": 0, "rejected": {}}
    async with httpx.AsyncClient(timeout=30) as client:
        for i in range(0, max(len(items), 1), BATCH):
            chunk = items[i : i + BATCH]
            for attempt in range(3):
                try:
                    r = await client.post(
                        config.INGEST_URL,
                        headers={"x-ingest-secret": config.INGEST_SECRET, "User-Agent": config.USER_AGENT},
                        json={"items": chunk, "results": results},
                    )
                    if r.status_code in (401, 403, 503):
                        raise RuntimeError(f"ingest refused ({r.status_code}): check SOCIAL_INGEST_SECRET on both sides")
                    r.raise_for_status()
                    body = r.json()
                    out["inserted"] += body.get("inserted", 0)
                    out["accepted"] += body.get("accepted", 0)
                    for k, v in (body.get("rejected") or {}).items():
                        out["rejected"][k] = out["rejected"].get(k, 0) + v
                    break
                except (httpx.HTTPError, ValueError) as exc:
                    if attempt == 2:
                        raise
                    log.warning("ingest attempt %d failed: %r", attempt + 1, exc)
                    await asyncio.sleep(5 * (attempt + 1))
    return out


class Runner:
    def __init__(self, dry_run: bool) -> None:
        self.dry_run = dry_run
        self.state = State()
        self.next_at = {name: 0.0 for name in config.ENABLED if name in COLLECTORS}
        self.failures = {name: 0 for name in self.next_at}
        self.stopping = False

    def _schedule(self, name: str, ok: bool) -> None:
        base = config.INTERVAL.get(name, 600)
        if ok:
            self.failures[name] = 0
            delay = base * random.uniform(0.75, 1.25)
        else:
            self.failures[name] += 1
            delay = min(config.MAX_BACKOFF_SEC, base * 2 ** self.failures[name]) * random.uniform(0.9, 1.1)
        self.next_at[name] = time.time() + delay
        log.info("%s: next run in %d s", name, delay)

    async def run_due(self, force: bool = False) -> None:
        due = [n for n, t in self.next_at.items() if force or time.time() >= t]
        if not due:
            return
        items: list[dict] = []
        results: dict = {}
        fresh_ids: dict[str, list[str]] = {}
        for name in due:
            try:
                got = await COLLECTORS[name](self.state)
                seen = self.state.seen(name)
                new = [g for g in got if g["external_id"] not in seen]
                fresh_ids[name] = [g["external_id"] for g in new]
                items.extend(new)
                results[name] = {"status": "ok", "count": len(got), "new": len(new)}
                self._schedule(name, ok=True)
            except CollectorSkipped as exc:
                log.warning("%s skipped: %s", name, exc)
                results[name] = {"status": "skipped", "count": 0, "error": str(exc)[:300]}
                self._schedule(name, ok=False)
            except Exception as exc:  # one collector failing must not stop the others
                log.exception("%s failed", name)
                results[name] = {"status": "error", "count": 0, "error": f"{type(exc).__name__}: {exc}"[:300]}
                self._schedule(name, ok=False)

        if self.dry_run:
            for it in items:
                print(json.dumps({k: it.get(k) for k in ("source", "external_id", "url", "author", "community")}), "|", (it.get("text") or "")[:140].replace("\n", " "))
            log.info("dry run: %d new posts, results=%s", len(items), results)
            return

        pending = self.state.outbox + items
        try:
            summary = await send(pending, results)
            log.info("sent %d posts: %s", len(pending), summary)
            self.state.set_outbox([])
            for name, ids in fresh_ids.items():
                self.state.mark_seen(name, ids)
        except Exception as exc:
            log.error("could not send to Startup Finder, keeping %d posts for next time: %s", len(pending), exc)
            self.state.set_outbox(pending)
        self.state.save()

    async def forever(self) -> None:
        log.info("worker started: collectors=%s", list(self.next_at))
        while not self.stopping:
            await self.run_due()
            await asyncio.sleep(5)
        self.state.save()
        log.info("worker stopped")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", action="store_true", help="run every enabled collector once and exit")
    ap.add_argument("--dry-run", action="store_true", help="print what would be sent; send nothing")
    args = ap.parse_args()
    runner = Runner(dry_run=args.dry_run)
    if not runner.next_at:
        sys.exit(f"No collectors enabled (SOCIAL_COLLECTORS={config.ENABLED})")
    if args.once or args.dry_run:
        asyncio.run(runner.run_due(force=True))
        return

    loop = asyncio.new_event_loop()

    def stop(*_):
        runner.stopping = True

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, stop)
        except NotImplementedError:  # Windows
            signal.signal(sig, stop)
    loop.run_until_complete(runner.forever())


if __name__ == "__main__":
    main()
