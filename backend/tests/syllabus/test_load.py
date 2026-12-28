"""Loading the data files. They're the master copy (D-14), and other things link to them."""

import asyncio
from collections.abc import Sequence
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import ColumnElement, func, literal_column, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import SessionFactory
from app.syllabus import load as loader
from app.syllabus.load import SyllabusError, load
from app.syllabus.models import Objective, SyllabusEdition
from tests.helpers import finish_first
from tests.syllabus.dinosaur import (
    BONES,
    HOLES,
    NOTICE,
    ROARS,
    STOMPS,
    TAILS,
    Raw,
    area,
    load_files,
    small,
    syllabus,
    topic,
    write,
)

SECOND = {"edition": "Second egg, 2027"}


async def count(db: AsyncSession, table: type[SyllabusEdition | Objective]) -> int:
    return await db.scalar(select(func.count()).select_from(table)) or 0


async def ids(db: AsyncSession) -> dict[str, Any]:
    rows = await db.execute(select(Objective.code, Objective.id))
    return {row.code: row.id for row in rows}


async def in_order(db: AsyncSession) -> Sequence[Objective]:
    """As they are now, even if `db` has read them before."""
    fresh = select(Objective).order_by(Objective.position).execution_options(populate_existing=True)
    return (await db.scalars(fresh)).all()


async def test_everything_in_a_file_is_stored(tmp_path: Path, db: AsyncSession) -> None:
    await load_files(tmp_path, dino=syllabus())
    edition = (await db.scalars(select(SyllabusEdition))).one()
    assert (edition.curriculum_id, edition.curriculum) == ("dinosaur-school", "Dinosaur School")
    assert (edition.subject, edition.edition) == ("maths", "First egg, 2026")
    assert (edition.source, edition.read_on) == ("Made up for these tests", date(2026, 12, 28))
    assert (edition.notice, edition.offered) == (NOTICE, True)

    rows = await in_order(db)
    assert [(it.area, it.topic, it.code) for it in rows] == [
        ("Moving", "Tails and feet", "1Dd.02"),
        ("Moving", "Tails and feet", "1Dd.01"),
        ("Moving", "Noise", "3Dr.01"),
        ("Digging", "Bones", "1Db.01"),
        ("Digging", "A hole", "2Dh.01"),
    ]
    first = rows[0]
    assert (first.years, first.words, first.practice) == ([1, 2], TAILS["words"], "together")
    assert {it.edition_id for it in rows} == {edition.id}


async def test_loading_again_changes_nothing(tmp_path: Path, db: AsyncSession) -> None:
    """Not even a row written again with the same text: Postgres would give it a new xmin."""
    written: ColumnElement[str] = literal_column("xmin::text")

    async def everything() -> list[Any]:
        editions = await db.execute(select(SyllabusEdition.id, written))
        objectives = await db.execute(select(Objective.id, written).order_by(Objective.position))
        return [*editions, *objectives]

    await load_files(tmp_path, dino=syllabus())
    before = await everything()
    await load_files(tmp_path)
    assert await everything() == before
    assert len(before) == 6


async def test_a_corrected_file_keeps_every_id(tmp_path: Path, db: AsyncSession) -> None:
    await load_files(tmp_path, dino=small(TAILS, STOMPS))
    before = await ids(db)
    edition = await db.scalar(select(SyllabusEdition.id))

    tails = {**TAILS, "words": "Swing a tail twice", "practice": "game", "years": [2]}
    corrected = syllabus(
        area("Feet", topic("Stomping", STOMPS)),
        area("Tails", topic("Swinging", tails, ROARS)),
        notice="Two dinosaurs wrote these words.",
        source="The same cave, looked at again",
        read_on="2026-12-29",
        curriculum={"id": "dinosaur-school", "name": "The Dinosaur School"},
    )
    await load_files(tmp_path, dino=corrected)

    rows = await in_order(db)
    assert [(it.area, it.topic, it.code) for it in rows] == [
        ("Feet", "Stomping", "1Dd.01"),
        ("Tails", "Swinging", "1Dd.02"),
        ("Tails", "Swinging", "3Dr.01"),
    ]
    assert (rows[1].words, rows[1].practice, rows[1].years) == ("Swing a tail twice", "game", [2])
    after = await ids(db)
    assert {code: after[code] for code in before} == before
    stored = (await db.scalars(select(SyllabusEdition))).one()
    assert (stored.id, stored.notice) == (edition, "Two dinosaurs wrote these words.")
    assert (stored.source, stored.read_on) == (
        "The same cave, looked at again",
        date(2026, 12, 29),
    )
    assert stored.curriculum == "The Dinosaur School"


