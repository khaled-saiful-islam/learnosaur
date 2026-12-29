"""Turns the writer's answer into questions of our own shapes. What doesn't fit is left out."""

import re
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, replace
from functools import partial
from random import Random
from typing import Annotated, Any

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
    seen_alone,
)
from app.making.kinds import KINDS
from app.making.parts import GameType
from app.values import Subject, Text
from app.voice.spaced import with_commas

_MOST_IN_TITLE = 40
_MOST_SHOWN = 160
_FEWEST_LINES = 2
WITH_CAPITALS: frozenset[Subject] = frozenset({"english", "computing"})
_TITLE = TypeAdapter[str](Annotated[Text, AfterValidator(nothing_hidden)])
_ONE_SENTENCE = re.compile(r"\bsentence\b", re.IGNORECASE)
_ITS_END = re.compile(r"[.?!\u2026]+$")
# Where a word may be split or mustn't be, and the mark that a text begins. Not a space without a
# width: there may have to be a real one.
_UNSEEN = re.compile("[\u00ad\u2060\ufeff]")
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
    subject: Subject = "maths"
    """What code may judge depends on it."""
    unread: tuple[tuple[str, str], ...] = ()
    """Questions we couldn't use, and why. Only the writer hears it."""

    @property
    def capitals_count(self) -> bool:
        """ "London" and "london" can be two eggs, one in the nest "Right" and one in "Wrong"."""
        return self.subject in WITH_CAPITALS

    def only(self, questions: Iterable[Question]) -> "Draft":
        return replace(self, questions=tuple(questions))

    def with_title(self, title: str) -> "Draft":
        return replace(self, title=title)


def signs(text: str, subject: Subject = "maths") -> str:
    """The signs we show and read aloud: "20-6" becomes "20 − 6".

    Only in Maths. "Pages 20-26" isn't a sum, 3 * 4 is how a computer wants it, and "a 8" may be
    there to be put right.
    """
    if subject == "computing":  # 10 101 can be a number of two parts, and none of 10,101.
        return text
    text = with_commas(text)
    for pattern, sign in _SIGNS if subject == "maths" else ():
        text = pattern.sub(sign, text)
    return text


def read_draft(
    said: dict[str, Any],
    wanted: GameType | None,
    goals: Sequence[str],
    rng: Random,
    subject: Subject = "maths",
) -> Draft | None:
    """None if there's nothing in it that we can use, or if it's another kind of game than `wanted`.
    Without that, any kind will do that the subject has.
    """
    kinds = (wanted,) if wanted else KINDS[subject]
    type_ = next((it for it in kinds if it == said.get("type")), None)
    title, asked = said.get("title"), said.get("questions")
    if type_ is None or not isinstance(asked, list):
        return None
    draft = Draft(type_, _title(title, subject), subject=subject)
    groups = _groups(said.get("groups"), draft) if type_ == "sort" else ()
    if groups is None:
        return None
    draft = replace(draft, groups=groups)
    found = [_question(it, draft, goals, rng) for it in asked]
    unread = tuple(it for it in found if isinstance(it, tuple))
    return replace(draft, unread=unread).only(it for it in found if not isinstance(it, tuple))


def _title(said: Any, subject: Subject) -> str:
    """Empty if we can't use it. Then the game gets one of ours."""
    try:
        title = _TITLE.validate_python(_cleaned(said, subject))
    except ValidationError:
        return ""
    return title if len(title) <= _MOST_IN_TITLE else ""


def _groups(labels: Any, draft: Draft) -> tuple[Group, ...] | None:
    clean = _cleaned(labels, draft.subject)
    try:
        found = tuple(Group(id=f"g{n}", label=it) for n, it in enumerate(clean, 1))
    except (ValidationError, TypeError):
        return None
    names = {_same(it.label, capitals_count=draft.capitals_count) for it in found}
    return found if 2 <= len(names) == len(found) <= 4 else None


def _question(
    raw: Any, draft: Draft, goals: Sequence[str], rng: Random
) -> Question | tuple[str, str]:
    """Or what it was, and why we can't use it"""
    if not isinstance(raw, dict):
        return _short(str(raw)), "it isn't an object"
    goal = goals[0] if len(goals) == 1 else raw.get("goal")
    if goal not in goals:
        return _shown(raw), "its `goal` isn't one of the `goals`"
    clean = {name: _cleaned(it, draft.subject) for name, it in raw.items()}
    if draft.type == "spot" and "slip" in clean and clean["slip"] == clean.get("fix"):
        return _shown(raw), "its `slip` and its `fix` are the same, so nothing is wrong in it"
    try:
        base = {"id": "new", "why": clean["why"], "goal": goal}
        return seen_alone(_SHAPES[draft.type](base, clean, draft, rng))
    except ValidationError as error:
        return _shown(raw), _in_words(error)
    except (LookupError, TypeError, AttributeError, StopIteration):
        return _shown(raw), "a field is missing, or it has another shape than we asked for"
    except ValueError as error:
        return _shown(raw), str(error)


