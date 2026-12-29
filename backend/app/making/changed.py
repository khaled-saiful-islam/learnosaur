"""Checks a question that a parent has changed, and says what's wrong with it (GAME-4)."""

from random import Random, SystemRandom

from app.games.content import OrderItem, Pair, Question, QuickItem, SortContent, questions
from app.making import alphabet, answers
from app.making.answers import Fits
from app.making.blind import solve, what_fits
from app.making.by_code import (
    ByCode,
    FalseReason,
    by_code,
    cannot_be_known,
    false_reason,
    has_another_right_one,
)
from app.making.check import NOT_CHECKED, faults_in, with_reasons
from app.making.checkers import CHECKERS, checkers_for, code_knows
from app.making.drafts import Draft
from app.making.ilmu import Ask, NoAnswerError
from app.making.pairs import Unclear
from app.making.parts import Changed, GameType
from app.making.prompts import about_child, prompts_for
from app.making.tables import in_the_way

_SECONDS = 25.0
_MOST_TOKENS = 2_000

_WRONG: dict[GameType, str] = {
    "sort": "This belongs in another nest, or it fits more than one.",
    "match": "These two don't belong together.",
    "order": "This isn't the right order, or two plates are worth the same.",
    "spot": "Exactly one line has to be wrong, and what it should say has to be right.",
    "quick": "This isn't the right answer.",
}
_UNCLEAR: dict[Unclear, str] = {
    "gap": 'Nothing says what goes in the gap. Write all of it, such as "6 + ? = 10".',
    "same": "These two are the same, so there's nothing to work out.",
    "title": "Nothing in this game says why these two belong together.",
    "base": "How many it has depends on its base. Say which one you mean, such as "
    '"square pyramid".',
    "letter": "This letter looks like a 1 or a 0. Take another one, such as n.",
}
_FALSE: dict[FalseReason, str] = {
    "sum": "A sum in the reason isn't right.",
    "month": "A month is longer than 4 weeks. Please change the reason.",
    "letters": "What the reason says about the letters isn't right. Please count them again.",
}
_NOT_CERTAIN = "We came to another answer. Please check this question again."
# The model's own words are never shown.
_FAULTS = {
    "untrue": "Something in this question or its reason isn't true.",
    "confusing": "A child may not understand this question or its reason.",
    "too hard": "This is more than children learn in Year {year}.",
    "unsuitable": "That isn't something for a children's game.",
    "dangerous": "A child who tries this at home could get hurt.",
}
_ANOTHER_FAULT = "Something in this question isn't quite right."
# It's the parent's game. They may ask about something else.
_ALLOWED = "off topic"


class ChangeChecker:
    def __init__(
        self, ask: Ask, *, models: tuple[str, ...] = CHECKERS, rng: Random | None = None
    ) -> None:
        self._ask = ask
        self._models = models
        self._rng = rng or SystemRandom()

    async def __call__(self, changed: Changed) -> str | None:
        content = changed.content
        groups = content.groups if isinstance(content, SortContent) else ()
        draft = Draft(content.type, changed.title, groups, questions(content), changed.subject)
        question = next(it for it in draft.questions if it.id == changed.question)
        if isinstance(question, Pair):
            draft = draft.only(
                it for it in draft.questions if isinstance(it, Pair) and it.table == question.table
            )
        if false := false_reason(question, changed.subject):
            return _FALSE[false]
        if why := cannot_be_known(question, draft):
            return _UNCLEAR[why]
        code = by_code(draft)
        if question in code.wrong:
            return _what_is_wrong(question, draft)
        about = about_child(changed.year, changed.subject) | {
            "goals": "whatever the parent likes, at this age"
        }
        unsure = _to_ask(question, draft, code)
        by = checkers_for(
            changed.subject, self._ask, self._models, most_tokens=_MOST_TOKENS, patience=_SECONDS
        )
        words = about | {"questions": with_reasons(draft.only([question]), draft)}
        solved, read = await by.both(
            solve(draft, unsure, by, self._rng),
            by.read(prompts_for(changed.subject).reasons, words),
        )
        if question in solved.differ:
            return _NOT_CERTAIN
        if isinstance(question, Pair) and _is_in_the_way(
            question, draft, what_fits(draft, solved, code)
        ):
            return "One of these two fits another pair too."
        fault = faults_in(read, ["1"], changed.subject).get("1", _ALLOWED)
        if fault == NOT_CHECKED:
            raise NoAnswerError("it didn't say what it did", read.tokens)
        return _told(fault, changed.year)


def _to_ask(question: Question, draft: Draft, code: ByCode) -> list[Question]:
    """This one if code can't tell. In matching, also those whose left side may fit it.

    Outside Maths it's always this one, and all that lie on the table with it.
    """
    if not code_knows(draft.subject):
        return list(draft.questions) if isinstance(question, Pair) else [question]
    if not isinstance(question, Pair):
        return [question] if question in code.unsure else []
    return [
        it
        for it in draft.questions
        if isinstance(it, Pair)
        and (it in code.unsure if it == question else code.fits[it.left, question.right] is None)
    ]


def _is_in_the_way(question: Pair, draft: Draft, known: Fits) -> bool:
    others = (it for it in draft.questions if isinstance(it, Pair) and it != question)
    return any(in_the_way(question, it, known) for it in others)


def _what_is_wrong(question: Question, draft: Draft) -> str:
    if isinstance(question, QuickItem):
        right = answers.right_choices(question.ask, question.choices) or ()
        if has_another_right_one(question, draft.subject):
            return "More than one of these is right."
        if len(right) == 1:
            return f"The right answer is {question.choices[right[0]]}."
        return "More than one of these is right." if right else "None of these answers is right."
    if isinstance(question, OrderItem) and alphabet.asked(question.ask):
        return "These aren't in the order of the alphabet, or two of them are the same."
    if isinstance(question, OrderItem) and answers.asks_their_size(question.ask, question.cards):
        return 'Days and months have no size. Write where to start, such as "Start with Monday".'
    return _WRONG[draft.type]


def _told(fault: str, year: int) -> str | None:
    fault = fault.casefold()
    if fault.startswith(_ALLOWED):
        return None
    known = (text for name, text in _FAULTS.items() if fault.startswith(name))
    return next(known, _ANOTHER_FAULT).format(year=year)
