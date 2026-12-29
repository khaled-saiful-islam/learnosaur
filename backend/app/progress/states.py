"""How it's going with one goal, worked out from the newest plays (CURR-11, D-28)."""

from collections.abc import Sequence
from typing import Literal, NamedTuple

State = Literal["practising", "doing_well"]

# The screens say "so far" and choose what's hard with the same numbers: `progress.ts`.
FEWEST_PLAYS = 2
FEWEST_ANSWERS = 10
# Each play has at least one answer for its goal, so more than this never count.
MOST_PLAYS = max(FEWEST_PLAYS, FEWEST_ANSWERS)


class Play(NamedTuple):
    """One play, and only its questions for this goal. Right means the first time."""

    right: int
    asked: int


def that_count(plays: Sequence[Play]) -> Sequence[Play]:
    """Whole plays, newest first, until there are enough. All of them if there never are."""
    for number in range(FEWEST_PLAYS, len(plays) + 1):
        if _asked(plays[:number]) >= FEWEST_ANSWERS:
            return plays[:number]
    return plays


def state_of(plays: Sequence[Play]) -> State:
    """The newest play comes first. Doing well is 8 of every 10 right."""
    counting = that_count(plays)
    if len(counting) < FEWEST_PLAYS or _asked(counting) < FEWEST_ANSWERS:
        return "practising"
    right = sum(it.right for it in counting)
    return "doing_well" if right * 10 >= _asked(counting) * 8 else "practising"


def _asked(plays: Sequence[Play]) -> int:
    return sum(it.asked for it in plays)
