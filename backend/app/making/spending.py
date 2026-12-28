"""What the AI uses while it works, so a build that breaks off can still say what it cost."""

from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar

from app.making.parts import Used

_bill: ContextVar[list[Used] | None] = ContextVar("_bill", default=None)


def spend(model: str, tokens: int) -> None:
    """Say so after every answer of a model, also when it's no use."""
    bill = _bill.get()
    if bill is not None:
        bill.append(Used(models=(model,), tokens=tokens))


@contextmanager
def paid_even_if_it_breaks(used: list[Used]) -> Iterator[None]:
    """A part says what it used when it's done. If it never gets there, take what it spent so far.

    The tasks it starts write on the same bill, and those of another build don't.
    """
    bill: list[Used] = []
    before = _bill.set(bill)
    try:
        yield
    except BaseException:  # Also when it's too late, or the server stops.
        used.extend(bill)
        raise
    finally:
        _bill.reset(before)
