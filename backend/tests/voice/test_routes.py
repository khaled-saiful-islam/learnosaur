"""The voice reads a game to whoever may play it, and nothing else to anyone."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from httpx import AsyncClient, Response

from app.main import app
from app.voice.ilmu import NoVoiceError, Voice
from app.voice.sounds import get_voice
from tests.helpers import Kid, share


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


async def test_no_voice_just_now(parent_client: AsyncClient, game: str, voice: FakeVoice) -> None:
    voice.is_away = True
    reply = await hear(parent_client, game)
    assert reply.status_code == 503
    assert reply.json() == {"detail": "There's no voice just now."}
