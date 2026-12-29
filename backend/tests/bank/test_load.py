"""Loading the bank's files. They're the master copy, and families' games link to what's loaded."""

import asyncio
from pathlib import Path
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import ColumnElement, func, literal_column, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.bank import load as loader
from app.bank.load import GAMES, BankError, load
from app.bank.models import BankGame, BankGameGoal
from app.db import SessionFactory
from app.syllabus.load import DATA
from app.syllabus.load import load as load_syllabus
from app.syllabus.models import Objective
from tests.bank.games import BONE, HOLE, ROAR, STOMP, bank_id, load_bank, quick, titles, write
from tests.bank.games import with_question as change
from tests.helpers import finish_first
from tests.syllabus.dinosaur import BONES, STOMPS, TAILS, Raw, load_files, small, syllabus

GOOD = quick("A good one")


@pytest.fixture
def folder(tmp_path: Path, dinosaur_list: None) -> Path:
    return tmp_path / "bank"


async def count(db: AsyncSession, table: type[BankGame | BankGameGoal]) -> int:
    return await db.scalar(select(func.count()).select_from(table)) or 0


async def stored(db: AsyncSession, slug: str) -> BankGame:
    """As it is now, even if `db` has read it before."""
    fresh = select(BankGame).where(BankGame.slug == slug).execution_options(populate_existing=True)
    return (await db.scalars(fresh)).one()


async def goals(db: AsyncSession, slug: str) -> list[str]:
    linked = (
        select(Objective.code)
        .join(BankGameGoal, BankGameGoal.objective_id == Objective.id)
        .join(BankGame, BankGame.id == BankGameGoal.bank_game_id)
        .where(BankGame.slug == slug)
        .order_by(Objective.position)
    )
    return list(await db.scalars(linked))


async def test_everything_in_a_file_is_stored(folder: Path, db: AsyncSession) -> None:
    raw = quick("Bones and stomps", BONE, STOMP, level="advanced")
    await load_bank(folder, {"maths-y1-advanced-bones": raw})
    game = await stored(db, "maths-y1-advanced-bones")
    assert (game.title, game.subject, game.year) == ("Bones and stomps", "maths", 1)
    assert (game.level, game.retired) == ("advanced", False)
    # Its first question is about bones.
    assert game.topic == "Bones"
    assert [it["ask"] for it in game.content["items"]] == [
        it["ask"] for it in raw["content"]["items"]
    ]
    assert await goals(db, "maths-y1-advanced-bones") == [STOMP, BONE]


async def test_loading_again_changes_nothing(folder: Path, db: AsyncSession) -> None:
    """Not even a row written again with the same text: Postgres would give it a new xmin."""
    written: ColumnElement[str] = literal_column("xmin::text")

    async def everything() -> list[Any]:
        games = await db.execute(select(BankGame.id, written).order_by(BankGame.slug))
        links = await db.execute(
            select(BankGameGoal.bank_game_id, BankGameGoal.objective_id, written).order_by(
                BankGameGoal.bank_game_id, BankGameGoal.objective_id
            )
        )
        return [*games, *links]

    files = {"a": quick("A", STOMP, BONE), "b": quick("B"), "c": quick("C", retired=True)}
    await load_bank(folder, files)
    before = await everything()
    await load_bank(folder, files)
    assert await everything() == before
    assert len(before) == 3 + 4


async def test_a_corrected_file_corrects_the_row_and_keeps_its_id(
    folder: Path, db: AsyncSession
) -> None:
    await load_bank(folder, {"a": quick("Stomps", STOMP, BONE)})
    before = (await stored(db, "a")).id

    corrected = change(quick("Holes", HOLE, year=2, level="medium"), 1, why="It's one more.")
    await load_bank(folder, {"a": corrected})
    after = await stored(db, "a")
    assert after.id == before
    assert (after.title, after.year, after.level) == ("Holes", 2, "medium")
    assert (after.topic, after.content["items"][0]["why"]) == ("A hole", "It's one more.")
    assert await goals(db, "a") == [HOLE]
    assert await count(db, BankGame) == 1


