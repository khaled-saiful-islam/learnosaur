"""The gate in front of every route. Later tasks rely on it without testing it again."""

from collections.abc import Callable
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.access.deps import require_child, require_device, require_parent
from app.access.service import Actor

Gate = Callable[[Actor | None], Actor]


@pytest.mark.parametrize(
    ("gate", "allowed"),
    [
        (require_device, {"device", "parent", "child"}),
        (require_parent, {"parent"}),
        (require_child, {"child"}),
    ],
)
def test_each_gate_lets_in_only_the_right_people(gate: Gate, allowed: set[str]) -> None:
    for role in ("device", "parent", "child"):
        actor = Actor(role=role, parent_id=uuid4(), device_id=uuid4())
        if role in allowed:
            assert gate(actor) is actor
        else:
            with pytest.raises(HTTPException) as refusal:
                gate(actor)
            assert refusal.value.status_code == 403


@pytest.mark.parametrize("gate", [require_device, require_parent, require_child])
def test_a_guest_must_sign_in_first(gate: Gate) -> None:
    with pytest.raises(HTTPException) as refusal:
        gate(None)
    assert refusal.value.status_code == 401
