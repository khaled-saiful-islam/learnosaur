"""A sound says the words of a family's game, so it goes when the game goes (SAFE-3)."""

import asyncio
from collections.abc import Callable, Iterator
from datetime import timedelta
from pathlib import Path
from time import monotonic
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.main import app
from app.voice import sounds
from app.voice.ilmu import Voice
from app.voice.sounds import forget_the_rest, get_voice
from tests.bank.games import bank_id, load_bank, quick, take
from tests.helpers import PASSWORD, Family, new_game
from tests.making.builds import UseParts
from tests.making.test_changing import change
from tests.voice.test_ilmu import Ilmu

SPRINT, TWINS = "Meadow sprint", "Times table twins"
OURS = "Not quite. Have another look."


@pytest.fixture
def ilmu(tmp_path: Path) -> Iterator[Ilmu]:
    """The real voice, with a pretend ILMU behind it."""
    pretend = Ilmu(tmp_path / "sounds")
    voice: Voice = pretend.voice()
    app.dependency_overrides[get_voice] = lambda: voice
    yield pretend
    del app.dependency_overrides[get_voice]


@pytest.fixture
async def sprint(parent: Family) -> str:
    return await new_game(parent, SPRINT)


async def hear(client: AsyncClient, game: str, *texts: str) -> None:
    for it in texts:
        reply = await client.get(f"/api/voice/{game}", params={"text": it})
        assert reply.status_code == 200, it


async def too_slow(db: AsyncSession, *_: object) -> None:
    """What a database does that needs longer than we allow. It isn't an SQLAlchemyError."""
    connection = await (await db.connection()).get_raw_connection()
    assert connection.driver_connection
    await connection.driver_connection.execute("select pg_sleep(9)", timeout=0.1)


async def is_kept(ilmu: Ilmu, words: str) -> bool:
    return await ilmu.voice(key="").kept(words) is not None


async def test_the_sounds_of_a_deleted_game_go(
    parent_client: AsyncClient, ilmu: Ilmu, sprint: str
) -> None:
    await hear(parent_client, sprint, "5 × 3", "15", OURS)
    assert len(ilmu.files) == 3
    assert (await parent_client.delete(f"/api/games/{sprint}")).status_code == 204
    # Every game says this one.
    assert len(ilmu.files) == 1
    assert await is_kept(ilmu, OURS)


async def test_what_another_game_says_stays(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    other_parent: Family,
    ilmu: Ilmu,
    sprint: str,
) -> None:
    """Also when it's another family's, and nobody has heard it there yet."""
    theirs = await new_game(other_parent, SPRINT)
    await hear(parent_client, sprint, "5 × 3")
    await parent_client.delete(f"/api/games/{sprint}")
    assert await is_kept(ilmu, "5 × 3")
    await strangers_client.delete(f"/api/games/{theirs}")
    assert ilmu.files == []


async def test_a_changed_question_leaves_no_sound_behind(
    parent_client: AsyncClient, stand_in: UseParts, ilmu: Ilmu, sprint: str
) -> None:
    new: dict[str, Any] = {
        "ask": "5 × 4",
        "choices": ["20", "9", "25"],
        "answer": 0,
        "why": "Count in fives.",
    }
    old = ("5 × 3", "15", "8")
    await hear(parent_client, sprint, *old)
    assert (await change(parent_client, sprint, answer=0)).status_code == 422
    assert [await is_kept(ilmu, it) for it in old] == [True] * 3

    assert (await change(parent_client, sprint, **new)).status_code == 200
    # Other questions still have a 15 and an 8.
    assert [await is_kept(ilmu, it) for it in old] == [False, True, True]


async def test_a_deleted_question_leaves_no_sound_behind(
    parent_client: AsyncClient, ilmu: Ilmu, sprint: str
) -> None:
    old = ("5 × 3", "15", "8")
    await hear(parent_client, sprint, *old)
    assert (await parent_client.delete(f"/api/games/{sprint}/items/i3")).status_code == 200
    # Other questions still have a 15 and an 8.
    assert [await is_kept(ilmu, it) for it in old] == [False, True, True]


async def test_the_sounds_of_a_deleted_family_go(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    parent: Family,
    other_parent: Family,
    ilmu: Ilmu,
    sprint: str,
) -> None:
    twins, theirs = await new_game(parent, TWINS), await new_game(other_parent, TWINS)
    await hear(parent_client, sprint, "5 × 3")
    await hear(parent_client, twins, "3 × 4")
    await hear(strangers_client, theirs, "3 × 4")
    reply = await parent_client.request("DELETE", "/api/account", json={"password": PASSWORD})
    assert reply.status_code == 204
    assert [await is_kept(ilmu, it) for it in ("5 × 3", "3 × 4")] == [False, True]


