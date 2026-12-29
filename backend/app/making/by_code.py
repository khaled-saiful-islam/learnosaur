"""What code says about each question of a game, before any AI is asked (GAME-4).

The rules in `answers.py` read numbers. In Maths that's what a question is about. Elsewhere "ten"
may be there for its letters, 101 may be five, and "Two are more than one" is true and still not
good English. So outside Maths code judges less, and what it finds right, others have to find too.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Literal

from app.games.content import OrderItem, Pair, Question, QuickItem, SortItem, SpotItem
from app.making import alphabet, answers
from app.making.amounts import read, read_number
from app.making.answers import Fits
from app.making.checkers import code_knows
from app.making.drafts import Draft
from app.making.letters import has_a_letter_like_a_number
from app.making.letters_in_words import is_wrong_about_letters
from app.making.pairs import Unclear, has_open_gap, unclear
from app.making.solids import needs_its_base
from app.values import Subject

type FalseReason = Literal["sum", "month", "letters"]

_DIGIT = re.compile(r"\d")
_MAYBE_BINARY = re.compile(r"(?<![\d.,])[01]{2,}(?![\d.,]*\d)")
# "3 > 5 is false, so the robot turns left"
_IS_FALSE = (
    r"(?: (?:is|are)|'s|\u2019s) (?:false|wrong|(?:not|never) (?:true|right))"
    r"|n['\u2019]t (?:true|right)"
)
_ONE_SENTENCE = r"(?:[^.!?;]|(?<=\d)\.(?=\d))*?"
# Also "Is 4 + 1 = 6? No."
_SAID_TO_BE_FALSE = re.compile(
    rf"{_ONE_SENTENCE}(?:{_IS_FALSE})\b|\b(?:is|does) {_ONE_SENTENCE}\? no\b", re.IGNORECASE
)


@dataclass(frozen=True)
class ByCode:
    right: tuple[Question, ...]
    unsure: tuple[Question, ...]
    wrong: tuple[Question, ...]
    fits: Fits = field(default_factory=dict)

    @property
    def certain(self) -> Fits:
        return {both: it for both, it in self.fits.items() if it is not None}


def by_code(draft: Draft) -> ByCode:
    """Which are right, which it can't tell, and which are wrong."""
    pairs = [it for it in draft.questions if isinstance(it, Pair)]
    known = _fits(pairs, draft.subject)
    verdicts = [
        (it, _of_pair(it, pairs, known) if isinstance(it, Pair) else _verdict(it, draft))
        for it in draft.questions
    ]
    right, unsure, wrong = (
        tuple(it for it, is_right in verdicts if is_right is wanted)
        for wanted in (True, None, False)
    )
    return ByCode(right, unsure, wrong, known)


def in_the_right_order(question: OrderItem, subject: Subject) -> OrderItem:
    """Cards in a wrong order can stay, if code knows the right one."""
    if not _knows_the_order(question, subject):
        return question
    cards = answers.put_in_order(question.ask, question.cards)
    return question.model_copy(update={"cards": tuple(cards)}) if cards else question


def false_reason(question: Question, subject: Subject) -> FalseReason | None:
    """What isn't true in the reason, if code can tell"""
    why = question.why
    if isinstance(question, SpotItem):
        # The slip may be repeated to talk about it, although we ask the writer not to.
        why = why.replace(question.lines[question.wrong], "")
    if answers.has_a_month_of_four_weeks(why):
        return "month"
    if not code_knows(subject):
        if is_wrong_about_letters(why):
            return "letters"
        why = _SAID_TO_BE_FALSE.sub("", why)
    return "sum" if not _may_be_binary(subject, why) and answers.false_sums(why) else None


def cannot_be_known(question: Question, draft: Draft) -> Unclear | None:
    """Whether something is missing that no child could know."""
    if needs_its_base(question, [it.label for it in draft.groups]):
        return "base"
    if code_knows(draft.subject) and has_a_letter_like_a_number(question):
        return "letter"
    if isinstance(question, Pair):
        return unclear(question, draft)
    text = question.text if isinstance(question, SortItem) else question.ask
    return "gap" if has_open_gap(text) else None


