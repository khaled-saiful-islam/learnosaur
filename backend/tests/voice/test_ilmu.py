"""Each sound is made once and kept. When ILMU can't help, we say so quickly."""

import asyncio
import json
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest

from app.voice.ilmu import NoVoiceError, Voice
from tests.conftest import Clock

KEY = "a-very-secret-key"
SOUND = b"ID3-some-sound"
Answer = Callable[[httpx.Request], httpx.Response]


def audio(content: bytes = SOUND) -> httpx.Response:
    return httpx.Response(200, content=content, headers={"content-type": "audio/mpeg"})


class Ilmu:
    """A pretend ILMU that remembers what it was asked."""

    def __init__(self, folder: Path) -> None:
        self.folder = folder
        self.asked: list[httpx.Request] = []
        self.answer: Answer = lambda _: audio()
        self.wait = asyncio.Event()
        self.wait.set()

    async def _reply(self, request: httpx.Request) -> httpx.Response:
        self.asked.append(request)
        await self.wait.wait()
        return self.answer(request)

    def voice(self, key: str = KEY) -> Voice:
        return Voice("https://ilmu.test/v1/", key, self.folder, httpx.MockTransport(self._reply))

    @property
    def files(self) -> list[Path]:
        return list(self.folder.iterdir()) if self.folder.exists() else []


@pytest.fixture
def ilmu(tmp_path: Path) -> Ilmu:
    return Ilmu(tmp_path / "sounds")


async def test_what_we_ask_for(ilmu: Ilmu) -> None:
    assert await ilmu.voice().read_aloud("3 × 4") == SOUND
    [request] = ilmu.asked
    assert str(request.url) == "https://ilmu.test/v1/audio/speech"
    assert request.headers["authorization"] == f"Bearer {KEY}"
    assert json.loads(request.content) == {
        "model": "ilmu-tts-v2.1",
        "voice": "voice_1",
        "speed": 0.8,
        "input": "Three times four.",
    }


async def test_the_same_words_are_asked_for_once(ilmu: Ilmu) -> None:
    await ilmu.voice().read_aloud("14")
    # Also after the server has started again, and however the words are written.
    assert await ilmu.voice().read_aloud("fourteen") == SOUND
    assert len(ilmu.asked) == 1
    await ilmu.voice().read_aloud("15")
    assert len(ilmu.asked) == 2


async def test_two_devices_at_the_same_moment_ask_once(ilmu: Ilmu) -> None:
    voice = ilmu.voice()
    ilmu.wait.clear()
    both = asyncio.gather(voice.read_aloud("14"), voice.read_aloud("14"))
    await asyncio.sleep(0.05)
    ilmu.wait.set()
    assert set(await both) == {SOUND}
    assert len(ilmu.asked) == 1


async def test_one_device_leaves_while_the_other_waits(ilmu: Ilmu) -> None:
    voice = ilmu.voice()
    ilmu.wait.clear()
    leaves = asyncio.create_task(voice.read_aloud("14"))
    stays = asyncio.create_task(voice.read_aloud("14"))
    await asyncio.sleep(0.05)
    leaves.cancel()
    ilmu.wait.set()
    assert await stays == SOUND


def broken(_: httpx.Request) -> httpx.Response:
    raise httpx.ConnectError("no way there")


@pytest.mark.parametrize(
    "answer",
    [
        pytest.param(broken, id="it can't be reached"),
        pytest.param(lambda _: httpx.Response(500, text="oops"), id="it fails"),
        pytest.param(lambda _: httpx.Response(401, json={"error": KEY}), id="a wrong key"),
        pytest.param(lambda _: httpx.Response(429), id="too many requests"),
    ],
)
async def test_no_voice_just_now(
    ilmu: Ilmu, clock: Clock, answer: Answer, server_log: Callable[[], str]
) -> None:
    voice = ilmu.voice()
    ilmu.answer = answer
    with pytest.raises(NoVoiceError):
        await voice.read_aloud("14")
    assert ilmu.files == []
    assert KEY not in server_log()

    # A child waits at every tap, so for a while we don't even try.
    ilmu.answer = lambda _: audio()
    with pytest.raises(NoVoiceError):
        await voice.read_aloud("15")
    assert len(ilmu.asked) == 1
    clock.move(seconds=31)
    assert await voice.read_aloud("14") == SOUND


@pytest.mark.parametrize(
    "answer",
    [
        pytest.param(lambda _: httpx.Response(400), id="refused"),
        pytest.param(lambda _: httpx.Response(422), id="not understood"),
        pytest.param(lambda _: audio(b""), id="an empty sound"),
        pytest.param(lambda _: httpx.Response(200, json={"error": "no"}), id="not a sound"),
        pytest.param(lambda _: audio(b"x" * 2_000_001), id="a huge reply"),
    ],
)
async def test_words_ilmu_cannot_say_do_not_silence_the_rest(ilmu: Ilmu, answer: Answer) -> None:
    """Only these words are the problem, and every family shares this voice."""
    voice = ilmu.voice()
    ilmu.answer = answer
    with pytest.raises(NoVoiceError):
        await voice.read_aloud("14")
    assert ilmu.files == []
    ilmu.answer = lambda _: audio()
    assert await voice.read_aloud("15") == SOUND


async def test_a_slow_ilmu_is_not_waited_for(ilmu: Ilmu, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.voice.ilmu.PATIENCE_SECONDS", 0.05)
    ilmu.wait.clear()
    async with asyncio.timeout(2):
        with pytest.raises(NoVoiceError):
            await ilmu.voice().read_aloud("14")
    assert ilmu.files == []


async def test_kept_sounds_work_while_ilmu_is_away(ilmu: Ilmu) -> None:
    voice = ilmu.voice()
    await voice.read_aloud("14")
    ilmu.answer = broken
    with pytest.raises(NoVoiceError):
        await voice.read_aloud("15")
    assert await voice.read_aloud("14") == SOUND


async def test_without_a_key_nothing_is_asked(ilmu: Ilmu) -> None:
    with pytest.raises(NoVoiceError):
        await ilmu.voice(key="").read_aloud("14")
    assert ilmu.asked == []


async def test_a_sound_that_cannot_be_kept_is_still_heard(ilmu: Ilmu) -> None:
    ilmu.folder.write_text("a file where the folder should be")
    assert await ilmu.voice().read_aloud("14") == SOUND


async def test_only_a_few_sounds_are_made_at_once(ilmu: Ilmu) -> None:
    voice = ilmu.voice()
    ilmu.wait.clear()
    many = asyncio.gather(*(voice.read_aloud(str(n)) for n in range(12)))
    await asyncio.sleep(0.1)
    assert len(ilmu.asked) == 4
    ilmu.wait.set()
    assert await many == [SOUND] * 12