async def test_a_code_that_disappears_stops_everything(tmp_path: Path, db: AsyncSession) -> None:
    """A game may be linked to it. The good file before it isn't loaded either."""
    fossils = small(BONES, subject="science")
    await load_files(tmp_path, a_fossils=fossils, dino=small(TAILS, STOMPS))
    before = await ids(db)

    corrected = small({**BONES, "words": "Find a bone"}, HOLES, subject="science")
    with pytest.raises(SyllabusError, match=r"^dino\.json: .*1Dd\.01"):
        await load_files(tmp_path, a_fossils=corrected, dino=small(TAILS))

    assert await ids(db) == before
    assert BONES["words"] in [it.words for it in await in_order(db)]


async def test_a_file_that_disappears_stops_everything(tmp_path: Path, db: AsyncSession) -> None:
    """All its codes are gone, or its edition got another name. Links would be lost either way."""
    await load_files(tmp_path, dino=small(TAILS))
    with pytest.raises(SyllabusError, match="First egg, 2026"):
        await load_files(tmp_path, dino=small(TAILS, **SECOND))
    assert (await db.scalars(select(SyllabusEdition.edition))).all() == ["First egg, 2026"]


async def test_a_trial_can_be_taken_away(tmp_path: Path, db: AsyncSession) -> None:
    """No parent saw it, so the server starts without it. Its rows stay, and stay hidden."""
    trial = small(TAILS, offered=False, **SECOND)
    await load_files(tmp_path, dino=syllabus(), trial=trial)
    before = await ids(db)
    (tmp_path / "trial.json").unlink()
    await load_files(tmp_path, dino=syllabus())
    assert await ids(db) == before
    hidden = select(SyllabusEdition.edition).where(SyllabusEdition.offered.is_(False))
    assert (await db.scalars(hidden)).all() == [SECOND["edition"]]


async def test_a_file_can_get_another_name(tmp_path: Path, db: AsyncSession) -> None:
    await load_files(tmp_path, dino=small(TAILS))
    before = await ids(db)
    (tmp_path / "dino.json").rename(tmp_path / "dinosaur.json")
    await load_files(tmp_path)
    assert await ids(db) == before


@pytest.mark.parametrize(("old", "new"), [("a", "b"), ("b", "a")])
async def test_a_new_edition_takes_over_and_back(
    tmp_path: Path, db: AsyncSession, old: str, new: str
) -> None:
    """The old one stays, with its links. The names of the files don't matter."""

    async def offered() -> Sequence[str]:
        found = select(SyllabusEdition.edition).where(SyllabusEdition.offered)
        return (await db.scalars(found)).all()

    first, second = small(TAILS), small(TAILS, STOMPS, **SECOND)
    await load_files(tmp_path, **{old: first})
    first_id = (await ids(db))["1Dd.02"]
    await load_files(tmp_path, **{old: {**first, "offered": False}, new: second})
    assert await offered() == ["Second egg, 2027"]
    assert await count(db, Objective) == 3
    assert first_id in (await db.scalars(select(Objective.id))).all()

    await load_files(tmp_path, **{old: first, new: {**second, "offered": False}})
    assert await offered() == ["First egg, 2026"]


LONGEST = "a" * 120

