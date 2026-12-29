"""How hard a game is (MAKE-4): what the writer hears, and what code can see of it.

Real games about facts were called Medium and weren't. In one, the reason was the same six times:
a child who knows one of them knows them all. In another, a beeper made a warning sound, and the
question was what it makes. In others "a consumer" was right in nine of twelve, the right answer was
always the longest, or an IF was always true. Each question was fine, so nobody who looks at one at
a time can see it. That's why code counts. Which kinds of game we pick is in `kinds.py`.
"""

import re
from collections import Counter
from collections.abc import Iterable, Iterator, Sequence
from typing import NamedTuple

from app.games.content import OrderItem, Question, QuickItem, texts_of
from app.games.samples import Level
from app.making.checkers import code_knows, is_about_facts
from app.making.drafts import Draft
from app.making.ifs import is_if_true
from app.making.parts import Wish

_SAME_REASON = (
    "other questions have the same reason, so it's the same question once more. Ask something for "
    "which a child has to know something else"
)
_SAME_ANSWER = (
    "other questions have the same right answer, so a child stops thinking. Ask something with "
    "another answer"
)
_LONGEST = (
    "the right answer is the longest one in question after question, so nobody has to read them. "
    "Write the wrong ones just as long"
)
_ONE_WAY = (
    "the IF has the same result in question after question, so nobody has to look at it. Make it "
    "true in half of them and false in the others"
)
_SAME_ORDER = (
    "it's a piece of another question: the same cards, and one more or less. Take the steps of "
    "something else"
)
_ONLY_A_NAME = (
    "other questions ask what something is called, too. That's one step. Ask what it does, what it "
    "needs, or what happens next"
)
_SAME_WORDS = (
    "other questions ask the same words with other choices, so it's the same question. Ask "
    "something else about this goal"
)
_ONE_LOOK = (
    'it\'s one look, such as "Which one is a plant?", and there are enough of those. '
    'Advanced needs two things together: "Which one lives in the sea and breathes air?"'
)
_FEW_WORDS = 6
_AT_MOST: dict[Level, dict[str, int]] = {
    "easy": {_SAME_REASON: 4, _SAME_ANSWER: 4, _LONGEST: 6, _SAME_ORDER: 1, _SAME_WORDS: 4},
    "medium": {
        **{_SAME_REASON: 2, _SAME_ANSWER: 3, _LONGEST: 6, _SAME_ORDER: 1, _SAME_WORDS: 2},
        _ONLY_A_NAME: 4,
    },
    "advanced": {
        **{_SAME_REASON: 2, _SAME_ANSWER: 3, _LONGEST: 6, _SAME_ORDER: 1, _SAME_WORDS: 2},
        **{_ONLY_A_NAME: 2, _ONE_LOOK: 4},
    },
}
_ASKS_FOR_A_NAME = re.compile(r"\bcalled\b|\bname (?:for|of)\b|\bdo we call\b", re.IGNORECASE)
_ONE_WAY_AT_MOST = 5
_CLEARLY_LONGER = 1.2
_ENOUGH_WORDS, _NEARLY_ALL = 3, 0.75
_SAYS_IT = (
    "the question says its own answer, so nobody has to know anything. Ask for something that "
    "isn't in the question"
)
_WORD = re.compile(r"[^\W\d_]+")
_NUMBER = re.compile(r"\d")
_START, _SMALL_WORD = 5, 2
_SAYS_NOTHING = {"the", "and", "are", "for", "not", "its", "with", "than", "that", "this"}