async def test_new_words_in_the_syllabus_reach_the_shelf(
    folder: Path, tmp_path: Path, parent_client: AsyncClient
) -> None:
    """The syllabus is loaded first, so its topic can have another name by now."""
    await load_bank(folder, {"a": quick("Stomps")})
    raw = syllabus()
    raw["areas"] = [
        {**area, "topics": [{**it, "name": f"New {it['name']}"} for it in area["topics"]]}
        for area in raw["areas"]
    ]
    await load_files(tmp_path, dino=raw)
    await load_bank(folder, {"a": quick("Stomps")})
    assert await titles(parent_client, search="new tails and feet") == ["Stomps"]


@pytest.mark.parametrize("how", ["gone", "retired"])
async def test_a_game_can_leave_the_bank_and_come_back(
    folder: Path, parent_client: AsyncClient, how: str
) -> None:
    files = {"a": quick("Stomps"), "b": quick("Bones", BONE)}
    await load_bank(folder, files)
    first = await bank_id("a")

    without = {**files, "a": {**files["a"], "retired": True}}
    if how == "gone":
        del without["a"]
    await load_bank(folder, without)
    assert await titles(parent_client) == ["Bones"]
    for path in (f"/api/bank/{first}", f"/api/bank/{first}/round"):
        assert (await parent_client.get(path)).status_code == 404

    await load_bank(folder, files)
    assert await titles(parent_client) == ["Stomps", "Bones"]
    assert await bank_id("a") == first


# What's wrong with the file, and what the message has to say about it.
WRONG: dict[str, tuple[Raw, str]] = {
    "nobody has read it": (quick("A", read_by=[]), "read_by"),
    "only one has read it": (quick("A", read_by=["lead"]), "read_by.*two"),
    "the same one twice": (quick("A", read_by=["lead", " Lead"]), "read_by.*two"),
    "it doesn't say who has read it": (
        {name: it for name, it in quick("A").items() if name != "read_by"},
        "read_by",
    ),
    "a reader without a name": (quick("A", read_by=["lead", " "]), "read_by"),
    "a topic of its own": (quick("A", topic="Feet"), "topic"),
    "no title": (quick(" "), "title"),
    "something hidden in the title": (quick("A\u2800B"), "title.*hidden"),
    "a subject we don't have": (quick("A", subject="stomping"), "subject"),
    "a subject without a list": (quick("A", subject="humanities"), "no list for humanities"),
    "Year 7": (quick("A", year=7), "year"),
    "a year as text": (quick("A", year="1"), "year"),
    "a level we don't have": (quick("A", level="hard"), "level"),
    "retired as text": (quick("A", retired="no"), "retired"),
    "nine questions": (quick("A", count=9), "10 to 12.*9"),
    "13 questions": (quick("A", count=13), "10 to 12.*13"),
    "a kind of game we don't have": (quick("A", content={"type": "chess"}), "content.*chess"),
    "an answer that points at nothing": (change(quick("A"), 3, answer=5), "q3.*answer"),
    "a field we don't know": (change(quick("A"), 3, hint="Two"), "q3.*hint"),
    "a question without a reason": (change(quick("A"), 3, why=""), "q3.*why"),
    "two answers only a computer can tell apart": (
        change(quick("A"), 3, choices=["4", "4\u200d"]),
        "q3.*same",
    ),
    "something hidden in a question": (change(quick("A"), 3, ask="3\u28001"), "hidden"),
    "a question without a goal": (quick("A", *[STOMP] * 11, None), "q12.*goal"),
    "a goal nobody has heard of": (change(quick("A"), 3, goal="1Xx.01"), r"q3.*1Xx\.01"),
    "a goal of another year": (change(quick("A"), 3, goal=ROAR), rf"q3.*{ROAR}"),
    "a goal families practise together": (
        change(quick("A"), 3, goal=TAILS["code"]),
        rf"q3.*{TAILS['code']}",
    ),
}


