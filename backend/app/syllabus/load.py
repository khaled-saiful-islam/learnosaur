"""Checks the data files and loads them: `python -m app.syllabus.load`.

It runs each time a server starts, after the migrations. The files are the master copy (D-14), and
other things link to what's loaded, so a row keeps its ID and nothing is ever deleted. To rename a
code or an edition, write a migration as well.
"""

import asyncio
import json
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

from pydantic import ValidationError
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import Base, SessionFactory, engine
from app.syllabus.models import Objective, SyllabusEdition
from app.syllabus.schemas import SyllabusFile

DATA = Path(__file__).parent / "data"

Files = Mapping[str, SyllabusFile]


class SyllabusError(Exception):
    """Nothing was loaded. The message says which file is wrong, and where."""


def read_folder(folder: Path) -> Files:
    """Every data file by its name, checked. Without a folder there are none."""
    files = {path.name: read_file(path) for path in sorted(folder.glob("*.json"))}
    _check_together(files)
    return files


def read_file(path: Path) -> SyllabusFile:
    raw = path.read_bytes()
    try:
        return SyllabusFile.model_validate_json(raw)
    except ValidationError as error:
        problems = [
            ": ".join([*_place(raw, it["loc"]), it["msg"].removeprefix("Value error, ")])
            for it in error.errors()
        ]
        raise SyllabusError("\n".join(f"{path.name}: {it}" for it in problems)) from error


def _place(raw: bytes, steps: Sequence[int | str]) -> list[str]:
    """Where a mistake is, in names instead of positions: Moving, Noise, 3Dr.01, words."""
    part: Any = json.loads(raw) if steps else None
    names: list[str] = []
    field: list[str] = []
    for step in steps:
        try:
            part = part[step]
        except (KeyError, IndexError, TypeError):  # What's missing is the mistake.
            part = None
        if isinstance(step, str):
            field = [step]
        elif isinstance(part, dict):
            names.append(str(part.get("code") or part.get("name") or f"number {step + 1}"))
            field = []
    return names + field


def _check_together(files: Files) -> None:
    """What a parent gets must never depend on which file came first."""
    offered: dict[str, str] = {}
    editions: dict[tuple[str, str, str], str] = {}
    for name, file in files.items():
        if file.offered:
            if other := offered.get(file.subject):
                raise SyllabusError(f"{name}: {file.subject} is offered in {other} too.")
            offered[file.subject] = name
        if other := editions.get(_key(file)):
            raise SyllabusError(f"{name}: {other} has the same edition.")
        editions[_key(file)] = name


def _key(file: SyllabusFile) -> tuple[str, str, str]:
    return file.curriculum.id, file.subject, file.edition


async def load(db: AsyncSession, folder: Path) -> Files:
    """Make the database say what the files say, all of it or nothing."""
    files = read_folder(folder)
    # Another server that's starting waits here. Parents can go on reading.
    await db.execute(text("lock table syllabus_editions in share row exclusive mode"))
    stored = {
        (it.curriculum_id, it.subject, it.edition): it
        for it in await db.scalars(select(SyllabusEdition))
    }
    # One that no parent is offered may go: its rows stay, and what links to them still works.
    seen = {key for key, it in stored.items() if it.offered}
    if gone := seen - {_key(file) for file in files.values()}:
        names = "; ".join(", ".join(key) for key in sorted(gone))
        raise SyllabusError(f"No file has this edition any more: {names}. Put it back.")
    # A subject has one offered edition, so the old one steps back before the new one comes.
    for name, file in sorted(files.items(), key=lambda it: it[1].offered):
        await _save(db, name, file, stored.get(_key(file)))
    await db.commit()
    return files


async def _save(
    db: AsyncSession, name: str, file: SyllabusFile, edition: SyllabusEdition | None
) -> None:
    curriculum_id, subject, edition_name = _key(file)
    if edition is None:
        edition = SyllabusEdition(
            curriculum_id=curriculum_id, subject=subject, edition=edition_name
        )
        db.add(edition)
    facts = file.model_dump(include={"source", "read_on", "notice", "offered"})
    _correct(edition, {**facts, "curriculum": file.curriculum.name})
    await db.flush()

    found = await db.scalars(select(Objective).where(Objective.edition_id == edition.id))
    stored = {it.code: it for it in found}
    if gone := stored.keys() - {it.code for _, _, it in file.objectives()}:
        codes = ", ".join(sorted(gone))
        raise SyllabusError(f"{name}: {codes} was loaded before and is gone now. Put it back.")
    for position, (area, topic, details) in enumerate(file.objectives()):
        objective = stored.get(details.code)
        if objective is None:
            objective = Objective(edition_id=edition.id, code=details.code)
            db.add(objective)
        facts = {"area": area, "topic": topic, "position": position, "years": list(details.years)}
        _correct(objective, {**facts, "words": details.words, "practice": details.practice})
    await db.flush()


def _correct(row: Base, facts: Mapping[str, Any]) -> None:
    """Only what's different is written to the database."""
    for name, value in facts.items():
        setattr(row, name, value)


async def main() -> None:
    try:
        async with SessionFactory() as db:
            files = await load(db, DATA)
    except SyllabusError as error:
        raise SystemExit(f"The syllabus wasn't loaded.\n{error}") from error
    finally:
        await engine.dispose()
    if not files:
        print("No syllabus files yet, so nothing was loaded.")
    for name, file in files.items():
        count = len(list(file.objectives()))
        objectives = "1 objective" if count == 1 else f"{count} objectives"
        print(f"{name}: {objectives}{'' if file.offered else ', not offered to parents'}")


if __name__ == "__main__":
    asyncio.run(main())
