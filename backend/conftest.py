"""Tests can run side by side (`pytest -n 6`). Each worker then has a new database of its own.

It happens here, because the app reads its settings as soon as `tests/conftest.py` imports it.
"""

import asyncio
import os

from sqlalchemy import URL, make_url, text
from sqlalchemy.ext.asyncio import create_async_engine


async def _new_database(beside: URL, name: str) -> None:
    engine = create_async_engine(beside, isolation_level="AUTOCOMMIT")
    async with engine.connect() as connection:
        # What an earlier run left may have tables that today's migrations don't know.
        await connection.execute(text(f'drop database if exists "{name}" with (force)'))
        await connection.execute(text(f'create database "{name}"'))
    await engine.dispose()


def _use_a_database_of_our_own(worker: str) -> None:
    url = make_url(os.environ["DATABASE_URL"])
    if url.database != "learnosaur_test":
        return  # `tests/conftest.py` stops the run.
    name = f"{url.database}_{worker}"
    asyncio.run(_new_database(url, name))
    os.environ["DATABASE_URL"] = url.set(database=name).render_as_string(hide_password=False)


if worker := os.environ.get("PYTEST_XDIST_WORKER"):
    _use_a_database_of_our_own(worker)
