"""The voice reads a game to whoever may play it, and nothing else to anyone."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from httpx import AsyncClient, Response

from app.main import app
from app.voice.ilmu import NoVoiceError, Voice
from app.voice.sounds import get_voice
from tests.bank.games import bank_id, load_bank, quick, take
from tests.helpers import Kid, hand_over, share


class FakeVoice(Voice):
    def __init__(self) -> None:
        super().__init__("https://ilmu.test", "", Path("/nowhere"))
        self.said: list[str] = []
        self.is_away = False

    async def read_aloud(self, text: str) -> bytes:
        if self.is_away:
            raise NoVoiceError
        self.said.append(text)
        return b"ID3" + text.encode()


@pytest.fixture
def voice() -> Iterator[FakeVoice]:
    fake = FakeVoice()
    app.dependency_overrides[get_voice] = lambda: fake
    yield fake
    del app.dependency_overrides[get_voice]


async def hear(client: AsyncClient, game: str, text: str = "32") -> Response:
    return await client.get(f"/api/voice/{game}", params={"text": text})


async def test_a_parent_hears_their_own_game(
    parent_client: AsyncClient, game: str, voice: FakeVoice
) -> None:
    reply = await hear(parent_client, game)
    assert reply.status_code == 200
    assert reply.headers["content-type"] == "audio/mpeg"
    assert reply.content == b"ID332"


@pytest.mark.parametrize(
    ("wanted", "part", "place"),
    [
        ("bytes=0-1", b"ID", "bytes 0-1/5"),
        ("bytes=0-", b"ID332", "bytes 0-4/5"),
        ("bytes=3-99", b"32", "bytes 3-4/5"),
    ],
)
async def test_an_iphone_asks_for_a_part_first(
    parent_client: AsyncClient, game: str, voice: FakeVoice, wanted: str, part: bytes, place: str
) -> None:
    """Without it, iPhones and iPads don't play a sound at all."""
    reply = await parent_client.get(
        f"/api/voice/{game}", params={"text": "32"}, headers={"Range": wanted}
    )
    assert (reply.status_code, reply.content) == (206, part)
    assert reply.headers["content-range"] == place
    assert reply.headers["accept-ranges"] == "bytes"


@pytest.mark.parametrize("wanted", ["bytes=9-", "bytes=3-1", "bytes=-2", "bytes=0-1,3-4", "eggs"])
async def test_a_part_we_do_not_understand_gets_the_whole(
    parent_client: AsyncClient, game: str, voice: FakeVoice, wanted: str
) -> None:
    reply = await parent_client.get(
        f"/api/voice/{game}", params={"text": "32"}, headers={"Range": wanted}
    )
    assert (reply.status_code, reply.content) == (200, b"ID332")


async def test_a_child_hears_a_game_only_while_they_may_play_it(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, game: str, voice: FakeVoice
) -> None:
    assert (await hear(kids_client, game)).status_code == 404
    await share(parent_client, game, kid)
    assert (await hear(kids_client, game)).status_code == 200
    await share(parent_client, game)
    assert (await hear(kids_client, game)).status_code == 404


async def test_another_family_hears_nothing(
    strangers_client: AsyncClient, shared_game: str, voice: FakeVoice
) -> None:
    assert (await hear(strangers_client, shared_game)).status_code == 404
    assert voice.said == []


@pytest.mark.parametrize("text", ["Say something rude", "g30", "sort", "32 ", "Rounding nests"])
async def test_only_words_from_the_game(
    parent_client: AsyncClient, game: str, voice: FakeVoice, text: str
) -> None:
    assert (await hear(parent_client, game, text)).status_code == 404
    assert voice.said == []


@pytest.mark.parametrize("text", ["", "a" * 161])
async def test_no_empty_or_endless_texts(
    parent_client: AsyncClient, game: str, voice: FakeVoice, text: str
) -> None:
    assert (await hear(parent_client, game, text)).status_code == 422


@pytest.fixture
async def stomps(tmp_path: Path, dinosaur_list: None) -> str:
    """A game in the bank, which nobody has taken"""
    await load_bank(tmp_path / "bank", {"stomps": quick("Stomps")})
    return await bank_id("stomps")


async def test_a_parent_hears_a_game_from_the_bank_before_taking_it(
    parent_client: AsyncClient, strangers_client: AsyncClient, stomps: str, voice: FakeVoice
) -> None:
    """It's there for every family (BANK-5)."""
    played = (await parent_client.get(f"/api/bank/{stomps}/round")).json()
    assert played["listen"] is True
    first = played["content"]["items"][0]
    for client in (parent_client, strangers_client):
        for words in (
            first["ask"],
            *first["choices"],
            first["why"],
            "Not quite. Have another look.",
        ):
            reply = await hear(client, played["id"], words)
            assert (reply.status_code, reply.content) == (200, b"ID3" + words.encode())


@pytest.mark.parametrize("text", ["Say something rude", "q1", "quick", "Stomps", "1Dd.01", "32"])
async def test_only_words_from_that_game_in_the_bank(
    parent_client: AsyncClient, game: str, stomps: str, voice: FakeVoice, text: str
) -> None:
    """32 is in a game of their own, and that doesn't help."""
    assert (await hear(parent_client, stomps, text)).status_code == 404
    assert voice.said == []


async def test_a_child_never_hears_the_bank(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, stomps: str, voice: FakeVoice
) -> None:
    """Also not when they have the family's copy: that has an ID of its own (BANK-8)."""
    copy = (await take(parent_client, stomps, kid.id)).json()["id"]
    reply = await hear(kids_client, stomps, "1 + 1")
    assert (reply.status_code, reply.json()) == (404, {"detail": "We can't find that game."})
    assert voice.said == []
    assert (await hear(kids_client, copy, "1 + 1")).status_code == 200


async def test_not_when_the_parents_area_is_locked(
    parent_client: AsyncClient, stomps: str, voice: FakeVoice
) -> None:
    await hand_over(parent_client)
    assert (await hear(parent_client, stomps, "1 + 1")).status_code == 403
    assert voice.said == []


async def test_a_game_that_left_the_bank_is_silent(
    parent_client: AsyncClient, stomps: str, tmp_path: Path, voice: FakeVoice
) -> None:
    await load_bank(tmp_path / "bank", {"stomps": quick("Stomps", retired=True)})
    assert (await hear(parent_client, stomps, "1 + 1")).status_code == 404
    assert voice.said == []


async def test_no_voice_just_now(parent_client: AsyncClient, game: str, voice: FakeVoice) -> None:
    voice.is_away = True
    reply = await hear(parent_client, game)
    assert reply.status_code == 503
    assert reply.json() == {"detail": "There's no voice just now."}
