"""Tiny JSON state on disk: ids already sent per source, and posts waiting to be sent (outbox)."""
import json
import os
import tempfile

from config import DATA_DIR

PATH = os.path.join(DATA_DIR, "state.json")
MAX_SEEN = 5000
MAX_OUTBOX = 1000


class State:
    def __init__(self) -> None:
        self.data: dict = {"seen": {}, "outbox": [], "cursor": {}}
        if os.path.exists(PATH):
            try:
                with open(PATH, encoding="utf-8") as f:
                    self.data.update(json.load(f))
            except (OSError, ValueError):
                pass  # a broken state file only costs re-sending; the server dedupes anyway

    def seen(self, source: str) -> set[str]:
        return set(self.data["seen"].get(source, []))

    def mark_seen(self, source: str, ids: list[str]) -> None:
        cur = self.data["seen"].get(source, [])
        cur.extend(i for i in ids if i not in set(cur))
        self.data["seen"][source] = cur[-MAX_SEEN:]

    def cursor(self, key: str, default=None):
        return self.data["cursor"].get(key, default)

    def set_cursor(self, key: str, value) -> None:
        self.data["cursor"][key] = value

    @property
    def outbox(self) -> list[dict]:
        return self.data["outbox"]

    def set_outbox(self, items: list[dict]) -> None:
        self.data["outbox"] = items[-MAX_OUTBOX:]

    def save(self) -> None:
        os.makedirs(DATA_DIR, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=DATA_DIR, prefix=".state-")
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(self.data, f)
        os.replace(tmp, PATH)  # atomic: a crash never leaves half a file
