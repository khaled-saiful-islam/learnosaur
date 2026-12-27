"""Every route, and what it answers to each kind of person.

A route that isn't in the table fails the last test, so nobody can add an unprotected one by
accident.
"""

from typing import Any

import pytest
from httpx import AsyncClient

from app.main import app
from tests.helpers import PASSWORD, Family, Kid, enter, hand_over, sign_in

PEOPLE = ("guest", "device", "child", "parent", "stranger")
NEW_CHILD = {"nickname": "Danish", "year": 5, "avatar": "rex", "pin": "5678"}
NEW_PARENT = {"email": "new@mail.com", "password": PASSWORD, "consent": True}
PARENT = {"email": "mum@mail.com", "password": PASSWORD}

# "Stranger" is the parent of another family. KID is a child of the first family.
KID = "{child_id}"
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
    ("GET", "/api/device/children", None, (401, 200, 200, 200, 200)),
    ("POST", "/api/child-session", {"child_id": KID, "pin": "1234"}, (401, 204, 204, 204, 404)),
    ("DELETE", "/api/child-session", None, (401, 204, 204, 204, 204)),
    ("POST", "/api/parent-session", {"password": PASSWORD}, (401, 200, 200, 200, 200)),
    ("POST", "/api/handover", None, (401, 204, 204, 204, 204)),
    ("GET", "/api/child/home", None, (401, 403, 200, 403, 403)),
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


@pytest.mark.parametrize(("method", "path", "body", "person", "answer"), CASES)
async def test_who_can_do_what(
    parent_client: AsyncClient,
    kid: Kid,
    other_parent: Family,
    method: str,
    path: str,
    body: Any,
    person: str,
    answer: int,
) -> None:
    await become(parent_client, person, kid, other_parent)
    if isinstance(body, dict):
        body = {name: kid.id if value == KID else value for name, value in body.items()}
    reply = await parent_client.request(method, path.replace(KID, kid.id), json=body)
    assert reply.status_code == answer
    if person in {"guest", "stranger"}:
        assert kid.nickname not in reply.text


def test_every_route_is_in_the_table() -> None:
    routes = {
        (method.upper(), path)
        for path, methods in app.openapi()["paths"].items()
        for method in methods
    }
    assert routes == {(method, path) for method, path, _, _ in TABLE}