@pytest.mark.parametrize(("raw", "message"), WRONG.values(), ids=WRONG)
async def test_a_wrong_file_stops_everything(
    folder: Path, db: AsyncSession, raw: Raw, message: str
) -> None:
    """One line names the file and the place in it. The good file isn't loaded either."""
    with pytest.raises(BankError, match=rf"^b-wrong\.json: .*{message}") as error:
        await load_bank(folder, {"a-good": GOOD, "b-wrong": raw})
    assert "\n" not in str(error.value)
    assert await count(db, BankGame) == 0


async def test_a_wrong_file_leaves_the_bank_as_it_was(
    folder: Path, parent_client: AsyncClient
) -> None:
    await load_bank(folder, {"a": quick("Stomps"), "b": quick("Bones", BONE)})
    with pytest.raises(BankError):
        await load_bank(folder, {"a": quick("Loud stomps"), "b": quick("Bones", ROAR)})
    assert await titles(parent_client) == ["Stomps", "Bones"]


@pytest.mark.parametrize("raw", [b"", b"{", b"[]", b'{"content": [}', b"\xff\xfe"])
async def test_a_broken_file_stops_everything(folder: Path, raw: bytes) -> None:
    write(folder, {})
    (folder / "a.json").write_bytes(raw)
    async with SessionFactory() as session:
        with pytest.raises(BankError, match=r"^a\.json: "):
            await load(session, folder)


async def test_every_wrong_file_is_named_at_once(folder: Path) -> None:
    """With 72 files, one mistake at a time would take all day."""
    wrong = {
        "a": change(change(quick("A"), 2, why=""), 5, answer=9),
        "b": quick("B", count=3),
    }
    with pytest.raises(BankError) as error:
        await load_bank(folder, wrong)
    lines = str(error.value).splitlines()
    assert [line.partition(":")[0] for line in lines] == ["a.json", "a.json", "b.json"]
    assert "q2" in lines[0]
    assert "q5" in lines[1]


@pytest.mark.parametrize("slug", ["Maths-Y1", "maths y1", "maths_y1", "a" * 101])
async def test_a_name_that_is_no_slug_stops_everything(folder: Path, slug: str) -> None:
    with pytest.raises(BankError, match=rf"^{slug}\.json: .*name"):
        await load_bank(folder, {slug: GOOD})


@pytest.mark.parametrize("title", ["Stomp and count", "stomp  and COUNT"])
async def test_a_parent_never_sees_two_games_with_one_title(folder: Path, title: str) -> None:
    with pytest.raises(BankError, match=r"^b\.json: .*a\.json"):
        await load_bank(folder, {"a": quick("Stomp and count"), "b": quick(title, BONE)})


async def test_another_year_may_have_the_same_title(folder: Path, db: AsyncSession) -> None:
    await load_bank(folder, {"a": quick("Find it"), "b": quick("Find it", HOLE, year=2)})
    assert await count(db, BankGame) == 2


async def test_a_better_game_may_take_the_title_of_a_retired_one(
    folder: Path, parent_client: AsyncClient
) -> None:
    old = quick("Find it", retired=True)
    await load_bank(folder, {"a": old, "b": quick("Find it", BONE)})
    assert await titles(parent_client) == ["Find it"]


