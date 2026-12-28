"""Turns the writer's answer into questions of our own shapes. What doesn't fit is left out."""

import re
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, replace
from random import Random
from typing import Annotated, Any, get_args

from pydantic import AfterValidator, TypeAdapter, ValidationError

from app.games.content import (
    Group,
    OrderItem,
    Pair,
    Question,
    QuickItem,
    SortItem,
    SpotItem,
    nothing_hidden,
)
from app.making.parts import GameType
from app.values import Text
from app.voice.spaced import with_commas

_MOST_IN_TITLE = 40
_TITLE = TypeAdapter[str](Annotated[Text, AfterValidator(nothing_hidden)])
_SIGNS = (
    # "An £80 bike". Not "a £10 toy" or "a 1,800 m walk".
    (re.compile(r"\b([Aa]) (?=£?(?:8\d*|1[18])(?:,\d{3})*(?![\d,]*\d))"), r"\1n "),
    (re.compile(r"(?<=[\d)])\s*[x*]\s*(?=[\d(])"), " × "),
    # "20-6" would be read aloud as "twenty-six".
    (re.compile(r"(?<=[\d)])\s*[-\u2013−]\s*(?=[\d(])"), " − "),
    (re.compile(r"(?<![\w)])-(?=\d)"), "−"),
    # "30 - b" and "3a - 2", where a letter stands for a number. Not "Plan b - a trip".
    (re.compile(r"(?<=\d) [-\u2013] (?=[a-z]\b)"), " − "),
    (re.compile(r"\b(\d*[a-z]) [-\u2013] (?=\d)"), r"\1 − "),
    (re.compile(r" \* "), " × "),
    (re.compile(r"(?<=[\d)]) / (?=[\d(])"), " ÷ "),
    (re.compile(r"(?<=[\d)])\s*([+=÷×])\s*(?=[\d(−])"), r" \1 "),
)


@dataclass(frozen=True)
class Draft:
    type: GameType
    title: str
    groups: tuple[Group, ...] = ()
    """Only for sorting"""
    questions: tuple[Question, ...] = ()

    def only(self, questions: Iterable[Question]) -> "Draft":
        return replace(self, questions=tuple(questions))

    def with_title(self, title: str) -> "Draft":
        return replace(self, title=title)


def signs(text: str) -> str:
    """The signs we show and read aloud: "20-6" becomes "20 − 6"."""
    text = with_commas(text)
    for pattern, sign in _SIGNS:
        text = pattern.sub(sign, text)
    return text


def read_draft(
    said: dict[str, Any], wanted: GameType | None, goals: Sequence[str], rng: Random
) -> Draft | None:
    """None if there's nothing in it that we can use."""
    type_ = next((it for it in get_args(GameType) if it == said.get("type")), None)
    title, asked = said.get("title"), said.get("questions")
    if type_ is None or (wanted and type_ != wanted) or not isinstance(asked, list):
        return None
    groups = _groups(said.get("groups")) if type_ == "sort" else ()
    if groups is None:
        return None
    draft = Draft(type_, _title(title), groups)
    found = [_question(it, draft, goals, rng) for it in asked]
    return draft.only(it for it in found if it)


def _title(said: Any) -> str:
    """Empty if we can't use it. Then the game gets one of ours."""
    try:
        title = _TITLE.validate_python(_cleaned(said))
    except ValidationError:
        return ""
    return title if len(title) <= _MOST_IN_TITLE else ""


def _groups(labels: Any) -> tuple[Group, ...] | None:
    try:
        found = tuple(Group(id=f"g{n}", label=it) for n, it in enumerate(_cleaned(labels), 1))
    except (ValidationError, TypeError):
        return None
    return found if 2 <= len({_same(it.label) for it in found}) == len(found) <= 4 else None


def _question(raw: Any, draft: Draft, goals: Sequence[str], rng: Random) -> Question | None:
    if not isinstance(raw, dict):
        return None
    goal = goals[0] if len(goals) == 1 else raw.get("goal")
    if goal not in goals:
        return None
    clean = {name: _cleaned(it) for name, it in raw.items()}
    try:
        return _SHAPES[draft.type](
            {"id": "new", "why": clean["why"], "goal": goal}, clean, draft, rng
        )
    except (ValidationError, LookupError, TypeError, AttributeError, StopIteration):
        return None


def _cleaned(part: Any) -> Any:
    if isinstance(part, str):
        return signs(" ".join(part.split()))
    if isinstance(part, int | float):  # It left the quotes out.
        return str(part)
    return [_cleaned(it) for it in part] if isinstance(part, list) else part


type _Shape = Callable[[dict[str, Any], dict[str, Any], Draft, Random], Question]


def _sort(base: dict[str, Any], raw: dict[str, Any], draft: Draft, _: Random) -> Question:
    group = next(it.id for it in draft.groups if _same(it.label) == _same(raw["group"]))
    return SortItem.model_validate(base | {"text": raw["text"], "group": group})


def _match(base: dict[str, Any], raw: dict[str, Any], _: Draft, __: Random) -> Question:
    return Pair.model_validate(base | {"left": raw["left"], "right": raw["right"]})


def _order(base: dict[str, Any], raw: dict[str, Any], _: Draft, __: Random) -> Question:
    return OrderItem.model_validate(base | {"ask": raw["ask"], "cards": raw["cards"]})


def _spot(base: dict[str, Any], raw: dict[str, Any], _: Draft, rng: Random) -> Question:
    # Models often count positions wrongly. So they never have to: we put the slip somewhere.
    lines, place = _put_in(raw["slip"], raw["true"], rng)
    asked = {"ask": raw["ask"], "lines": lines, "wrong": place, "fix": raw["fix"]}
    return SpotItem.model_validate(base | asked)


def _quick(base: dict[str, Any], raw: dict[str, Any], _: Draft, rng: Random) -> Question:
    choices, place = _put_in(raw["right"], raw["wrong"], rng)
    return QuickItem.model_validate(base | {"ask": raw["ask"], "choices": choices, "answer": place})


_SHAPES: dict[GameType, _Shape] = {
    "sort": _sort,
    "match": _match,
    "order": _order,
    "spot": _spot,
    "quick": _quick,
}


def _put_in(one: str, others: list[str], rng: Random) -> tuple[list[str], int]:
    if not isinstance(others, list):
        raise TypeError
    place = rng.randint(0, len(others))
    return [*others[:place], one, *others[place:]], place


def _same(text: str) -> str:
    return " ".join(text.split()).casefold()


def without_doubles(questions: Iterable[Question]) -> tuple[Question, ...]:
    """The first of each, in the same order"""
    first: dict[object, Question] = {}
    for it in questions:
        first.setdefault(_key(it), it)
    return tuple(first.values())


def _key(question: Question) -> object:
    match question:
        case SortItem():
            return _same(question.text)
        case Pair():
            return _same(question.left), _same(question.right)
        case OrderItem():
            return _same(question.ask), frozenset(map(_same, question.cards))
        case SpotItem():
            # Other lines around it don't make it another slip.
            return _same(question.fix)
        case QuickItem():
            return _same(question.ask), _same(question.choices[question.answer])