# What's wrong with the file, and what the message has to say about it.
WRONG: dict[str, tuple[Raw, str]] = {
    "the same code twice": (small(TAILS, STOMPS, TAILS), r"1Dd\.02.*twice"),
    "the same code in two areas": (
        syllabus(area("Moving", topic("Tails", TAILS)), area("Digging", topic("Bones", TAILS))),
        r"1Dd\.02.*twice",
    ),
    "121 letters": (small(TAILS, {**STOMPS, "words": LONGEST + "a"}), r"1Dd\.01.*120"),
    "no words": (small({**STOMPS, "words": "  "}), r"1Dd\.01.*words"),
    "year 0": (small(TAILS, {**STOMPS, "years": [0]}), r"1Dd\.01.*years"),
    "year 7": (small(TAILS, {**STOMPS, "years": [1, 7]}), r"1Dd\.01.*years"),
    "no year": (small({**STOMPS, "years": []}), r"1Dd\.01.*years"),
    "a year twice": (small({**STOMPS, "years": [1, 1]}), r"1Dd\.01.*years"),
    "a year as text": (small({**STOMPS, "years": ["1"]}), r"1Dd\.01.*years"),
    "true as a year": (small({**STOMPS, "years": [True]}), r"1Dd\.01.*years"),
    "a new kind of practice": (small({**STOMPS, "practice": "alone"}), r"1Dd\.01.*practice"),
    "a space in the code": (small({**STOMPS, "code": "1Dd 01"}), "1Dd 01.*code"),
    "no code": (small({"years": [1], "words": "Stomp", "practice": "game"}), "number 1.*code"),
    "a field we don't know": (small({**STOMPS, "level": "easy"}), r"1Dd\.01.*level"),
    "an area without topics": (syllabus(area("Moving")), "Moving.*topics"),
    "a topic without objectives": (small(), "Tails and feet.*objectives"),
    "no areas": (syllabus(areas=[]), "areas"),
    "an area twice": (
        syllabus(area("Moving", topic("Tails", TAILS)), area("Moving", topic("Feet", STOMPS))),
        "Moving.*twice",
    ),
    "a topic twice in its area": (
        syllabus(area("Moving", topic("Tails", TAILS), topic("Tails", STOMPS))),
        "Tails.*twice",
    ),
    "not a date": (small(TAILS, read_on="yesterday"), "read_on"),
    "offered as text": (small(TAILS, offered="yes"), "offered"),
    "a subject parents can't open": (small(TAILS, subject="stomping"), "stomping"),
    "an area that's only a word": (syllabus(areas=["Moving"]), "areas"),
}


@pytest.mark.parametrize(("raw", "message"), WRONG.values(), ids=WRONG)
async def test_a_wrong_file_stops_everything(
    tmp_path: Path, db: AsyncSession, raw: Raw, message: str
) -> None:
    """One line names the file and the place in it. The good file isn't loaded either."""
    good = small(BONES, subject="science")
    with pytest.raises(SyllabusError, match=rf"^dino\.json: .*{message}") as error:
        await load_files(tmp_path, a_good=good, dino=raw)
    assert "\n" not in str(error.value)
    assert await count(db, SyllabusEdition) == 0


@pytest.mark.parametrize("raw", [b"", b"{", b"[]", b'{"areas": [}', b"\xff\xfe"])
async def test_a_broken_file_stops_everything(tmp_path: Path, raw: bytes) -> None:
    (tmp_path / "dino.json").write_bytes(raw)
    with pytest.raises(SyllabusError, match=r"^dino\.json: "):
        await load_files(tmp_path)


async def test_120_letters_are_fine(tmp_path: Path, db: AsyncSession) -> None:
    await load_files(tmp_path, dino=small({**STOMPS, "words": LONGEST}))
    assert (await in_order(db))[0].words == LONGEST


async def test_every_mistake_in_a_file_is_named_at_once(tmp_path: Path) -> None:
    raw = small({**TAILS, "years": [9]}, {**STOMPS, "practice": "alone"})
    with pytest.raises(SyllabusError) as error:
        await load_files(tmp_path, dino=raw)
    assert "1Dd.02" in str(error.value)
    assert "1Dd.01" in str(error.value)


