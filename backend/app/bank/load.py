"""Checks the bank's games and loads them: `python -m app.bank.load`.

It runs each time a server starts, after the syllabus. The files are the master copy (D-34), and
families' games link to what's loaded, so a row keeps its ID and nothing is ever deleted. A game
whose file is gone or says `retired` can't be found any more.
"""

import asyncio
import json
import re
from collections import defaultdict
from collections.abc import Iterator, Mapping, Sequence
from pathlib import Path
from typing import Any, NamedTuple
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.bank.models import BankGame, BankGameGoal
from app.bank.schemas import BankFile
from app.db import SessionFactory, engine
from app.games.content import check_content, questions
from app.syllabus.models import Objective, SyllabusEdition

GAMES = Path(__file__).parent / "games"
_SLUG = re.compile(r"[a-z0-9-]{1,100}")

Files = Mapping[str, BankFile]


class BankError(Exception):
    """Nothing was loaded. Each line says which file is wrong, and where."""


class Goal(NamedTuple):
    objective: Objective
    # Where its topic begins in the list
    topic_position: int


# What a game can practise: by subject, and then by code.
Goals = Mapping[str, Mapping[str, Goal]]


def read_folder(folder: Path) -> Files:
    """Every game by its slug, checked. Without a folder there are none."""
    files: dict[str, BankFile] = {}
    problems: list[str] = []
    for path in sorted(folder.glob("*.json")):
        try:
            files[path.stem] = _read_file(path)
        except BankError as error:
            problems.append(str(error))
    problems += _same_titles(files)
    if problems:
        raise BankError("\n".join(problems))
    return files


def _read_file(path: Path) -> BankFile:
    if not _SLUG.fullmatch(path.stem):
        raise BankError(f"{path.name}: its name may have a to z, 0 to 9 and -, 100 at most.")
    raw = path.read_bytes()
    try:
        file = BankFile.model_validate_json(raw, strict=True)
    except ValidationError as error:
        raise _wrong(path, _problems(_parsed(raw), error)) from error
    content = file.content.model_dump(mode="json")
    try:
        check_content(content)
    except ValidationError as error:
        raise _wrong(path, _problems(content, error, "content")) from error
    return file


def _parsed(raw: bytes) -> Any:
    """Only to find the names of places. If it can't be read, the mistake is the whole file."""
    try:
        return json.loads(raw)
    except ValueError:
        return None


def _wrong(path: Path, problems: Iterator[str]) -> BankError:
    return BankError("\n".join(f"{path.name}: {it}" for it in problems))


def _problems(part: Any, error: ValidationError, *before: str) -> Iterator[str]:
    """Each mistake with its place, in names instead of positions: content, items q3, answer."""
    for it in error.errors():
        place = [*before, *_place(part, it["loc"])]
        yield ": ".join([*place, it["msg"].removeprefix("Value error, ")])


def _place(part: Any, steps: Sequence[int | str]) -> list[str]:
    names: list[str] = []
    for step in steps:
        if isinstance(part, dict) and step not in part and step == part.get("type"):
            continue  # The kind of game. Only our checker has that in its places.
        try:
            part = part[step]
        except (KeyError, IndexError, TypeError):  # What's missing is the mistake.
            part = None
        if isinstance(step, str):
            names.append(step)
        else:
            name = part.get("id") if isinstance(part, dict) else None
            names[-1:] = [f"{names[-1]} {name or step + 1}"]
    return names


def _same_titles(files: Files) -> Iterator[str]:
    """A parent couldn't tell them apart. Nobody sees a retired one."""
    seen: dict[tuple[str, int, str], str] = {}
    for slug, file in files.items():
        if file.retired:
            continue
        key = (file.subject, file.year, " ".join(file.title.split()).casefold())
        if other := seen.get(key):
            yield f"{slug}.json: {other}.json has the same title for this year and subject."
        else:
            seen[key] = slug