_LEVELS: dict[Level, str] = {
    "easy": "Easy: for a child who finds this hard. Only the friendliest numbers of the goal, such "
    "as 10%, 50% and 25% for percentages, or 2, 5 and 10 for times tables. Always one step, and "
    "nothing they'd need paper for.",
    "medium": "Medium: what most children of this year can do. All the usual numbers of the goal, "
    "one step at a time.",
    "advanced": "Advanced: the harder side of this year. At least two of every three questions "
    "take two steps, such as the new price after 15% off, or work backwards, such as ? × 7 = 56. "
    "Never the next year's work, and never outside the goal.",
}
_LEVELS_ELSEWHERE: dict[Level, str] = {
    "easy": "Easy: for a child who finds this hard. Only the words and examples of the goal that "
    "every child of this year knows. Always one step, and wrong answers that are clearly wrong.",
    "medium": "Medium: what most children of this year can do. The usual words and examples of the "
    "goal, one step at a time.",
    "advanced": "Advanced: the harder side of this year. At least two of every three questions "
    "need a second thought, such as less common examples, or wrong answers that are nearly right. "
    "Never the next year's work, and never outside the goal.",
}
# What makes a question about facts harder isn't a rarer thing: "a fern" is as easy as "an oak".
_LEVELS_OF_FACTS: dict[Level, str] = {
    "easy": "Easy: for a child who finds this hard. Only things that every child of this year has "
    "seen, and one look decides: a cow or a stone. Always one step, and wrong answers that are "
    "clearly wrong. To sort, 2 nests.",
    "medium": "Medium: what most children of this year can do. In at least half of the questions "
    "one look isn't enough: they know what something does, needs or is like, and not only what "
    "it's called. One step at a time. Never more than two questions with the same reason. To sort, "
    "3 or 4 nests if the goal has as many kinds. No question says its own answer.",
    "advanced": "Advanced: the harder side of this year. At least two of every three questions "
    "need two facts together, or what something is for: 'Which one lives in the sea and breathes "
    "air?', 'What does a duck need its wide feet for?'. Another example of the same easy "
    "question isn't harder, and never more than two questions have the same reason. What something "
    "is called is one step, so at most two questions ask for that. To sort, 3 or "
    "4 nests that people mix up, if the goal has as many kinds. No question says its own answer. "
    "Never the next year's work, and never outside the goal.",
}


def level_of(wish: Wish) -> str:
    """How hard the game is, in words that mean something in its subject."""
    if code_knows(wish.subject):
        return _LEVELS[wish.level]
    return (_LEVELS_OF_FACTS if is_about_facts(wish.subject) else _LEVELS_ELSEWHERE)[wish.level]


def too_easy(
    draft: Draft, wish: Wish, have: Iterable[Question]
) -> tuple[tuple[str, Question], ...]:
    """Why, and what: only in games about facts, and not what each question is but how often.

    In English the reason is often a rule, and to use it again and again is what they practise. In
    a question with numbers there's something new to work out each time.
    """
    if not is_about_facts(wish.subject):
        return ()
    most = _AT_MOST[wish.level]
    seen = [_signs(it) for it in have]
    found: list[tuple[str, Question]] = []
    for it in draft.questions:
        signs = _signs(it)
        times = Counter(why for each in seen for why in _shared(signs, each))
        if wish.level != "easy" and _says_it(it):
            found.append((_SAYS_IT, it))
        elif too_often := [why for why, n in times.items() if n >= most.get(why, n + 1)]:
            found.append((too_often[0], it))
        else:
            seen.append(signs)
    # Which of them are false is only known at the end. They have no IDs of their own yet.
    out = [it for _, it in found]
    left = [it for it in draft.questions if it not in out]
    return (*found, *((_ONE_WAY, it) for it in _always_one_way([*have], left)))


class _Signs(NamedTuple):
    """What mustn't come too often"""

    reason: frozenset[str] = frozenset()
    answer: frozenset[str] = frozenset()
    is_longest: bool = False
    cards: frozenset[str] = frozenset()
    is_a_name: bool = False
    ask: str = ""
    is_one_look: bool = False


def _signs(question: Question) -> _Signs:
    if isinstance(question, OrderItem):
        return _Signs(cards=frozenset(it.casefold() for it in question.cards))
    if not isinstance(question, QuickItem):
        return _Signs()
    return _Signs(
        _reason(question),
        _answer(question),
        _is_longest(question),
        is_a_name=_ASKS_FOR_A_NAME.search(question.ask) is not None,
        ask=question.ask.casefold(),
        is_one_look=len(question.ask.split()) <= _FEW_WORDS,
    )


