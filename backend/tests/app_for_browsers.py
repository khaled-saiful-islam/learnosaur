"""The app as the browser tests run it. Two things are different from the real one:

- A test can ask for our sample games, because a browser can't reach into the database.
- A stand-in makes the games instead of AI. What a prompt can make it do is in `making/stand_in.py`.
"""

from fastapi import status

from app.access.deps import SignedInParent
from app.db import Database
from app.games.samples import SAMPLES
from app.games.service import add_sample
from app.main import app
from app.making.wiring import get_parts
from tests.making.stand_in import STAND_IN

__all__ = ["app"]

app.dependency_overrides[get_parts] = lambda: STAND_IN


@app.post("/api/test/samples", status_code=status.HTTP_204_NO_CONTENT, include_in_schema=False)
async def give_samples(parent: SignedInParent, db: Database) -> None:
    for sample in SAMPLES:
        await add_sample(db, parent.parent_id, sample)
    await db.commit()
