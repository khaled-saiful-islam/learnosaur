"""Every route, and what it answers to each kind of person.

A route that isn't in the table fails the last test, so nobody can add an unprotected one by
accident.
"""

from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.content import questions
from app.main import app
from app.making.models import Build
from tests.bank.games import bank_id, load_bank, quick
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    enter,
    hand_over,
    sample,
    sign_in,
    start,
    tries_for,
)

PEOPLE = ("guest", "device", "child", "parent", "stranger")
NEW_CHILD = {"nickname": "Danish", "year": 5, "avatar": "rex", "pin": "5678"}
NEW_PARENT = {"email": "new@mail.com", "password": PASSWORD, "consent": True}
PARENT = {"email": "mum@mail.com", "password": PASSWORD}

TRIES = tries_for("Rounding nests")
FIRST_QUESTION = questions(sample("Rounding nests").content)[0].model_dump(mode="json")
SAME_QUESTION = {**FIRST_QUESTION, "instead_of": FIRST_QUESTION}
FOR_WHAT = {"year": 1, "subject": "maths", "level": "easy", "goals": ["1Dd.01"]}
NEW_BUILD = {**FOR_WHAT, "id": "0b3a8c52-6a8e-4a53-8a0c-3f1f6e2f9d10", "type": None, "prompt": ""}

# "Stranger" is the parent of another family. KID is a child of the first family. GAME is shared
# with that child, who has started ROUND. The first family has asked for BUILD. BANK is a ready-made
# game, for every family.
KID = "{child_id}"
GAME = "{game_id}"
ROUND = "{round_id}"
BUILD = "{build_id}"
BANK = "{bank_id}"
ITEM = "{item_id}"
SUBJECT = "{subject}"
ROUND_ID = "6f1d0c0e-3b0a-4c39-9d55-0d1f6d3c8a11"
TABLE: list[tuple[str, str, Any, tuple[int, int, int, int, int]]] = [
    # method, path, body                                     guest device child parent stranger
    ("GET", "/api/health", None, (200, 200, 200, 200, 200)),
    ("GET", "/api/me", None, (200, 200, 200, 200, 200)),
    ("POST", "/api/auth/sign-up", NEW_PARENT, (201, 201, 201, 201, 201)),
    ("POST", "/api/auth/sign-in", PARENT, (200, 200, 200, 200, 200)),
    ("POST", "/api/auth/sign-out", None, (204, 204, 204, 204, 204)),
    ("DELETE", "/api/account", {"password": PASSWORD}, (401, 403, 403, 204, 204)),
    ("GET", "/api/children", None, (401, 403, 403, 200, 200)),
    ("POST", "/api/children", NEW_CHILD, (401, 403, 403, 201, 201)),
    ("PATCH", f"/api/children/{KID}", {"year": 4}, (401, 403, 403, 200, 404)),
    ("DELETE", f"/api/children/{KID}", None, (401, 403, 403, 204, 404)),
    ("PUT", f"/api/children/{KID}/pin", {"pin": "0000"}, (401, 403, 403, 204, 404)),
    ("GET", f"/api/children/{KID}/progress?subject=maths", None, (401, 403, 403, 200, 404)),
    ("DELETE", "/api/device", None, (401, 403, 403, 204, 204)),
    ("POST", "/api/child-session", {"pin": "1234"}, (401, 200, 200, 200, 404)),
    ("DELETE", "/api/child-session", None, (401, 204, 204, 204, 204)),
    ("POST", "/api/parent-session", {"password": PASSWORD}, (401, 200, 200, 200, 200)),
    ("GET", "/api/child/home", None, (401, 403, 200, 403, 403)),
    ("GET", "/api/games", None, (401, 403, 403, 200, 200)),
    ("GET", f"/api/games/{GAME}", None, (401, 403, 403, 200, 404)),
    (
        "PUT",
        f"/api/games/{GAME}/shares",
        {"child_ids": [KID], "instead_of": [KID]},
        (401, 403, 403, 200, 404),
    ),
    ("PUT", f"/api/games/{GAME}/items/{ITEM}", SAME_QUESTION, (401, 403, 403, 200, 404)),
    ("DELETE", f"/api/games/{GAME}/items/{ITEM}", None, (401, 403, 403, 200, 404)),
    ("GET", f"/api/games/{GAME}/round", None, (401, 403, 403, 200, 404)),
    ("DELETE", f"/api/games/{GAME}", None, (401, 403, 403, 204, 404)),
    ("GET", "/api/bank", None, (401, 403, 403, 200, 200)),
    ("GET", f"/api/bank?child_id={KID}", None, (401, 403, 403, 200, 404)),
    ("GET", f"/api/bank/{BANK}", None, (401, 403, 403, 200, 200)),
    ("GET", f"/api/bank/{BANK}?child_id={KID}", None, (401, 403, 403, 200, 404)),
    ("GET", f"/api/bank/{BANK}/round", None, (401, 403, 403, 200, 200)),
    ("POST", f"/api/bank/{BANK}/copy", {"child_ids": []}, (401, 403, 403, 201, 201)),
    ("POST", f"/api/bank/{BANK}/copy", {"child_ids": [KID]}, (401, 403, 403, 201, 404)),
    ("POST", "/api/builds", NEW_BUILD, (401, 403, 403, 201, 201)),
    ("GET", "/api/builds/left", None, (401, 403, 403, 200, 200)),
    ("GET", f"/api/builds/{BUILD}", None, (401, 403, 403, 200, 404)),
    ("POST", "/api/prompts", FOR_WHAT, (401, 403, 403, 200, 200)),
    ("POST", f"/api/child/games/{GAME}/rounds", {"id": ROUND}, (401, 403, 201, 403, 403)),
    ("PUT", f"/api/child/rounds/{ROUND}", {"tries": TRIES}, (401, 403, 200, 403, 403)),
    # No voice here: 503 means they may hear it.
    ("GET", f"/api/voice/{GAME}?text=32", None, (401, 403, 503, 503, 404)),
    ("GET", "/api/syllabus", None, (401, 403, 403, 200, 200)),
    ("GET", f"/api/syllabus/{SUBJECT}?year=3", None, (401, 403, 403, 200, 200)),
]
CASES = [
    pytest.param(method, path, body, person, answers[i], id=f"{method} {path} as {person}")
    for method, path, body, answers in TABLE
    for i, person in enumerate(PEOPLE)
]


