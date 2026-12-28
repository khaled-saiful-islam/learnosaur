"""Reads short texts aloud with ILMU (D-23). Each sound is made once, then kept in a file."""

import asyncio
import logging
from datetime import datetime, timedelta
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile

import httpx

from app import clock
from app.voice.words import sentence

logger = logging.getLogger(__name__)

MODEL = "ilmu-tts-v2.1"
VOICE = "voice_1"
# The calmest pace ILMU allows. It's for children who are learning to read.
SPEED = 0.8

# A child is waiting. ILMU usually needs about half a second.
PATIENCE_SECONDS = 6.0
# After a problem, answer straight away for a while, so the screen can use the device's own voice.
REST = timedelta(seconds=30)
# ILMU works, but it doesn't want these words.
REFUSED = (400, 422)
AT_ONCE = 4
MAX_SOUND_BYTES = 2_000_000


class NoVoiceError(Exception):
    """There's no voice just now. Never say why to the person: it's not their problem."""


class UnusableSoundError(NoVoiceError):
    """ILMU works, but it can't say these words. It may well say the next ones."""


class Voice:
    def __init__(
        self, url: str, key: str, folder: Path, transport: httpx.AsyncBaseTransport | None = None
    ) -> None:
        self._url = f"{url.rstrip('/')}/audio/speech"
        self._key = key
        self._folder = folder
        self._transport = transport
        self._gate = asyncio.Semaphore(AT_ONCE)
        self._being_made: dict[str, asyncio.Task[bytes]] = {}
        self._resting_until: datetime | None = None

    async def read_aloud(self, text: str) -> bytes:
        """An MP3 of the text."""
        words = sentence(text)
        name = sha256(f"{MODEL}\n{VOICE}\n{SPEED}\n{words}".encode()).hexdigest()
        file = self._folder / f"{name}.mp3"
        if kept := await asyncio.to_thread(_read, file):
            return kept
        task = self._being_made.get(name)
        if task is None:
            task = asyncio.create_task(self._make(words, file))
            self._being_made[name] = task
            task.add_done_callback(lambda _: self._being_made.pop(name, None))
        # Someone who leaves doesn't stop it for others who want the same words.
        return await asyncio.shield(task)

    async def _make(self, words: str, file: Path) -> bytes:
        async with self._gate:
            if not self._key or (self._resting_until and clock.now() < self._resting_until):
                raise NoVoiceError
            try:
                async with asyncio.timeout(PATIENCE_SECONDS):
                    sound = await self._ask(words)
            except (httpx.HTTPError, TimeoutError, UnusableSoundError) as error:
                if not isinstance(error, UnusableSoundError):
                    self._resting_until = clock.now() + REST
                # Only the kind of problem: the reply itself could repeat our key.
                logger.warning("ILMU's voice didn't answer well: %s", _reason(error))
                raise NoVoiceError from None
        try:
            await asyncio.to_thread(_keep, file, sound)
        except OSError:
            logger.exception("A sound can't be kept, so it will be made again next time")
        return sound

    async def _ask(self, words: str) -> bytes:
        async with httpx.AsyncClient(transport=self._transport, timeout=PATIENCE_SECONDS) as client:
            reply = await client.post(
                self._url,
                headers={"Authorization": f"Bearer {self._key}"},
                json={"model": MODEL, "voice": VOICE, "speed": SPEED, "input": words},
            )
        if reply.status_code in REFUSED:
            raise UnusableSoundError
        reply.raise_for_status()
        is_sound = reply.headers.get("content-type", "").startswith("audio/")
        if not is_sound or not 0 < len(reply.content) <= MAX_SOUND_BYTES:
            raise UnusableSoundError
        return reply.content


def _reason(error: Exception) -> str:
    if isinstance(error, httpx.HTTPStatusError):
        return f"status {error.response.status_code}"
    return type(error).__name__


def _read(file: Path) -> bytes | None:
    try:
        return file.read_bytes()
    except OSError:
        return None


def _keep(file: Path, sound: bytes) -> None:
    """Under another name first, so nobody ever hears half a sound."""
    file.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=file.parent, delete=False) as unfinished:
        unfinished.write(sound)
    Path(unfinished.name).replace(file)
