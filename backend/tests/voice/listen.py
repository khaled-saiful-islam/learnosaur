"""Lets ILMU's speech-to-text write down what its voice says, and shows where the two differ.

Run it after a change to the rules, on a computer where `.env` has ILMU's key:

    docker compose run --rm api python -m tests.voice.listen

It never shows the key, and keeps no sounds.
"""

import asyncio
import re
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

from app.config import settings
from app.voice.ilmu import NoVoiceError, Voice
from app.voice.words import aloud
from tests.voice.hard_phrases import HARD

LISTENER = "ilmu-asr-v4.4"
AT_ONCE = 4


def plain(text: str) -> str:
    """Only the words, because speech-to-text writes "3/4" as well as "three quarters"."""
    return " ".join(re.findall(r"[a-z]+", aloud(text).lower().replace("'", "")))


async def hear(client: httpx.AsyncClient, voice: Voice, written: str) -> str:
    try:
        sound = await voice.read_aloud(written)
    except NoVoiceError:
        return "(no sound)"
    reply = await client.post(
        "audio/transcriptions",
        data={"model": LISTENER, "language": "en"},
        files={"file": ("phrase.mp3", sound, "audio/mpeg")},
    )
    return str(reply.json()["text"]) if reply.is_success else f"(status {reply.status_code})"


async def main() -> None:
    key = settings.ilmu_api_key.get_secret_value()
    if not key:
        print("There's no ILMU key in .env here, so nothing was asked.")
        return
    url = f"{settings.ilmu_url.rstrip('/')}/"
    gate = asyncio.Semaphore(AT_ONCE)
    with TemporaryDirectory() as folder:
        voice = Voice(url, key, Path(folder))
        headers = {"Authorization": f"Bearer {key}"}
        async with httpx.AsyncClient(base_url=url, headers=headers, timeout=60) as client:

            async def one(written: str) -> str:
                async with gate:
                    return await hear(client, voice, written)

            heard = await asyncio.gather(*map(one, HARD))
    wrong = [
        f"{written} | {said} | {text}"
        for (written, said), text in zip(HARD.items(), heard, strict=True)
        if plain(text) != plain(said)
    ]
    print(f"{len(HARD)} phrases, {len(wrong)} heard differently. On the screen | said | heard")
    print("\n".join(wrong))


if __name__ == "__main__":
    asyncio.run(main())
