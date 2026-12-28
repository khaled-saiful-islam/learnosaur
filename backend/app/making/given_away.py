"""Questions a child can answer without working anything out (GAME-4).

A nest like "4 times table" and an egg like "4 × 9": then they only look for the 4. A slip that's
the only line written in another way. Or "How many weeks and 2 days?", with "2 days" in one answer.
"""

import re
from collections import Counter

from app.games.content import Question, QuickItem, SortItem, SpotItem
from app.making.drafts import Draft

WHY = {
    "sort": "where it goes can be read off the name of its nest, so nobody has to work anything "
    "out. Name the nests after the answer, or write each egg in another way",
    "spot": "the slip is written in another way than the other lines, so nobody has to work "
    "anything out. Write all the lines of a question in the same way, with the same units",
    "quick": "the question has a part of the right answer in it, and the wrong answers don't, so "
    "nobody has to work anything out. Ask for all of it, or give every answer that part",
}
# Numbers, and words that say something
_WORD = re.compile(r"\d+(?:[./,:]\d+)*|[^\W\d_]{3,}")
_SAYS_NOTHING = {"the", "and", "are", "has", "for", "not", "its", "with", "than"}
_NUMBER = re.compile(r"(?:\d+ )?\d+(?:[./,:]\d+)*")
_HOW_MANY = re.compile(r"(?<![\d.,/])\d+(?:[./,:]\d+)* ?[^\W\d_]+")


def given_away(draft: Draft) -> tuple[Question, ...]:
    """The questions that show their answer.

    One or two are no problem: "3" is a multiple of 3. If it's most of them, the game asks nothing.
    """
    names = {it.id: _words(it.label) for it in draft.groups}
    shown = [
        it
        for it in draft.questions
        if (isinstance(it, SortItem) and _points_to(it, names))
        or (isinstance(it, SpotItem) and _stands_out(it))
        or (isinstance(it, QuickItem) and _asks_half(it))
    ]
    return tuple(shown) if 2 * len(shown) > len(draft.questions) else ()


def nests_are_goals(draft: Draft) -> bool:
    """Each nest has the eggs of one goal, such as "Doubles", "Tens and ones" and "O'clock".

    You see where "5:00" goes without telling the time, so none of the goals is practised. It's fine
    if most eggs don't look like their goal: for "Flat" and "Solid", or for square numbers and prime
    numbers, a child has to know something.
    """
    eggs = [it for it in draft.questions if isinstance(it, SortItem)]
    goals_of = [{it.goal for it in eggs if it.group == nest.id} for nest in draft.groups]
    if len({it.goal for it in eggs}) < 2 or any(len(it) > 1 for it in goals_of):
        return False
    looks = Counter((_shape(it.text), it.goal) for it in eggs)
    goals_with = Counter(shape for shape, _ in looks)
    telling = [n for (shape, _), n in looks.items() if n > 1 and goals_with[shape] == 1]
    return 2 * sum(telling) > len(eggs)


def _shape(text: str) -> str:
    """ "5:00" and "8:00" look the same, and "5" and "12" don't."""
    return re.sub(r"\d", "0", text).casefold()


def _points_to(egg: SortItem, names: dict[str, set[str]]) -> bool:
    text = _words(egg.text)
    everywhere = set.intersection(*names.values())
    return [nest for nest, words in names.items() if text & (words - everywhere)] == [egg.group]


def _words(text: str) -> set[str]:
    return {it.casefold() for it in _WORD.findall(text)} - _SAYS_NOTHING


def _stands_out(question: SpotItem) -> bool:
    """The others look alike, and the slip doesn't. With two lines, nobody can tell which is odd."""
    looks = [_without_numbers(it) for it in question.lines]
    slip = looks.pop(question.wrong)
    return len(looks) > 1 and len(set(looks)) == 1 and slip != looks[0]


def _without_numbers(line: str) -> str:
    return "".join(_NUMBER.sub("0", line).casefold().split())


def _asks_half(question: QuickItem) -> bool:
    """ "2 days" is in the question and in the right answer, and in none of the wrong ones."""
    asked, right, *wrong = (
        set(_HOW_MANY.findall(it.casefold()))
        for it in (
            question.ask,
            question.choices[question.answer],
            *(it for n, it in enumerate(question.choices) if n != question.answer),
        )
    )
    shown = asked & right
    # If each answer has something of the question, the child still has to choose.
    return bool(shown) and not any(asked & it for it in wrong)