async def load(db: AsyncSession, folder: Path) -> Files:
    """Make the bank have what the files have, all of it or nothing."""
    files = read_folder(folder)
    # Another server that's starting waits here. Parents can go on reading and taking games.
    await db.execute(text("lock table bank_games in share row exclusive mode"))
    goals = await _read_goals(db)
    if problems := [f"{slug}.json: {it}" for slug in files for it in _no_goal(files[slug], goals)]:
        raise BankError("\n".join(problems))
    stored = {it.slug: it for it in await db.scalars(select(BankGame))}
    linked: dict[UUID, set[UUID]] = defaultdict(set)
    for link in await db.scalars(select(BankGameGoal)):
        linked[link.bank_game_id].add(link.objective_id)
    for slug, file in files.items():
        its = [goals[file.subject][it.goal] for it in questions(file.content) if it.goal]
        game = await _save(db, slug, file, its[0], stored.get(slug))
        await _link(db, game.id, {it.objective.id for it in its}, linked[game.id])
    for slug in stored.keys() - files.keys():
        stored[slug].retired = True
    await db.commit()
    return files


async def _read_goals(db: AsyncSession) -> Goals:
    """From the offered lists. A subject that's still switched off has its newest one, so its games
    are checked and wait in the database."""
    editions = await db.scalars(
        select(SyllabusEdition).order_by(
            SyllabusEdition.offered, SyllabusEdition.read_on, SyllabusEdition.edition
        )
    )
    # The last one of each subject counts.
    lists = {it.subject: it.id for it in editions}
    goals: dict[str, dict[str, Goal]] = {}
    for subject, edition_id in lists.items():
        found = await db.scalars(
            select(Objective).where(Objective.edition_id == edition_id).order_by(Objective.position)
        )
        begins: dict[tuple[str, str], int] = {}
        goals[subject] = {
            it.code: Goal(it, begins.setdefault((it.area, it.topic), it.position)) for it in found
        }
    return goals


def _no_goal(file: BankFile, goals: Goals) -> Iterator[str]:
    """Each question that doesn't practise something of its own year and subject (CURR-10)"""
    offered = goals.get(file.subject)
    if offered is None:
        yield f"there's no list for {file.subject} yet."
        return
    for it in questions(file.content):
        goal = offered.get(it.goal) if it.goal else None
        if it.goal is None:
            yield f"question {it.id}: it has no goal."
        elif goal is None or not _is_for_year(goal.objective, file.year):
            yield (
                f"question {it.id}: {it.goal} isn't a goal for "
                f"{file.subject} games in Year {file.year}."
            )


def _is_for_year(objective: Objective, year: int) -> bool:
    return objective.is_for_games and year in objective.years


async def _save(
    db: AsyncSession, slug: str, file: BankFile, first: Goal, game: BankGame | None
) -> BankGame:
    if game is None:
        game = BankGame(slug=slug)
        db.add(game)
    facts = file.model_dump(mode="json", exclude={"read_by"})
    shelf = {"topic": first.objective.topic, "topic_position": first.topic_position}
    # Only what's different is written to the database.
    for name, value in {**facts, **shelf}.items():
        setattr(game, name, value)
    await db.flush()
    return game


async def _link(db: AsyncSession, game_id: UUID, goals: set[UUID], linked: set[UUID]) -> None:
    db.add_all(BankGameGoal(bank_game_id=game_id, objective_id=it) for it in goals - linked)
    if gone := linked - goals:
        await db.execute(
            delete(BankGameGoal).where(
                BankGameGoal.bank_game_id == game_id, BankGameGoal.objective_id.in_(gone)
            )
        )


async def main() -> None:
    try:
        async with SessionFactory() as db:
            files = await load(db, GAMES)
    except BankError as error:
        raise SystemExit(f"The Games bank wasn't loaded.\n{error}") from error
    finally:
        await engine.dispose()
    retired = sum(it.retired for it in files.values())
    count = len(files) - retired
    games = "1 game" if count == 1 else f"{count} games"
    print(f"Games bank: {games}{f', {retired} retired' if retired else ''}")


if __name__ == "__main__":
    asyncio.run(main())
