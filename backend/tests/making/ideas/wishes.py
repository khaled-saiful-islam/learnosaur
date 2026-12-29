"""What an idea can be asked for, and all goals of our own lists."""

from collections.abc import Iterator
from random import Random
from typing import Any, cast

from app.making.kinds import KINDS
from app.making.parts import Goal, IdeaWish, Spark
from app.syllabus.load import DATA, read_folder
from app.values import Subject

SPARK = Spark(
    setting="In a tea house, the owner serves a long line of guests.",
    helper="Pip",
    twist="It's Pip's first day, and nobody has explained how it works.",
)
TABLES = Goal("3Ni.07", "Know the 1, 2, 3, 4, 5, 6, 8, 9 and 10 times tables", "Calculating")
ROUND = Goal("3Np.05", "Round three-digit numbers to the nearest 10 or 100", "Rounding")
SHARE = Goal("2Ni.06", "Understand dividing as sharing (how many each?)", "Calculating")


def dice(seed: int) -> Random:
    return Random(seed)  # noqa: S311 - only so a test always gets the same


def wish(**changes: Any) -> IdeaWish:
    usual: dict[str, Any] = {
        "year": 3,
        "subject": "maths",
        "level": "medium",
        "goals": (TABLES,),
        "kinds": KINDS["maths"],
        "spark": SPARK,
    }
    return IdeaWish(**(usual | changes))


def every_goal(*subjects: Subject) -> Iterator[tuple[Subject, int, Goal]]:
    """Each goal that a game can practise, once for each of its years"""
    for file in read_folder(DATA).values():
        if subjects and file.subject not in subjects:
            continue
        for _, topic, it in file.objectives():
            if it.practice == "game":
                for year in it.years:
                    yield cast(Subject, file.subject), year, Goal(it.code, it.words, topic)
