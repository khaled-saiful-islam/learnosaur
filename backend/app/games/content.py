"""What's inside a game. It's data, never code: AI fills in these same shapes in Phase 4.

`frontend/src/features/games/content.ts` has the same shapes. Change both together.
"""

import re
import unicodedata
from collections.abc import Iterable, Iterator, Sequence
from typing import Annotated, Any, Literal, Protocol, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    TypeAdapter,
    model_validator,
)


def _one_spelling(text: str) -> str:
    """An é can be stored as one letter or as two. They look the same, so they must be the same."""
    return unicodedata.normalize("NFC", text)


Id = Annotated[str, Field(pattern=r"^[a-z0-9-]{1,20}$")]
Text = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=80),
    AfterValidator(_one_spelling),
]
Reason = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=160),
    AfterValidator(_one_spelling),
]
# Counted from 0. Strict, so that "1" or true is never taken for a position.
Position = Annotated[int, Field(strict=True, ge=0)]


class _Part(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class _Item(_Part):
    id: Id
    why: Reason
    """Shown after a wrong move: short, kind, and true."""
    say: Reason | None = None
    """Read aloud instead of the item's first text, when that doesn't read well."""


class Group(_Part):
    id: Id
    label: Text


class SortItem(_Item):
    text: Text
    group: Id


class Pair(_Item):
    left: Text
    right: Text


class OrderItem(_Item):
    ask: Text
    cards: tuple[Text, ...] = Field(min_length=3, max_length=5)
    """In the right order. The screen shuffles them."""


class SpotItem(_Item):
    ask: Text
    lines: tuple[Text, ...] = Field(min_length=2, max_length=4)
    wrong: Position
    fix: Text

    @model_validator(mode="after")
    def one_line_is_wrong(self) -> Self:
        _all_different("lines", self.lines)
        _is_one_of("wrong", self.wrong, self.lines)
        if self.fix in self.lines:
            raise ValueError("The fix is already one of the lines.")
        return self


class QuickItem(_Item):
    ask: Text
    choices: tuple[Text, ...] = Field(min_length=2, max_length=4)
    answer: Position

    @model_validator(mode="after")
    def one_choice_is_right(self) -> Self:
        _all_different("choices", self.choices)
        _is_one_of("answer", self.answer, self.choices)
        return self


class SortContent(_Part):
    type: Literal["sort"]
    groups: tuple[Group, ...] = Field(min_length=2, max_length=4)
    items: tuple[SortItem, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def everything_has_one_place(self) -> Self:
        _different_ids(self.groups)
        _different_ids(self.items)
        _all_different("groups", [group.label for group in self.groups])
        _all_different("items", [item.text for item in self.items])
        if {item.group for item in self.items} != {group.id for group in self.groups}:
            raise ValueError("Each item needs a group that exists, and each group an item.")
        return self


class MatchContent(_Part):
    type: Literal["match"]
    pairs: tuple[Pair, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def each_side_fits_one_other(self) -> Self:
        _different_ids(self.pairs)
        _all_different("left sides", [pair.left for pair in self.pairs])
        _all_different("right sides", [pair.right for pair in self.pairs])
        return self


class OrderContent(_Part):
    type: Literal["order"]
    items: tuple[OrderItem, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def there_is_one_order(self) -> Self:
        _different_ids(self.items)
        for item in self.items:
            _all_different("cards", item.cards)
        return self


class SpotContent(_Part):
    type: Literal["spot"]
    items: tuple[SpotItem, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def ids_are_different(self) -> Self:
        _different_ids(self.items)
        return self


class QuickContent(_Part):
    type: Literal["quick"]
    items: tuple[QuickItem, ...] = Field(min_length=1)

    @model_validator(mode="after")
    def ids_are_different(self) -> Self:
        _different_ids(self.items)
        return self


GameContent = Annotated[
    SortContent | MatchContent | OrderContent | SpotContent | QuickContent,
    Field(discriminator="type"),
]

# At a child's pace, a game takes 5 to 10 minutes (GAME-6). Some types take longer for each item, so
# they need fewer. How we worked it out is in `docs/plans/phase-2-play-and-share.md`.
_LEAST = {"sort": 14, "match": 16, "order": 10, "spot": 12, "quick": 20}
_MOST = 24


def _has_enough(content: GameContent) -> GameContent:
    items = content.pairs if isinstance(content, MatchContent) else content.items
    least = _LEAST[content.type]
    if not least <= len(items) <= _MOST:
        raise ValueError(f"It needs {least} to {_MOST} items, not {len(items)}.")
    return content


# Unicode calls these letters, marks or signs, but they show nothing.
_NOTHING_THERE = re.compile(
    "[\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u2800\u3164\ufe00-\ufe0d\uffa0\ufffc"
    "\U00013441\U00013442\U00016fe4\U0001d159\U000e0100-\U000e01ef]"
)
# These show nothing either, but pictures and some languages need them. A teacher is a woman, a
# joiner and a school. A red heart is a black one with a sign behind it. Hindi joins its letters.
_HELPERS = re.compile("[\u200c\u200d\ufe0e\ufe0f]")
# The flags of England, Scotland and Wales are a black flag with the country in invisible letters.
# Any other country there is drawn as a plain black flag.
_FLAG = re.compile(
    "\U0001f3f4\U000e0067\U000e0062"
    "(?:\U000e0065\U000e006e\U000e0067|\U000e0073\U000e0063\U000e0074|\U000e0077\U000e006c\U000e0073)\U000e007f"
)


def _can_be_seen(content: GameContent) -> GameContent:
    """Nothing invisible, and no two answers that only a computer can tell apart."""
    raw = content.model_dump()
    for text in _texts_in(raw):
        rest = _FLAG.sub("", _HELPERS.sub("", text))
        if _NOTHING_THERE.search(rest) or any(unicodedata.category(it)[0] == "C" for it in rest):
            raise ValueError(f"There's a character nobody can see in {text!r}.")
    _stored.validate_python(_as_seen(raw))
    return content


def _as_seen(part: object) -> object:
    """The same content with only what a child can see. Checked again, equal answers come out."""
    if isinstance(part, str):
        return " ".join(_HELPERS.sub("", part).split())
    if isinstance(part, dict):
        return {name: _as_seen(value) for name, value in part.items()}
    if isinstance(part, (list, tuple)):
        return tuple(_as_seen(value) for value in part)
    return part


def _texts_in(part: object) -> Iterator[str]:
    if isinstance(part, str):
        yield part
    elif isinstance(part, dict):
        for value in part.values():
            yield from _texts_in(value)
    elif isinstance(part, (list, tuple)):
        for value in part:
            yield from _texts_in(value)


_stored: TypeAdapter[GameContent] = TypeAdapter(GameContent)
_new: TypeAdapter[GameContent] = TypeAdapter(
    Annotated[GameContent, AfterValidator(_has_enough), AfterValidator(_can_be_seen)]
)


def check_content(raw: dict[str, Any]) -> GameContent:
    """Refuse a new game that doesn't fit, with a ValidationError. Nothing is guessed."""
    return _new.validate_python(raw)


def read_content(raw: dict[str, Any]) -> GameContent:
    """A game we stored. What we ask of a new one may have changed since, so that's not checked.

    The shapes themselves can't change so easily: a family's older games must still fit them.
    """
    return _stored.validate_python(raw)


class _HasId(Protocol):
    @property
    def id(self) -> str: ...


def _different_ids(parts: Iterable[_HasId]) -> None:
    _all_different("IDs", [part.id for part in parts])


def _all_different(what: str, texts: Sequence[str]) -> None:
    """Capital letters count: a game about them needs both "London" and "london"."""
    if len({" ".join(text.split()) for text in texts}) < len(texts):
        raise ValueError(f"Two {what} are the same.")


def _is_one_of(what: str, position: int, parts: Sequence[str]) -> None:
    if position >= len(parts):
        raise ValueError(f"'{what}' points at nothing.")
