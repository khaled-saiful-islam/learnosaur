"""The voice's address has the words of a game in it. They don't belong in our log (SAFE-3)."""

import asyncio
import logging
import socket
import sys
from uuid import uuid4

from httpx import AsyncClient, ConnectError

import app.main  # noqa: F401  It's what puts the rule on the log.


def free_port() -> int:
    with socket.socket() as it:
        it.bind(("127.0.0.1", 0))
        return int(it.getsockname()[1])


async def test_the_words_of_a_game_are_not_in_the_real_servers_log() -> None:
    """The web server itself writes this log, so it's started here as we always start it."""
    port, game = free_port(), uuid4()
    server = await asyncio.create_subprocess_exec(
        *(sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(port)),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        async with AsyncClient(base_url=f"http://127.0.0.1:{port}") as client:
            async with asyncio.timeout(20):
                while not await answers(client):  # noqa: ASYNC110
                    await asyncio.sleep(0.1)
            await client.get(f"/api/voice/{game}", params={"text": "Purple hats for Aina?"})
            await client.get(f"/api/purple?{game}=hats&text")
    finally:
        server.terminate()
        log = (await server.communicate())[0].decode()
    assert f'"GET /api/voice/{game} HTTP/1.1" 401' in log
    assert '"GET /api/purple HTTP/1.1" 404' in log
    assert not [word for word in ("text", "Purple", "hats", "Aina", "?") if word in log]


async def answers(client: AsyncClient) -> bool:
    try:
        return (await client.get("/api/health")).is_success
    except ConnectError:
        return False


def test_the_rest_of_the_line_stays() -> None:
    log = logging.getLogger("uvicorn.access")
    line = '%s - "%s %s HTTP/%s" %d'
    for address, kept in (("/api/games", "/api/games"), ("/a?b?c=d", "/a"), ("/?", "/")):
        about = ("1.2.3.4:5", "GET", address, "1.1", 200)
        record = log.makeRecord(log.name, logging.INFO, "", 0, line, about, None)
        seen = log.filter(record)
        assert isinstance(seen, logging.LogRecord)
        assert seen.getMessage() == f'1.2.3.4:5 - "GET {kept} HTTP/1.1" 200'
        # Whoever else has it, has it as it was.
        assert record.args == about
    other = log.makeRecord(log.name, logging.INFO, "", 0, "Is this all?", (), None)
    seen = log.filter(other)
    assert isinstance(seen, logging.LogRecord)
    assert seen.getMessage() == "Is this all?"
