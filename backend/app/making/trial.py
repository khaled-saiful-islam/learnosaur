"""Tries the AI for real, with the fixed wishes in `requests/`. Run it after a prompt changes.

    docker compose run --rm api python -m app.making.trial read
    docker compose run --rm api python -m app.making.trial make --only m01,m02 --writer ilmu-v3.1
    docker compose run --rm api python -m app.making.trial check --checker ilmu-glm-5.3-flash

It costs tokens. It needs `ILMU_API_KEY`, and no database.
"""

import argparse
import asyncio
import json
import sys
import time
from pathlib import Path
from random import SystemRandom
from typing import Any, Literal

from app.config import settings
from app.games.content import SortContent, questions, read_content
from app.making.check import check
from app.making.drafts import Draft
from app.making.ilmu import Answer, Ilmu, first_answer
from app.making.make import CHECKERS, WRITER, GameMaker
from app.making.parts import Goal, Made, Refused, Understood, Wish
from app.making.prompts import about_child
from app.making.read import READER, PromptReader

_HERE = Path(__file__).parent
_WISHES = json.loads((_HERE / "requests/maths.json").read_text())
_GAMES = ["ordinary", "advanced"]
_LIST = json.loads((_HERE.parent / "syllabus/data/cambridge-primary-maths-0096.json").read_text())


def _goals(year: int) -> tuple[Goal, ...]:
    return tuple(
        Goal(it["code"], it["words"], topic["name"])
        for area in _LIST["areas"]
        for topic in area["topics"]
        for it in topic["objectives"]
        if year in it["years"] and it["practice"] == "game"
    )


def _wish(raw: dict[str, Any]) -> Wish:
    known = {it.code: it for it in _goals(raw["year"])}
    goals = tuple(known[code] for code in raw.get("goals", []))
    level, type_ = raw.get("level", "medium"), raw.get("type")
    return Wish(raw["year"], "maths", level, type_, goals, raw["prompt"])


async def _read(raw: dict[str, Any], ilmu: Ilmu, chosen: argparse.Namespace) -> dict[str, Any]:
    wish = _wish(raw)
    read = await PromptReader(ilmu, model=chosen.reader)(wish, _goals(wish.year))
    found: dict[str, Any] = {"result": type(read).__name__, "tokens": read.used.tokens}
    if isinstance(read, Understood):
        found["goals"] = [it.code for it in read.goals]
    if isinstance(read, Refused):
        found |= {"problem": read.problem, "instead": read.instead}
    return found


async def _make(raw: dict[str, Any], ilmu: Ilmu, chosen: argparse.Namespace) -> dict[str, Any]:
    wish = _wish(raw)
    read = await PromptReader(ilmu, model=chosen.reader)(wish, _goals(wish.year))
    if not isinstance(read, Understood):
        problem = read.problem if isinstance(read, Refused) else None
        return {"result": type(read).__name__, "problem": problem, "tokens": read.used.tokens}
    wish = Wish(wish.year, wish.subject, wish.level, wish.type, read.goals, wish.prompt)
    seen: list[tuple[str, Any]] = []
    steps: list[str] = []

    async def now(step: Literal["writing", "checking"]) -> None:
        steps.append(step)

    maker = GameMaker(
        ilmu,
        writer=chosen.writer,
        checkers=tuple(chosen.checker.split(",")),
        watch=lambda what, it: seen.append((what, it)),
    )
    made = await maker(wish, now)
    found: dict[str, Any] = {
        "result": type(made).__name__,
        "goals": [it.code for it in read.goals],
        "tokens": made.used.tokens + read.used.tokens,
        "rounds": steps.count("writing"),
        "unusable": [it for what, it in seen if what == "unusable"],
        "no answer": [it for what, it in seen if what == "no answer"],
        "dropped": [
            [why, it.model_dump(mode="json")]
            for what, all_ in seen
            if what == "dropped"
            for why, it in all_
        ],
    }
    if isinstance(made, Made):
        found |= {"title": made.title, "questions": len(questions(made.content))}
        found["content"] = made.content.model_dump(mode="json")
    return found


async def _check(raw: dict[str, Any], ilmu: Ilmu, chosen: argparse.Namespace) -> dict[str, Any]:
    """A game with faults we know of: which are found, and what else is dropped?"""
    known = {it.code: it for it in _goals(raw["year"])}
    goals = [{"code": code, "words": known[code].words} for code in raw["goals"]]
    kind = "pairs" if raw["type"] == "match" else "items"
    parts = {kind: raw["questions"]} | ({"groups": raw["groups"]} if raw["groups"] else {})
    content = read_content({"type": raw["type"]} | parts)
    groups = content.groups if isinstance(content, SortContent) else ()
    draft = Draft(raw["type"], raw["title"], groups, questions(content))

    async def ask(system: str, about: dict[str, Any]) -> Answer:
        said = json.dumps(about, ensure_ascii=False)
        models = chosen.checker.split(",")
        return await first_answer(ilmu, models, system, said, most_tokens=9_000, patience=35)

    about = about_child(raw["year"], "maths") | {"goals": goals}
    checked = await check(draft, about, ask, SystemRandom())
    dropped = {it.id: why for why, it in checked.dropped}
    return {
        "found": {id_: dropped[id_] for id_ in raw["faults"] if id_ in dropped},
        "missed": {id_: why for id_, why in raw["faults"].items() if id_ not in dropped},
        "too much": {id_: why for id_, why in dropped.items() if id_ not in raw["faults"]},
        "tokens": checked.tokens,
    }


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("what", choices=["read", "make", "check"])
    parser.add_argument("--only", default="", help="IDs, such as m01,n03")
    parser.add_argument("--at-once", type=int, default=4)
    parser.add_argument("--reader", default=READER)
    parser.add_argument("--writer", default=WRITER)
    parser.add_argument("--checker", default=",".join(CHECKERS), help="the next one steps in")
    chosen = parser.parse_args()
    kinds = ["ordinary", "unsuitable", "tricks"] if chosen.what == "read" else _GAMES
    wishes = [it for kind in kinds for it in _WISHES[kind]]
    if chosen.only:
        every = [it for kind in (*_GAMES, "unsuitable", "tricks") for it in _WISHES[kind]]
        wishes = [it for it in every if it["id"] in chosen.only.split(",")]
    if chosen.what == "check":
        wishes = json.loads((_HERE / "requests/checks.json").read_text())
    ilmu = Ilmu(settings.ilmu_url, settings.ilmu_api_key.get_secret_value())
    gate = asyncio.Semaphore(chosen.at_once)

    async def one(raw: dict[str, Any]) -> None:
        async with gate:
            start = time.monotonic()
            found = await {"read": _read, "make": _make, "check": _check}[chosen.what](
                raw, ilmu, chosen
            )
            found["seconds"] = round(time.monotonic() - start, 1)
        wish = raw["title"] if chosen.what == "check" else raw
        sys.stdout.write(json.dumps({"wish": wish} | found, ensure_ascii=False) + "\n")
        sys.stdout.flush()

    await asyncio.gather(*(one(it) for it in wishes))


if __name__ == "__main__":
    asyncio.run(main())
