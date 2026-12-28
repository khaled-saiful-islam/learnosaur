"""How often a parent can have a changed question checked: each check can cost AI money.

It's counted in memory, so a server that starts again starts counting again.
"""

from collections.abc import Mapping
from datetime import datetime, timedelta
from uuid import UUID

from app import clock
from app.making import limits


class CheckLimit:
    def __init__(self) -> None:
        self._asked: Mapping[UUID, tuple[datetime, ...]] = {}

    def count(self, parent_id: UUID) -> timedelta | None:
        """Count one more check, or say how long it takes until there's room for one."""
        now = clock.now()
        # Everyone's old ones go, so this never grows for ever.
        recent = {
            who: kept
            for who, times in self._asked.items()
            if (kept := tuple(it for it in times if it > now - limits.A_CHECK_COMES_BACK_AFTER))
        }
        theirs = recent.get(parent_id, ())
        if len(theirs) >= limits.CHECKS_AT_ONCE:
            return theirs[0] + limits.A_CHECK_COMES_BACK_AFTER - now
        self._asked = {**recent, parent_id: (*theirs, now)}
        return None
