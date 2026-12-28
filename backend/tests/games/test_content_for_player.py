"""Who may have the words of a game. The voice relies on this too."""

from uuid import UUID, uuid4

import pytest
from fastapi import HTTPException
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.access.service import Actor
from app.games.service import GameNotFoundError, content_for_player
from tests.helpers import Family, Kid, new_kid, play, sample, share, start


def parent_of(family: Family) -> Actor:
    return Actor(role="parent", parent_id=family.id, device_id=uuid4())


def child_of(family: Family, kid: Kid) -> Actor:
    return Actor(role="child", parent_id=family.id, device_id=uuid4(), child_id=UUID(kid.id))


async def may_have(db: AsyncSession, player: Actor, game: str) -> bool:
    try:
        content = await content_for_player(db, player, UUID(game))
    except GameNotFoundError:
        return False
    assert content == sample("Rounding nests").content
    return True


async def test_a_refusal_is_the_usual_404(db: AsyncSession, parent: Family) -> None:
    """A route can call this and leave the refusal alone."""
    with pytest.raises(HTTPException) as refusal:
        await content_for_player(db, parent_of(parent), uuid4())
    assert (refusal.value.status_code, refusal.value.detail) == (404, "We can't find that game.")


async def test_a_parent_may_have_their_own_games_only(
    db: AsyncSession, parent: Family, other_parent: Family, game: str
) -> None:
    assert await may_have(db, parent_of(parent), game)
    assert not await may_have(db, parent_of(other_parent), game)
    assert not await may_have(db, parent_of(parent), str(uuid4()))


async def test_a_child_may_have_what_is_shared_with_them(
    db: AsyncSession, parent_client: AsyncClient, parent: Family, kid: Kid, brother: Kid, game: str
) -> None:
    aina, danish = child_of(parent, kid), child_of(parent, brother)
    assert not await may_have(db, aina, game)
    await share(parent_client, game, kid)
    assert await may_have(db, aina, game)
    assert not await may_have(db, danish, game)
    assert not await may_have(db, aina, str(uuid4()))
    await share(parent_client, game)
    assert not await may_have(db, aina, game)


@pytest.mark.parametrize("finished", [False, True])
async def test_a_child_keeps_the_words_of_a_round_they_started(
    db: AsyncSession,
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    brother: Kid,
    shared_game: str,
    finished: bool,
) -> None:
    """The parent may unshare it half-way, and the round goes on (SHARE-6)."""
    await (play if finished else start)(kids_client, shared_game)
    await share(parent_client, shared_game)
    assert await may_have(db, child_of(parent, kid), shared_game)
    assert not await may_have(db, child_of(parent, brother), shared_game)


async def test_a_device_where_nobody_said_who_they_are_gets_nothing(
    db: AsyncSession, kids_client: AsyncClient, parent: Family, shared_game: str
) -> None:
    await start(kids_client, shared_game)
    nobody = Actor(role="device", parent_id=parent.id, device_id=uuid4())
    assert not await may_have(db, nobody, shared_game)


async def test_another_familys_child_gets_nothing(
    db: AsyncSession, strangers_client: AsyncClient, other_parent: Family, shared_game: str
) -> None:
    zara = await new_kid(strangers_client, "Zara")
    assert not await may_have(db, child_of(other_parent, zara), shared_game)
