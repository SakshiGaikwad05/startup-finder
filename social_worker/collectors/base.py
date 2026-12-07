class CollectorSkipped(Exception):
    """Raised when a collector is configured off or lacks what it needs. Not an error: logged once per tick."""
