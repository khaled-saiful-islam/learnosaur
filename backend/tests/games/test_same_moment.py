"""Two people, or two devices, doing something at the same moment. Never an error or a mix."""

import asyncio
from unittest.mock import AsyncMock
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.accounts.models import Parent
from app.children.models import Child
from app.children.service import FamilyGoneError
from app.db import SessionFactory
from app.games.models import Round, Share
from app.games.service import share_game
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    finish,
    finish_first,
    my_games,
    play,
    share,
    share_after,
    start,
    tries_for,
)


async def shares_of(db: AsyncSession, game: str) -> set[str]:
    found = await db.scalars(select(Share.child_id).where(Share.game_id == UUID(game)))
    return {str(child_id) for child_id in found}


async def test_two_parents_share_the_same_game(
    parent_client: AsyncClient, kid: Kid, brother: Kid, game: str, db: AsyncSession
) -> None:
    """Both start from an empty nest. One is first, and the others are told to look again."""
    choices = [[kid], [brother], [kid, brother]] * 5
    replies = await asyncio.gather(
        *(share_after(parent_client, game, [], *kids) for kids in choices)
    )
    left = await shares_of(db, game)
    for kids, reply in zip(choices, replies, strict=True):
        # Asking for what's already so is fine: that may be the same tap, sent again.
        assert reply.status_code == (200 if {it.id for it in kids} == left else 409)
    assert left


async def test_the_second_parent_waits_and_then_looks_again(
    parent_client: AsyncClient,
    parent: Family,
    kid: Kid,
    brother: Kid,
    game: str,
    db: AsyncSession,
) -> None:
    """Without waiting its turn, it wouldn't see her share, and both would be left."""
    await db.execute(select(Parent.id).where(Parent.id == parent.id).with_for_update())
    db.add(Share(game_id=UUID(game), child_id=UUID(kid.id)))
    await db.flush()
    reply = await finish_first(db, share_after(parent_client, game, [], brother))
    assert reply.status_code == 409
    assert await shares_of(db, game) == {kid.id}


async def test_sharing_with_a_child_who_is_being_deleted(
    parent_client: AsyncClient, kid: Kid, brother: Kid, shared_game: str, db: AsyncSession
) -> None:
    await db.execute(delete(Child).where(Child.id == UUID(brother.id)))
    reply = await finish_first(db, share(parent_client, shared_game, brother))
    assert reply.status_code == 404
    assert await shares_of(db, shared_game) == {kid.id}


async def test_unsharing_from_a_child_who_is_being_deleted(
    parent_client: AsyncClient, kid: Kid, shared_game: str, db: AsyncSession
) -> None:
    await db.execute(delete(Child).where(Child.id == UUID(kid.id)))
    reply = await finish_first(db, share(parent_client, shared_game))
    assert (reply.status_code, reply.json()["shared_with"]) == (200, [])


async def test_sharing_while_the_account_is_deleted(
    parent_client: AsyncClient, kid: Kid, game: str, parent: Family, db: AsyncSession
) -> None:
    await db.execute(delete(Parent).where(Parent.id == parent.id))
    reply = await finish_first(db, share(parent_client, game, kid))
    assert (reply.status_code, reply.json()["detail"]) == (401, "Sign in first.")


async def test_sharing_when_the_account_is_deleted_just_after_we_saw_who_asks(
    parent_client: AsyncClient,
    kid: Kid,
    game: str,
    parent: Family,
    db: AsyncSession,
) -> None:
    await db.execute(delete(Parent).where(Parent.id == parent.id))
    async with SessionFactory() as second:
        with pytest.raises(FamilyGoneError):
            await finish_first(db, share_game(second, parent.id, UUID(game), {UUID(kid.id)}, set()))


async def test_a_parent_whose_family_is_gone_is_asked_to_sign_in(
    parent_client: AsyncClient, game: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.games.service.share_game", AsyncMock(side_effect=FamilyGoneError))
    assert (await share(parent_client, game)).status_code == 401


async def test_starting_the_same_round_many_times_at_once(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    round_id = str(uuid4())
    replies = await asyncio.gather(*(start(kids_client, shared_game, round_id) for _ in range(8)))
    assert [reply.status_code for reply in replies] == [201] * 8
    assert all(reply.json() == replies[0].json() for reply in replies)
    assert await db.scalar(select(func.count()).select_from(Round)) == 1


@pytest.mark.parametrize("whose", ["hers", "his"])
async def test_starting_a_round_that_is_being_started(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    game: str,
    db: AsyncSession,
    whose: str,
) -> None:
    await share(parent_client, game, kid, brother)
    round_id = uuid4()
    child_id = UUID(kid.id if whose == "hers" else brother.id)
    db.add(Round(id=round_id, game_id=UUID(game), child_id=child_id))
    await db.flush()
    reply = await finish_first(db, start(kids_client, game, str(round_id)))
    assert reply.status_code == (201 if whose == "hers" else 404)
    assert (await db.scalars(select(Round.child_id))).all() == [child_id]


async def test_starting_while_the_parent_unshares(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    await db.execute(delete(Share))
    assert (await finish_first(db, start(kids_client, shared_game))).status_code == 404
    assert await db.scalar(select(func.count()).select_from(Round)) == 0


async def test_starting_while_the_child_is_deleted(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    await db.execute(delete(Child))
    assert (await finish_first(db, start(kids_client, shared_game))).status_code == 404


async def test_finishing_twice_at_the_same_moment(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    """The first one counts, whichever that is, and everyone hears its result."""
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    results = [tries_for("Rounding nests", wrong) for wrong in (0, 2, 9) * 3]
    replies = await asyncio.gather(*(finish(kids_client, round_id, it) for it in results))
    assert [reply.status_code for reply in replies] == [200] * 9
    assert all(reply.json() == replies[0].json() for reply in replies)
    played = (await db.scalars(select(Round))).one()
    assert replies[0].json() == {"stars": played.stars, "best_stars": played.stars}


async def test_finishing_a_round_that_is_being_finished(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    played = (await db.scalars(select(Round))).one()
    played.finished_at = clock.now()
    played.first_time_right, played.items, played.stars = 0, 12, 1
    await db.flush()
    second = finish(kids_client, round_id, tries_for("Rounding nests"))
    assert (await finish_first(db, second)).json() == {"stars": 1, "best_stars": 1}
    assert (await my_games(kids_client))[0]["best_stars"] == 1


async def test_finishing_while_the_child_is_deleted(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    await db.execute(delete(Child))
    reply = await finish_first(db, finish(kids_client, round_id, tries_for("Rounding nests")))
    assert reply.status_code == 404


async def test_a_busy_family_deletes_its_account(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    game: str,
    db: AsyncSession,
) -> None:
    """Everything at once, in no set order. Nobody gets an error, and nothing is left behind."""
    await share(parent_client, game, kid, brother)
    account = {"password": PASSWORD}
    replies = await asyncio.gather(
        *(play(device, game) for device in (kids_client, brothers_client) for _ in range(6)),
        *(share(parent_client, game, *kids) for kids in ([kid], [kid, brother], [brother]) * 3),
        parent_client.delete(f"/api/children/{brother.id}"),
        parent_client.request("DELETE", "/api/account", json=account),
        *(play(kids_client, game) for _ in range(6)),
    )
    codes = {reply.status_code for reply in replies}
    assert codes <= {200, 204, 401, 403, 404, 409}, codes
    for table in (Parent, Child, Share, Round):
        assert await db.scalar(select(func.count()).select_from(table)) == 0
