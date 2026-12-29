"""Makes the demo family: `make demo`. Any session can then test straight away.

Running it again puts the family back to how it started. Other families aren't touched.
"""

import asyncio
from collections.abc import Mapping
from uuid import UUID

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

import app.models  # noqa: F401  (Tables link to each other, also to those not used here.)
from app.access.models import SignInFailure
from app.accounts.models import Parent
from app.accounts.service import create_parent
from app.children.schemas import NewChild
from app.children.service import add_child
from app.config import settings
from app.db import SessionFactory, engine
from app.games.samples import SAMPLES
from app.games.service import add_sample, share_game
from app.tools.demo_progress import add_progress

EMAIL = "parent@demo.test"
PASSWORD = "demo1234"  # noqa: S105  (Not a secret: it's in the docs, for testing.)
CHILDREN = (
    NewChild(nickname="Aina", year=3, avatar="trike", pin="1234"),
    NewChild(nickname="Danish", year=5, avatar="rex", pin="5678"),
)
SHARED = {"Rounding nests": ("Aina",), "Times table twins": ("Aina", "Danish")}


async def make_demo_family() -> None:
    if settings.environment == "production":
        raise SystemExit("The demo family has a public password, so it isn't made in production.")
    async with SessionFactory() as db:
        await db.execute(delete(Parent).where(Parent.email == EMAIL))
        await db.execute(delete(SignInFailure).where(SignInFailure.email == EMAIL))
        parent = await create_parent(db, EMAIL, PASSWORD)
        await db.commit()
        children = {it.nickname: (await add_child(db, parent.id, it)).id for it in CHILDREN}
        games = {it.title: (await add_sample(db, parent.id, it)).id for it in SAMPLES}
        await db.commit()
        await add_progress(db, parent.id, games, children)
        await share_some(db, parent.id, games, children)


async def share_some(
    db: AsyncSession, parent_id: UUID, games: Mapping[str, UUID], children: Mapping[str, UUID]
) -> None:
    """They're new for the children. The other games wait for someone to try sharing."""
    for title, names in SHARED.items():
        await share_game(
            db, parent_id, games[title], {children[name] for name in names}, instead_of=set()
        )


async def main() -> None:
    await make_demo_family()
    await engine.dispose()
    pins = ", ".join(f"{child.nickname} (Year {child.year}) {child.pin}" for child in CHILDREN)
    shared = ", ".join(f"{title} ({' and '.join(names)})" for title, names in SHARED.items())
    print(f"Demo family ready.\n  Parent: {EMAIL}, password {PASSWORD}\n  PINs: {pins}")
    print(f"  Games: {len(SAMPLES)}. Shared: {shared}")


if __name__ == "__main__":
    asyncio.run(main())