async def test_a_game_in_the_bank_keeps_its_sounds(
    parent_client: AsyncClient, ilmu: Ilmu, tmp_path: Path, dinosaur_list: None
) -> None:
    """Otherwise ILMU would make them again for every parent who plays it."""
    await load_bank(tmp_path / "bank", {"stomps": quick("Stomps")})
    stomps = await bank_id("stomps")
    await hear(parent_client, stomps, "1 + 1", "1 + 1")
    assert await is_kept(ilmu, "1 + 1")
    assert len(ilmu.asked) == 1

    async def take_and_delete() -> None:
        copy = (await take(parent_client, stomps)).json()["id"]
        assert (await parent_client.delete(f"/api/games/{copy}")).status_code == 204

    await take_and_delete()
    assert await is_kept(ilmu, "1 + 1")

    # Once it has left the bank, its sounds go with the last copy.
    copy = (await take(parent_client, stomps)).json()["id"]
    await load_bank(tmp_path / "bank", {})
    await parent_client.delete(f"/api/games/{copy}")
    assert ilmu.files == []


async def while_it_is_made(
    client: AsyncClient, ilmu: Ilmu, game: str, meanwhile: Callable[[], object]
) -> None:
    ilmu.wait.clear()
    hearing = asyncio.create_task(hear(client, game, "5 × 3"))
    async with asyncio.timeout(5):
        while not ilmu.asked:  # noqa: ASYNC110
            await asyncio.sleep(0.01)
    reply = meanwhile()
    assert asyncio.iscoroutine(reply)
    assert (await reply).is_success
    ilmu.wait.set()
    await hearing


async def test_a_game_that_is_deleted_while_its_sound_is_made(
    parent_client: AsyncClient, ilmu: Ilmu, sprint: str
) -> None:
    await while_it_is_made(
        parent_client, ilmu, sprint, lambda: parent_client.delete(f"/api/games/{sprint}")
    )
    assert ilmu.files == []


async def test_a_question_that_is_changed_while_its_sound_is_made(
    parent_client: AsyncClient, stand_in: UseParts, ilmu: Ilmu, sprint: str
) -> None:
    await while_it_is_made(
        parent_client, ilmu, sprint, lambda: change(parent_client, sprint, ask="3 × 5")
    )
    assert ilmu.files == []


async def test_a_sound_that_cannot_be_deleted_is_in_the_log_without_its_words(
    parent_client: AsyncClient,
    ilmu: Ilmu,
    sprint: str,
    monkeypatch: pytest.MonkeyPatch,
    server_log: Callable[[], str],
) -> None:
    """The game is gone. That the disk has a problem isn't the parent's."""

    def broken(*_: object, **__: object) -> None:
        raise PermissionError(words)

    words = "5 × 3"
    await hear(parent_client, sprint, words)
    monkeypatch.setattr(Path, "unlink", broken)
    server_log()
    assert (await parent_client.delete(f"/api/games/{sprint}")).status_code == 204
    log = server_log()
    assert "Deleting a sound failed: PermissionError" in log
    assert words not in log


async def test_a_database_problem_afterwards_does_not_say_it_failed(
    parent_client: AsyncClient,
    stand_in: UseParts,
    ilmu: Ilmu,
    sprint: str,
    monkeypatch: pytest.MonkeyPatch,
    server_log: Callable[[], str],
) -> None:
    async def broken(db: AsyncSession, texts: object) -> None:
        await db.execute(text("select 1 / 0"))

    monkeypatch.setattr("app.voice.sounds._in_a_game", broken)
    changed = await change(parent_client, sprint, ask="Purple × 3", say="Purple hats")
    assert (changed.status_code, changed.json()["id"]) == (200, sprint)
    assert (await parent_client.delete(f"/api/games/{sprint}")).status_code == 204
    log = server_log()
    assert log.count("Looking for sounds to delete failed: DataError") == 2
    assert "Purple" not in log


def everything_in(ilmu: Ilmu) -> list[Path]:
    return [it for it in ilmu.folder.rglob("*") if it.is_file()]