def _shared(one: _Signs, other: _Signs) -> Iterator[str]:
    """What these two have in common, as the reason why one of them may have to go"""
    if _is_nearly_the_same(one.reason, other.reason):
        yield _SAME_REASON
    if one.answer and one.answer == other.answer:
        yield _SAME_ANSWER
    if one.is_longest and other.is_longest:
        yield _LONGEST
    if one.cards and (one.cards <= other.cards or other.cards <= one.cards):
        yield _SAME_ORDER
    if one.is_a_name and other.is_a_name:
        yield _ONLY_A_NAME
    if one.ask and one.ask == other.ask:
        yield _SAME_WORDS
    if one.is_one_look and other.is_one_look:
        yield _ONE_LOOK


def _is_nearly_the_same(one: frozenset[str], other: frozenset[str]) -> bool:
    """ "A consumer, because it eats grass to get energy", and the same with "seeds" """
    if one == other:
        return bool(one)
    fewest = min(len(one), len(other))
    return fewest >= _ENOUGH_WORDS and len(one & other) >= _NEARLY_ALL * fewest


def _always_one_way(have: Sequence[Question], new: Sequence[Question]) -> list[Question]:
    """Those too many whose IF is true, or false, when it nearly always is"""
    times = Counter(map(_way, (*have, *new)))
    for way in (True, False):
        if (too_many := times[way] - _ONE_WAY_AT_MOST - 2 * times[not way]) > 0:
            return [it for it in new if _way(it) is way][-too_many:]
    return []


def _way(question: Question) -> bool | None:
    return is_if_true(question.ask) if isinstance(question, QuickItem) else None


def _reason(question: Question) -> frozenset[str]:
    """Its words, without those of the question. Empty if it works something out with numbers.

    "A mouse is moved by hand" and "A joystick is moved by hand" are the same reason. Only in a
    quiz: another order is something new each time, and nests have only a few reasons between them.
    """
    if not isinstance(question, QuickItem) or _NUMBER.search(question.why):
        return frozenset()
    asked = {it for text in texts_of(question) for it in _words(text)}
    return frozenset(it for it in _words(question.why) - asked - _SAYS_NOTHING if len(it) > 2)


def _answer(question: Question) -> frozenset[str]:
    """What's right in a quiz. Empty if it's a number: 3 can come out of very different sums."""
    if not isinstance(question, QuickItem) or _NUMBER.search(question.choices[question.answer]):
        return frozenset()
    return frozenset(it for it in _words(question.choices[question.answer]) if len(it) > 1)


def _says_it(question: Question) -> bool:
    """ "A beeper makes a warning sound. What is it?" with "A warning sound", and nothing else that
    is in the question. A number that comes back can still be something to work out.
    """
    if not isinstance(question, QuickItem) or _NUMBER.search(question.choices[question.answer]):
        return False
    asked = _starts(question.ask)
    choices = [_starts(it) for it in question.choices]
    # "A radio wave", "A water wave" and "A sound wave": what they share says nothing.
    right, *wrong = (it - set.intersection(*choices) for it in _right_first(question, choices))
    return bool(right) and right <= asked and not any(asked & it for it in wrong)


def _is_longest(question: QuickItem) -> bool:
    right, *wrong = (len(it) for it in _right_first(question, question.choices))
    return right >= _CLEARLY_LONGER * max(wrong)


def _right_first[T](question: QuickItem, choices: Sequence[T]) -> list[T]:
    return [choices[question.answer], *(it for n, it in enumerate(choices) if n != question.answer)]


def _starts(text: str) -> set[str]:
    """How its words begin, since "flashing" is in "flashes" too"""
    return {it[:_START] for it in _words(text) if len(it) > _SMALL_WORD} - _SAYS_NOTHING


def _words(text: str) -> set[str]:
    return {it.removesuffix("s") for it in _WORD.findall(text.casefold())}