async def test_a_subject_that_is_off_waits_until_it_is_switched_on(
    folder: Path, tmp_path: Path, parent_client: AsyncClient
) -> None:
    """Its files are checked meanwhile, with the list it will have."""
    science = small(BONES, subject="science", offered=False)
    await load_files(tmp_path, science=science)
    files = {"a": quick("Stomps"), "s": quick("Bones", BONE, subject="science")}
    await load_bank(folder, files)
    waiting = await bank_id("s")
    assert await titles(parent_client) == ["Stomps"]
    assert await titles(parent_client, subject="science") == []
    assert (await parent_client.get(f"/api/bank/{waiting}")).status_code == 404
    assert (await parent_client.get(f"/api/bank/{waiting}/round")).status_code == 404
    reply = await parent_client.post(f"/api/bank/{waiting}/copy", json={"child_ids": []})
    assert reply.status_code == 404

    with pytest.raises(BankError, match=r"^s\.json: .*q1.*1Dd\.01"):
        await load_bank(folder, {**files, "s": quick("Bones", STOMP, subject="science")})

    await load_files(tmp_path, science={**science, "offered": True})
    await load_bank(folder, files)
    assert await titles(parent_client, subject="science") == ["Bones"]
    assert (await parent_client.get(f"/api/bank/{waiting}")).status_code == 200


async def test_only_the_offered_list_counts(folder: Path, tmp_path: Path, db: AsyncSession) -> None:
    """A goal that's only in another edition isn't one a parent can find."""
    newer = {"offered": False, "edition": "Second egg, 2027", "read_on": "2027-01-01"}
    trial = small(STOMPS, {**BONES, "code": "1New.01"}, **newer)
    await load_files(tmp_path, trial=trial)
    await load_bank(folder, {"a": quick("Stomps")})
    with pytest.raises(BankError, match=r"1New\.01"):
        await load_bank(folder, {"a": quick("Stomps", "1New.01")})


async def test_many_servers_start_at_once(folder: Path, db: AsyncSession) -> None:
    files = {"a": quick("A", STOMP, BONE), "b": quick("B")}
    await load_bank(folder, files)

    async def start() -> None:
        async with SessionFactory() as session:
            await load(session, folder)

    await asyncio.gather(*(start() for _ in range(8)))
    assert (await count(db, BankGame), await count(db, BankGameGoal)) == (2, 3)


async def test_the_second_server_waits_for_the_first(folder: Path, db: AsyncSession) -> None:
    """Without waiting its turn, it wouldn't see the first one's row, and would add it again."""
    first = BankGame(
        slug="a",
        title="Stomps",
        subject="maths",
        year=1,
        level="easy",
        topic="Tails and feet",
        topic_position=1,
        content=GOOD["content"],
        retired=False,
    )
    db.add(first)
    await db.flush()
    await finish_first(db, load_bank(folder, {"a": quick("Loud stomps")}))
    assert (await stored(db, "a")).title == "Loud stomps"
    assert await count(db, BankGame) == 1


async def test_without_files_the_bank_is_empty(
    folder: Path, tmp_path: Path, parent_client: AsyncClient
) -> None:
    await load_bank(folder, {})
    async with SessionFactory() as session:
        await load(session, tmp_path / "not-there")
    assert await titles(parent_client) == []


async def test_the_command_says_what_it_loaded(
    folder: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(loader, "GAMES", folder)
    await loader.main()
    assert "Games bank: 0 games\n" in capsys.readouterr().out
    await load_bank(folder, {"a": quick("A"), "b": quick("B"), "c": quick("C", retired=True)})
    await loader.main()
    assert "Games bank: 2 games, 1 retired\n" in capsys.readouterr().out


async def test_the_command_fails_with_a_clear_message(
    folder: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """So the server doesn't start with half a bank."""
    with pytest.raises(BankError):
        await load_bank(folder, {"a": quick("A", count=3)})
    monkeypatch.setattr(loader, "GAMES", folder)
    with pytest.raises(SystemExit, match=r"a\.json: .*10 to 12"):
        await loader.main()


async def test_our_own_files_can_be_loaded(db: AsyncSession) -> None:
    """The ones every server gets, with the real syllabus."""
    await load_syllabus(db, DATA)
    files = await load(db, GAMES)
    assert await count(db, BankGame) == len(files)