async def test_when_the_database_is_too_slow_the_sounds_go_later(
    parent_client: AsyncClient,
    other_parent: Family,
    ilmu: Ilmu,
    sprint: str,
    monkeypatch: pytest.MonkeyPatch,
    server_log: Callable[[], str],
) -> None:
    """The game is gone, so that's what we say. Its sounds may not stay for ever (SAFE-3)."""
    await hear(parent_client, sprint, "5 × 3", "16", OURS)
    server_log()
    with monkeypatch.context() as slow:
        slow.setattr(sounds, "_in_a_game", too_slow)
        assert (await parent_client.delete(f"/api/games/{sprint}")).status_code == 204
        await forget_the_rest(ilmu.voice())  # It's still too slow.
    log = server_log()
    assert log.count("Looking for sounds to delete failed: TimeoutError") == 2
    assert "5 × 3" not in log
    for words in ("5 × 3", "16", OURS):
        assert await is_kept(ilmu, words)

    # Meanwhile another family got a game that says one of them.
    await new_game(other_parent, TWINS)
    # A new voice, because the server may have started again since.
    await forget_the_rest(ilmu.voice())
    assert [await is_kept(ilmu, it) for it in ("5 × 3", "16", OURS)] == [False, True, True]
    # What we wrote down about it has gone too, because it's the words of a game.
    assert len(everything_in(ilmu)) == 2


async def test_only_words_that_have_a_sound_are_written_down(
    parent_client: AsyncClient, ilmu: Ilmu, sprint: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    await hear(parent_client, sprint, "5 × 3")
    monkeypatch.setattr(sounds, "_in_a_game", too_slow)
    await parent_client.delete(f"/api/games/{sprint}")
    # Both are said in the same way, so they share the sound. Another game may have only one.
    assert await ilmu.voice().to_forget() == {"5 × 3", "5 times 3"}


async def test_a_change_is_saved_when_the_database_is_too_slow_for_its_sounds(
    parent_client: AsyncClient,
    stand_in: UseParts,
    ilmu: Ilmu,
    sprint: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    await hear(parent_client, sprint, "5 × 3")
    with monkeypatch.context() as slow:
        slow.setattr(sounds, "_in_a_game", too_slow)
        reply = await change(parent_client, sprint, ask="3 × 5")
    assert (reply.status_code, reply.json()["id"]) == (200, sprint)
    await forget_the_rest(ilmu.voice())
    assert everything_in(ilmu) == []


async def test_a_sound_is_heard_when_the_database_is_too_slow_afterwards(
    parent_client: AsyncClient, ilmu: Ilmu, sprint: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Its game was deleted while it was made, and we can't tell. Later we can."""
    with monkeypatch.context() as slow:
        slow.setattr(sounds, "_says", too_slow)
        await while_it_is_made(
            parent_client, ilmu, sprint, lambda: parent_client.delete(f"/api/games/{sprint}")
        )
    assert await is_kept(ilmu, "5 × 3")
    await forget_the_rest(ilmu.voice())
    assert everything_in(ilmu) == []


async def test_the_server_looks_again_by_itself(
    parent_client: AsyncClient,
    ilmu: Ilmu,
    sprint: str,
    monkeypatch: pytest.MonkeyPatch,
    server_log: Callable[[], str],
) -> None:
    """When it starts, and then every few minutes. One bad try doesn't end it."""
    await hear(parent_client, sprint, "5 × 3")
    with monkeypatch.context() as slow:
        slow.setattr(sounds, "_in_a_game", too_slow)
        await parent_client.delete(f"/api/games/{sprint}")

    voice, tries, words = ilmu.voice(), 0, " ".join(["Purple", "hats"])

    async def fails_once() -> frozenset[str]:
        nonlocal tries
        tries += 1
        if tries == 1:
            raise RuntimeError(words)
        return await Voice.to_forget(voice)

    monkeypatch.setattr(voice, "to_forget", fails_once)
    monkeypatch.setattr(sounds, "_voice", voice)
    monkeypatch.setattr(sounds, "LOOK_AGAIN_AFTER", timedelta(seconds=0.01))
    server_log()
    async with app.router.lifespan_context(app), asyncio.timeout(5):
        while everything_in(ilmu):  # noqa: ASYNC110
            await asyncio.sleep(0.01)
    seen = tries
    await asyncio.sleep(0.05)
    assert tries == seen  # It stops with the server.
    log = server_log()
    assert "Deleting sounds later failed: RuntimeError" in log
    assert words not in log


async def test_many_sounds_never_keep_the_server_busy(ilmu: Ilmu) -> None:
    """A family that leaves may have thousands of texts. Others can go on meanwhile."""
    voice = ilmu.voice()
    leaving = asyncio.create_task(voice.forget({f"{n} × 3 = {n * 3}" for n in range(30_000)}, ()))
    longest = 0.0
    while not leaving.done():
        before = monotonic()
        await asyncio.sleep(0)
        longest = max(longest, monotonic() - before)
    await leaving
    assert longest < 0.5