def _shown(raw: dict[str, Any]) -> str:
    """Enough to know which one it is"""
    texts = (it for name, it in raw.items() if name not in ("why", "goal") and it)
    return _short(" | ".join(map(str, texts)))


def _short(text: str) -> str:
    """Half an emoji can't be sent, so a "?" takes its place."""
    return text[:_MOST_SHOWN].encode(errors="replace").decode()


def _in_words(error: ValidationError) -> str:
    first = error.errors()[0]
    where = "".join(f"`{it}`: " for it in first["loc"][-1:] if isinstance(it, str))
    if first["type"] == "string_too_long":
        # In a trial it heard "String should have at most 80 characters" in three rounds, and never
        # wrote a shorter one.
        most, long = first["ctx"]["max_length"], len(first["input"])
        return (
            f"{where}it's {long} letters long, and at most {most} fit. Use shorter steps or words"
        )
    return where + first["msg"].removeprefix("Value error, ")


def _cleaned(part: Any, subject: Subject) -> Any:
    if isinstance(part, str):
        return signs(" ".join(_UNSEEN.sub("", part).split()), subject)
    if isinstance(part, int | float):  # It left the quotes out.
        return str(part)
    return [_cleaned(it, subject) for it in part] if isinstance(part, list) else part


type _Shape = Callable[[dict[str, Any], dict[str, Any], Draft, Random], Question]


def _sort(base: dict[str, Any], raw: dict[str, Any], draft: Draft, _: Random) -> Question:
    ids = {_same(it.label, capitals_count=True): it.id for it in draft.groups}
    # The writer may leave out a capital, if that can't be another nest.
    group = ids.get(_same(raw["group"], capitals_count=True)) or next(
        it.id for it in draft.groups if _same(it.label) == _same(raw["group"])
    )
    return SortItem.model_validate(base | {"text": raw["text"], "group": group})


def _match(base: dict[str, Any], raw: dict[str, Any], _: Draft, __: Random) -> Question:
    return Pair.model_validate(base | {"left": raw["left"], "right": raw["right"]})


def _order(base: dict[str, Any], raw: dict[str, Any], draft: Draft, _: Random) -> Question:
    cards = raw["cards"]
    if draft.subject == "english" and _ONE_SENTENCE.search(raw["ask"]):
        # Models often end a card in the middle with a full stop. Then there'd be two sentences.
        cards = [*(_ITS_END.sub("", it) for it in cards[:-1]), cards[-1]]
    return OrderItem.model_validate(base | {"ask": raw["ask"], "cards": cards})


def _spot(base: dict[str, Any], raw: dict[str, Any], _: Draft, rng: Random) -> Question:
    # Models often count positions wrongly. So they never have to: we put the slip somewhere.
    lines, place = _put_in(raw["slip"], raw["true"], rng)
    if raw["fix"] in lines and len(lines) > _FEWEST_LINES:
        # They often have the slip put right beside it. In one trial that was all 38 of them.
        lines = [it for it in lines if it != raw["fix"]]
        place = lines.index(raw["slip"])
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


def _same(text: str, *, capitals_count: bool = False) -> str:
    plain = " ".join(text.split())
    return plain if capitals_count else plain.casefold()


def without_doubles(
    questions: Iterable[Question], *, capitals_count: bool = False
) -> tuple[Question, ...]:
    """The first of each, in the same order"""
    seen: set[object] = set()
    first: list[Question] = []
    for it in questions:
        keys = _keys(it, partial(_same, capitals_count=capitals_count))
        if seen.isdisjoint(keys):
            first.append(it)
        seen |= keys
    return tuple(first)


def traces(question: Question, *, capitals_count: bool = False) -> set[object]:
    """What we know it by if it comes back, also with the opposite answer."""
    same = partial(_same, capitals_count=capitals_count)
    match question:
        case SpotItem():
            return {same(question.fix), same(question.lines[question.wrong])}
        case QuickItem():
            # With another wrong answer it's another question: that's often how it's put right.
            return {(same(question.ask), frozenset(map(same, question.choices)))}
        case _:
            return _keys(question, same)


def _keys(question: Question, same: Callable[[str], str]) -> set[object]:
    """If one of these was there before, the child has had this question."""
    match question:
        case SortItem():
            return {same(question.text)}
        case Pair():
            # "See" and "bee", and then "bee" and "see"
            return {frozenset((same(question.left), same(question.right)))}
        case OrderItem():
            cards = tuple(map(same, question.cards))
            return {(same(question.ask), frozenset(cards)), cards}
        case SpotItem():
            # Other lines around it don't make it another slip.
            return {same(question.fix)}
        case QuickItem():
            return {(same(question.ask), same(question.choices[question.answer]))}
