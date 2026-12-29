"""Stands in for a model that answers without being told the answers.

It knows what's right, and says it with the letters that it was given.
"""

from collections.abc import Mapping, Sequence
from typing import Any

from app.games.content import OrderItem, Pair, Question, QuickItem, SortItem, SpotItem
from app.making.drafts import Draft

type Key = Mapping[str, Sequence[str]]
"""What's right, by what is asked"""


def key_of(draft: Draft) -> Key:
    labels = {it.id: it.label for it in draft.groups}
    return dict(_asked(it, labels) for it in draft.questions)


def _asked(question: Question, labels: Mapping[str, str]) -> tuple[str, Sequence[str]]:
    match question:
        case SortItem():
            return question.text, [labels[question.group]]
        case Pair():
            return question.left, [question.right]
        case OrderItem():
            # Two questions can ask the same, with other cards.
            return " ".join([question.ask, *sorted(question.cards)]), question.cards
        case SpotItem():
            lines = [*question.lines, question.fix]
            return " ".join(sorted(lines)), [question.lines[question.wrong]]
        case QuickItem():
            return question.ask, [question.choices[question.answer]]


def answers(sent: Mapping[str, Any], key: Key) -> dict[str, Any]:
    return {number: say(sent, number, _right(sent, number, key)) for number in sent["questions"]}


def say(sent: Mapping[str, Any], number: str, right: Sequence[str]) -> dict[str, Any]:
    letters = {text: letter for letter, text in choices_of(sent, number).items()}
    return {"work": "I looked at each.", "right": [letters[it] for it in right]}


def choices_of(sent: Mapping[str, Any], number: str) -> Mapping[str, str]:
    asked = sent["questions"][number]
    choices: Mapping[str, str] = sent["choices"] if isinstance(asked, str) else asked["choices"]
    return choices


def asked_in(sent: Mapping[str, Any], number: str) -> str:
    asked = sent["questions"][number]
    return str(asked if isinstance(asked, str) else asked["ask"])


def _right(sent: Mapping[str, Any], number: str, key: Key) -> Sequence[str]:
    asked, cards = asked_in(sent, number), sorted(choices_of(sent, number).values())
    in_quotes = asked[asked.find('"') + 1 : asked.rfind('"')]
    order = " ".join([asked.removesuffix(". What's the right order?"), *cards])
    names = (in_quotes, order, " ".join(cards), asked)
    return next(key[it] for it in names if it in key)
