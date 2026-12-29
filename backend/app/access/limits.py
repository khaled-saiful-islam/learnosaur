"""How long access lasts, and how many wrong tries are allowed."""

from collections.abc import Sequence
from datetime import datetime, timedelta

DEVICE_LASTS = timedelta(days=365)
PARENT_LOCKS_AFTER = timedelta(minutes=30)
CHILD_STAYS_IN = timedelta(hours=12)

WRONG_PASSWORDS_ALLOWED = 10
WRONG_PASSWORDS_WINDOW = timedelta(minutes=15)
PAUSE_LASTS = timedelta(minutes=15)
KEEP_WRONG_PASSWORDS = WRONG_PASSWORDS_WINDOW + PAUSE_LASTS

WRONG_PINS_ALLOWED = 5
WRONG_PINS_COUNT_FOR = timedelta(minutes=10)
PIN_PAUSE_LASTS = timedelta(minutes=1)


def is_paused(wrong_tries: Sequence[datetime], now: datetime) -> bool:
    """Were the latest tries, newest first, too many too quickly? The pause starts at the last."""
    if len(wrong_tries) < WRONG_PASSWORDS_ALLOWED:
        return False
    last, first = wrong_tries[0], wrong_tries[WRONG_PASSWORDS_ALLOWED - 1]
    return last - first < WRONG_PASSWORDS_WINDOW and now - last < PAUSE_LASTS