def has_another_right_one(question: QuickItem, subject: Subject) -> bool:
    """Whatever is asked. Only a reader finds the others."""
    if code_knows(subject):
        return answers.has_another_right_one(question.choices, question.answer)
    # "Two days" and "two day" are as much, and one of them is wrong. "Food" isn't a food chain.
    return _is_an_amount(subject, *question.choices) and answers.another_is_as_much(
        question.choices, question.answer
    )


def _verdict(question: Question, draft: Draft) -> bool | None:
    subject = draft.subject
    match question:
        case SortItem() if _knows_the_nest(question, draft):
            labels, ids = [it.label for it in draft.groups], [it.id for it in draft.groups]
            return answers.sorted_right(labels, question.text, ids.index(question.group))
        case OrderItem() if _knows_the_order(question, subject):
            return answers.in_order(question.ask, question.cards)
        case SpotItem() if _is_an_amount(subject, *question.lines, question.fix):
            return answers.spotted(question.lines, question.wrong, question.fix)
        case QuickItem():
            if has_another_right_one(question, subject):
                return False
            if not _knows_the_answer(question, subject):
                return None
            right = answers.right_choices(question.ask, question.choices)
            return None if right is None else right == (question.answer,)
        case _:
            return None


def _is_an_amount(subject: Subject, *texts: str) -> bool:
    """Whether the numbers in each of these can only be numbers."""
    if code_knows(subject):
        return True
    if subject == "english":  # There it's about how something is written, also "2 day".
        return False
    return all(map(_DIGIT.search, texts)) and not _may_be_binary(subject, *texts)


def _may_be_binary(subject: Subject, *texts: str) -> bool:
    return subject == "computing" and any(map(_MAYBE_BINARY.search, texts))


def _knows_the_order(question: OrderItem, subject: Subject) -> bool:
    """Monday comes after Sunday everywhere. "Shortest first" of "ten" and "three" isn't so clear.

    Nor is "Coldest first": in Maths months have no size, but in Science January is colder.
    """
    if alphabet.asked(question.ask):
        return True
    if answers.are_days_or_months(question.cards):
        return code_knows(subject) or not answers.asks_their_size(question.ask, question.cards)
    return _is_an_amount(subject, *question.cards)


def _knows_the_nest(egg: SortItem, draft: Draft) -> bool:
    if code_knows(draft.subject):
        return True
    # With only a number on both, something else is asked, such as how many letters "7" has.
    texts = [egg.text, *(it.label for it in draft.groups)]
    is_plain = [read_number(it) is not None for it in texts]
    return _is_an_amount(draft.subject, egg.text) and not (is_plain[0] and any(is_plain[1:]))


def _knows_the_answer(question: QuickItem, subject: Subject) -> bool:
    if code_knows(subject) or _may_be_binary(subject, question.ask):
        return code_knows(subject)
    # For "Is 5 cm more than 60 mm?" the choices have no number.
    in_words = not any(map(_DIGIT.search, question.choices))
    return _is_an_amount(subject, *((question.ask,) if in_words else question.choices))


def _fits(pairs: Sequence[Pair], subject: Subject) -> Fits:
    known = answers.fits([(it.left, it.right) for it in pairs])
    if code_knows(subject):
        return known
    return {
        both: it if _is_a_sum_or_two_measures(subject, *both) else None
        for both, it in known.items()
    }


def _is_a_sum_or_two_measures(subject: Subject, left: str, right: str) -> bool:
    """5 and V, or 1066 and 1 battle, belong together in a way that no sum can tell."""
    amounts = read(left), read(right)
    is_clear = "=" in left + right or all(it and it.kind for it in amounts)
    return is_clear and _is_an_amount(subject, left, right)


def _of_pair(pair: Pair, pairs: Sequence[Pair], known: Fits) -> bool | None:
    """Right only if it's also known which other right sides would fit."""
    is_right = known[pair.left, pair.right]
    return (
        None if is_right and any(known[pair.left, it.right] is None for it in pairs) else is_right
    )