async def become(client: AsyncClient, person: str, kid: Kid, stranger: Family) -> None:
    """`client` starts out as the parent of the first family."""
    if person == "guest":
        client.cookies.clear()
    elif person == "stranger":
        await sign_in(client, stranger)
    elif person in {"device", "child"}:
        await hand_over(client)
        if person == "child":
            await enter(client, kid)


def fill_in(what: Any, ids: dict[str, str]) -> Any:
    """Put the real IDs in a path or a body."""
    if isinstance(what, dict):
        return {name: fill_in(value, ids) for name, value in what.items()}
    if isinstance(what, list):
        return [fill_in(value, ids) for value in what]
    if isinstance(what, str):
        for name, real in ids.items():
            what = what.replace(name, real)
    return what


@pytest.mark.parametrize(("method", "path", "body", "person", "answer"), CASES)
async def test_who_can_do_what(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    shared_game: str,
    parent: Family,
    other_parent: Family,
    dinosaur_list: None,
    tmp_path: Path,
    db: AsyncSession,
    method: str,
    path: str,
    body: Any,
    person: str,
    answer: int,
) -> None:
    build_id = uuid4()
    db.add(Build(**{**NEW_BUILD, "id": build_id}, parent_id=parent.id, step="failed"))
    await db.commit()
    await load_bank(tmp_path / "bank", {"stomps": quick("Stomps")})
    ids = {
        BANK: await bank_id("stomps"),
        KID: kid.id,
        GAME: shared_game,
        ROUND: ROUND_ID,
        SUBJECT: "maths",
        BUILD: str(build_id),
        ITEM: "i1",
    }
    await start(kids_client, shared_game, ROUND_ID)
    await become(parent_client, person, kid, other_parent)
    reply = await parent_client.request(method, fill_in(path, ids), json=fill_in(body, ids))
    assert reply.status_code == answer
    if person in {"guest", "stranger"}:
        assert kid.nickname not in reply.text
        assert "Rounding nests" not in reply.text


def test_every_route_is_in_the_table() -> None:
    routes = {
        (method.upper(), path)
        for path, methods in app.openapi()["paths"].items()
        for method in methods
    }
    assert routes == {(method, path.partition("?")[0]) for method, path, _, _ in TABLE}
