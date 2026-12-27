"""Makes the demo family: `make demo`. Any session can then test straight away.

Running it again puts the family back to how it started. Other families aren't touched.
"""

import asyncio

from sqlalchemy import delete

from app.access.models import SignInFailure
from app.accounts.models import Parent
from app.accounts.service import create_parent
from app.children.schemas import NewChild
from app.children.service import add_child
from app.config import settings
from app.db import SessionFactory, engine

EMAIL = "parent@demo.test"
PASSWORD = "demo1234"  # noqa: S105  (Not a secret: it's in the docs, for testing.)
CHILDREN = (
    NewChild(nickname="Aina", year=3, avatar="trike", pin="1234"),
    NewChild(nickname="Danish", year=5, avatar="rex", pin="5678"),
)


async def make_demo_family() -> None:
    if settings.environment == "production":
        raise SystemExit("The demo family has a public password, so it isn't made in production.")
    async with SessionFactory() as db:
        await db.execute(delete(Parent).where(Parent.email == EMAIL))
        await db.execute(delete(SignInFailure).where(SignInFailure.email == EMAIL))
        parent = await create_parent(db, EMAIL, PASSWORD)
        await db.commit()
        for child in CHILDREN:
            await add_child(db, parent.id, child)


async def main() -> None:
    await make_demo_family()
    await engine.dispose()
    pins = ", ".join(f"{child.nickname} (Year {child.year}) {child.pin}" for child in CHILDREN)
    print(f"Demo family ready.\n  Parent: {EMAIL}, password {PASSWORD}\n  PINs: {pins}")


if __name__ == "__main__":
    asyncio.run(main())
