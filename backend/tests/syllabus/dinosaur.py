"""Dinosaur School: a made-up curriculum. Nothing in it comes from a real syllabus."""

import json
from pathlib import Path
from typing import Any

from app.db import SessionFactory
from app.syllabus.load import load

Raw = dict[str, Any]


def objective(code: str, years: Any, words: str, practice: str = "game") -> Raw:
    return {"code": code, "years": years, "words": words, "practice": practice}


# Neither the names nor the codes are in the order of the alphabet, so only the file's order fits.
TAILS = objective("1Dd.02", [1, 2], "Swing a tail to the left and to the right", "together")
STOMPS = objective("1Dd.01", [1], "Stomp as many times as there are eggs")
ROARS = objective("3Dr.01", [3], "Roar for half as long as a big dinosaur")
BONES = objective("1Db.01", [1], "Find the longest of three bones")
HOLES = objective("2Dh.01", [2], "Dig a hole as deep as a leg")
# In some subjects children of three years share a list.
HERDS = objective("Dw.01", [1, 2, 3], "Walk in a herd without losing anyone")
NESTS = objective("Dw.02", [4, 5, 6], "Say why a nest is where it is")

NOTICE = "A dinosaur wrote these words. No school has seen them."


def topic(name: str, *objectives: Raw) -> Raw:
    return {"name": name, "objectives": list(objectives)}


def area(name: str, *topics: Raw) -> Raw:
    return {"name": name, "topics": list(topics)}


AREAS = [
    area("Moving", topic("Tails and feet", TAILS, STOMPS), topic("Noise", ROARS)),
    area("Digging", topic("Bones", BONES), topic("A hole", HOLES)),
]


def syllabus(*areas: Raw, **changes: Any) -> Raw:
    """What's in a data file. Without areas, it has all five objectives."""
    return {
        "curriculum": {"id": "dinosaur-school", "name": "Dinosaur School"},
        "offered": True,
        "subject": "maths",
        "edition": "First egg, 2026",
        "source": "Made up for these tests",
        "read_on": "2026-12-28",
        "notice": NOTICE,
        "areas": list(areas) or AREAS,
        **changes,
    }


def small(*objectives: Raw, **changes: Any) -> Raw:
    """A data file with one area and one topic."""
    return syllabus(area("Moving", topic("Tails and feet", *objectives)), **changes)


def write(folder: Path, **files: Raw) -> Path:
    """Put these in the folder as `name.json`, beside what's there already."""
    for name, raw in files.items():
        (folder / f"{name}.json").write_text(json.dumps(raw))
    return folder


async def load_files(folder: Path, **files: Raw) -> None:
    """What a server does when it starts, with these files in its folder."""
    async with SessionFactory() as db:
        await load(db, write(folder, **files))
