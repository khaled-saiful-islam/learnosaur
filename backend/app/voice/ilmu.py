"""Reads short texts aloud with ILMU (D-23). Each sound is made once, then kept in a file."""

import asyncio
import logging
from collections.abc import Iterable
from datetime import datetime, timedelta
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile

import httpx

from app import clock
from app.errors import log_where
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

    async def kept(self, text: str) -> bytes | None:
        """The sound, if it has been made before."""
        return await asyncio.to_thread(_read, self._file(sentence(text)))

    async def read_aloud(self, text: str) -> bytes:
        """An MP3 of the text."""
        if kept := await self.kept(text):
            return kept
        words = sentence(text)
        file = self._file(words)
        task = self._being_made.get(file.name)
        if task is None:
            task = asyncio.create_task(self._make(words, file))
            self._being_made[file.name] = task
            task.add_done_callback(lambda _: self._being_made.pop(file.name, None))
        # Someone who leaves doesn't stop it for others who want the same words.
        return await asyncio.shield(task)

    async def forget(self, texts: Iterable[str], still_said: Iterable[str]) -> None:
        """Delete these sounds. "14" and "fourteen" sound the same, so they share one."""
        # In a thread, because a family that leaves can have thousands of texts.
        await asyncio.to_thread(self._forget, frozenset(texts), frozenset(still_said))

    async def forget_later(self, texts: Iterable[str]) -> None:
        """Write down which of these have a sound. It's kept if the server starts again.

        The note lies beside the sound, says the same words, and goes at the same time.
        """
        await asyncio.to_thread(self._write_down, frozenset(texts))

    async def to_forget(self) -> frozenset[str]:
        """What `forget_later` wrote down."""
        return await asyncio.to_thread(self._written_down)

    def _forget(self, texts: frozenset[str], still_said: frozenset[str]) -> None:
        files = {it: self._file(sentence(it)) for it in texts | still_said}
        stay = {files[it] for it in still_said}
        for it, file in files.items():
            # A sound that couldn't be deleted keeps its note, so it's tried again.
            if file in stay or _delete(file):
                _delete(self._note(it))

    def _write_down(self, texts: frozenset[str]) -> None:
        for it in texts:
            if self._file(sentence(it)).exists():
                _keep(self._note(it), it.encode())

    def _written_down(self) -> frozenset[str]:
        return frozenset(it.read_text("utf-8") for it in self._notes.glob("*.txt"))

    @property
    def _notes(self) -> Path:
        return self._folder / "later"

    def _note(self, text: str) -> Path:
        return self._notes / f"{sha256(text.encode()).hexdigest()}.txt"

    def _file(self, words: str) -> Path:
        name = sha256(f"{MODEL}\n{VOICE}\n{SPEED}\n{words}".encode()).hexdigest()
        return self._folder / f"{name}.mp3"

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


def _delete(file: Path) -> bool:
    """Is it gone now?"""
    try:
        file.unlink(missing_ok=True)
    except OSError as error:
        log_where("Deleting a sound", error)
        return False
    return True


def _keep(file: Path, sound: bytes) -> None:
    """Under another name first, so nobody ever hears half a sound."""
    file.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=file.parent, delete=False) as unfinished:
        unfinished.write(sound)
    Path(unfinished.name).replace(file)