async def test_two_subjects_may_use_the_same_codes(tmp_path: Path, db: AsyncSession) -> None:
    """Some curricula number each subject from 1. Every call says which subject it means."""
    await load_files(tmp_path, a=small(TAILS), b=small(TAILS, subject="science"))
    assert (await db.scalars(select(Objective.code))).all() == ["1Dd.02", "1Dd.02"]


async def test_a_subject_is_offered_only_once(tmp_path: Path) -> None:
    """A parent gets one list, so we'd have to guess which."""
    with pytest.raises(SyllabusError, match=r"^b\.json: .*maths.*a\.json"):
        await load_files(tmp_path, a=small(TAILS), b=small(STOMPS, **SECOND))


async def test_an_edition_has_only_one_file(tmp_path: Path) -> None:
    first, second = small(TAILS, offered=False), small(STOMPS, offered=False)
    with pytest.raises(SyllabusError, match=r"^b\.json: .*a\.json"):
        await load_files(tmp_path, a=first, b=second)


async def test_a_curriculum_on_trial_brings_its_own_subjects(
    tmp_path: Path, db: AsyncSession
) -> None:
    """Without changing any code (CURR-3)."""
    await load_files(tmp_path, dino=small(TAILS, subject="stomping", offered=False))
    assert (await db.scalars(select(SyllabusEdition.subject))).all() == ["stomping"]


async def test_many_servers_start_at_once(tmp_path: Path, db: AsyncSession) -> None:
    folder = write(tmp_path, dino=syllabus(), fossils=small(TAILS, offered=False, **SECOND))
    await asyncio.gather(*(load_files(folder) for _ in range(8)))
    assert (await count(db, SyllabusEdition), await count(db, Objective)) == (2, 6)


async def test_the_second_server_waits_for_the_first(tmp_path: Path, db: AsyncSession) -> None:
    """Without waiting its turn, it wouldn't see the first one's row, and would add it again."""
    first = SyllabusEdition(
        curriculum_id="dinosaur-school",
        curriculum="Dinosaur School",
        subject="maths",
        edition="First egg, 2026",
        source="Made up",
        read_on=date(2026, 12, 28),
        notice=NOTICE,
        offered=True,
    )
    db.add(first)
    await db.flush()
    await finish_first(db, load_files(tmp_path, dino=syllabus()))
    assert (await db.scalars(select(SyllabusEdition.id))).all() == [first.id]
    assert await count(db, Objective) == 5


async def test_without_files_there_is_nothing_to_load(tmp_path: Path, db: AsyncSession) -> None:
    await load_files(tmp_path)
    async with SessionFactory() as session:
        await load(session, tmp_path / "not-there")
    assert await count(db, SyllabusEdition) == 0


async def test_if_the_only_file_disappears_it_says_so(tmp_path: Path, db: AsyncSession) -> None:
    await load_files(tmp_path, dino=syllabus())
    async with SessionFactory() as session:
        with pytest.raises(SyllabusError, match="First egg, 2026"):
            await load(session, tmp_path / "not-there")
    assert await count(db, Objective) == 5


async def test_the_command_says_what_it_loaded(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(loader, "DATA", tmp_path)
    await loader.main()
    assert "No syllabus files" in capsys.readouterr().out

    write(tmp_path, dino=syllabus(), fossils=small(TAILS, offered=False, **SECOND))
    await loader.main()
    said = capsys.readouterr().out
    assert "dino.json: 5 objectives\n" in said
    assert "fossils.json: 1 objective, not offered to parents\n" in said


async def test_the_command_fails_with_a_clear_message(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """So the server doesn't start with half a syllabus."""
    monkeypatch.setattr(loader, "DATA", write(tmp_path, dino=small(TAILS, TAILS)))
    with pytest.raises(SystemExit, match=r"dino\.json: 1Dd\.02 is there twice"):
        await loader.main()
