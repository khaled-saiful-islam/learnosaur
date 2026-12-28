"""The app as the browser tests run it, with one more door. The real app doesn't have it.

Parents can't make games before Phase 4, and a browser can't reach into the database. So a test asks
here for the sample games.
"""

from fastapi import status

from app.access.deps import SignedInParent
from app.db import Database
from app.games.samples import SAMPLES
from app.games.service import add_game
from app.main import app

__all__ = ["app"]


@app.post("/api/test/samples", status_code=status.HTTP_204_NO_CONTENT, include_in_schema=False)
async def give_samples(parent: SignedInParent, db: Database) -> None:
    for sample in SAMPLES:
        await add_game(db, parent.parent_id, sample)
    await db.commit()
