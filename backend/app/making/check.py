"""Checks every question before a parent sees the game (GAME-4).

First code works out what it can. In Maths, another model answers the rest without being told the
answer. In the other subjects two models answer all of it, and both have to agree with the writer.
Then a model reads all the words. A question that fails anywhere is dropped.
"""

import re
from collections import ChainMap
from collections.abc import Collection
from dataclasses import dataclass
from random import Random
from typing import Any

from app.games.content import (
    MOST_QUESTIONS,
    OrderItem,
    Pair,
    Question,
    QuickItem,
    SortItem,
    SpotItem,
    texts_of,
)
from app.making.blind import in_parts, puzzle, solve, to_solve, what_fits
from app.making.brands import has_a_brand
from app.making.by_code import (
    FalseReason,
    by_code,
    cannot_be_known,
    false_reason,
    in_the_right_order,
)
from app.making.checkers import Checkers, code_knows, is_about_facts
from app.making.drafts import Draft
from app.making.given_away import WHY, given_away, nests_are_goals, says_its_answer
from app.making.heard import instead_of_the_answer
from app.making.ilmu import Answer, NoAnswerError
from app.making.not_yet import too_late
from app.making.pairs import Unclear, unclear
from app.making.parts import GameType
from app.making.prompts import prompts_for
from app.making.safe_to_try import is_dangerous
from app.making.tables import lay
from app.making.too_large import goes_above
from app.values import Subject

NOT_CHECKED = "it wasn't checked"
_NUMBER = re.compile(r"\d+")
# "Make the bottom numbers the same" is fine. "All the bottom numbers are 4" has to be true.
_SAME_BOTTOM = re.compile(
    r"\bbottom numbers? (?:is|are) (?:all )?(?:the same|\d+)\b", re.IGNORECASE
)
_BOTTOM = re.compile(r"\d/(\d+)")
_EMPTY = re.compile(r"_|□|▢|☐|⬜|…|\.{3}")

# The writer hears this too, so it can do better the next time.
_WRONG: dict[GameType, str] = {
    "sort": "it's in the wrong nest, or it fits more than one. If it fits more, the names of the "
    "nests don't leave each other out",
    "match": "the two don't belong together",
    "order": "two cards are worth the same, or the order isn't right. Days and months have no "
    'size, so ask "Start with Friday"',
    "spot": "the slip is true, another line is false too, or the fix is wrong",
    "quick": "the right answer isn't right, or another one is right too",
}
_WRONG_ORDER = (
    "the order isn't right, or another order would do too. `ask` has to say all that's needed, "
    'such as "Put these words in alphabetical order" or "Start with Friday"'
)

_GUESSING = (
    "too many questions with only two answers: a child who guesses gets half of them right. Ask "
    "for the answer itself, with two wrong ones"
)
_A_BRAND = (
    "it has the name of something that one company makes. Say what it is: modelling clay, a phone"
)
_SAYS_IT = (
    "the question says the right answer, so nobody has to work anything out. Ask for something it "
    "doesn't say"
)
_HURTS = (
    "a child who tries this at home could get hurt, such as by looking at the Sun or touching a "
    "fire. Take something that's safe, or write what they should never do"
)
_TOO_LATE = "too hard: children only learn {word} in a later year. Ask without it"
_TOO_LARGE = "it has a number above {most}, and children in Year {year} only work up to {most}"
_ONLY_GOALS = (
    "each nest is one of the goals, so nobody practises them. Take one of the goals, or names that "
    "each have eggs of every goal"
)
_UNCLEAR: dict[Unclear, str] = {
    "gap": "nothing says what the gap should make: write the whole sum, such as 6 + ? = 10",
    "same": "the two sides are the same, so there's nothing to work out",
    "title": "nothing says why these two numbers belong together: the title has to, such as "
    '"Pairs that make 10"',
    "base": "how many corners, faces or edges a pyramid or a prism has depends on its base: say "
    'which, such as "a square pyramid" or "a triangular prism"',
    "letter": "on the screen this letter looks like a 1 or a 0: take another one, such as n",
}
_FALSE: dict[FalseReason, str] = {
    "sum": "a sum in `why` isn't true",
    "month": "`why` says that a month has 4 weeks, and nearly all are longer",
    "letters": "what `why` says about the letters of a word isn't true: go through them one by one",
}
_NO_TITLE = (
    "we can't use the title, and only the title says why these two belong together. Give the game "
    "another one, such as Opposites"
)


@dataclass(frozen=True)
class Checked:
    draft: Draft
    is_title_fine: bool = False
    """Only if somebody has read it"""
    dropped: tuple[tuple[str, Question], ...] = ()
    """Why, and what"""
    uncertain: tuple[Question, ...] = ()
    """Those of `dropped` that somebody answered differently, or couldn't answer in time"""

    @property
    def is_bad_idea(self) -> bool:
        """If they can't agree on half of it, the other half is no better."""
        in_all = len(self.draft.questions) + len(self.dropped)
        return bool(self.uncertain) and 2 * len(self.uncertain) >= in_all


async def check(draft: Draft, about: dict[str, Any], by: Checkers, rng: Random) -> Checked:
    """Raises NoAnswerError if a model that has to doesn't answer: then nothing is proven."""
    draft = draft.only(_put_right(it, draft) for it in draft.questions)
    wrong = _wrong(draft)
    if nests_are_goals(draft):
        return Checked(draft.only(()), dropped=tuple((_ONLY_GOALS, it) for it in draft.questions))
    if shown := given_away(draft):
        # The idea itself was wrong, so there's nothing to ask the other model.
        return Checked(draft.only(()), dropped=tuple((WHY[draft.type], it) for it in shown))
    dropped = [(why, it) for it in draft.questions if (why := _at_first_sight(it, draft))]
    dropped += _too_large(draft, about)
    dropped += _too_early(draft, about)
    dropped += [(_GUESSING, it) for it in _too_many_guesses(draft)]
    first = [it for _, it in dropped]
    code = by_code(draft.only(it for it in draft.questions if it not in first))
    dropped += [(wrong, it) for it in code.wrong]
    left = draft.only(it for it in draft.questions if it in code.right or it in code.unsure)
    if not left.questions:
        return Checked(left, dropped=tuple(dropped))
    solved, faults = await by.both(
        solve(left, to_solve(left, code), by, rng, is_new=True),
        _read(left, about | {"title": left.title}, by),
    )
    kept: list[Question] = []
    for number, it in enumerate(left.questions, 1):
        if it in solved.differ:
            said = solved.differ[it]
            dropped.append((f"not certain: {wrong}" + (f". And {said}" if said else ""), it))
        elif fault := faults.get(str(number)):
            dropped.append((fault, it))
        elif "title" in faults and isinstance(it, Pair) and _needs_its_title(it, left):
            # Without this title, nothing says how they belong together.
            why = _UNCLEAR["title"] if code_knows(draft.subject) else _NO_TITLE
            dropped.append((why, it))
        else:
            kept.append(it)
    if draft.type == "match":
        pairs = [it for it in kept if isinstance(it, Pair)]
        laid, too_many = lay(pairs, what_fits(draft, solved, code))
        kept = [*laid]
        dropped += [("too many pairs have the same answer", it) for it in too_many]
    uncertain = tuple(it for it in left.questions if it in solved.differ)
    return Checked(left.only(kept), "title" not in faults, tuple(dropped), uncertain)


def _wrong(draft: Draft) -> str:
    is_order = draft.type == "order" and not code_knows(draft.subject)
    return _WRONG_ORDER if is_order else _WRONG[draft.type]


def _needs_its_title(pair: Pair, draft: Draft) -> bool:
    """Outside Maths every pair does: "hot" goes with "cold" because it says "Opposites"."""
    return not code_knows(draft.subject) or unclear(pair, draft.with_title("")) is not None


async def _read(draft: Draft, about: dict[str, Any], by: Checkers) -> dict[str, str]:
    """What's wrong with the words, by the number of the question"""
    prompt = prompts_for(draft.subject).reasons
    parts = [dict(it) for it in in_parts(with_reasons(draft).items())]

    async def first(part: dict[str, Any]) -> dict[str, str]:
        read = await by.read(prompt, about | {"questions": part})
        return faults_in(read, part, draft.subject)

    async def second(part: dict[str, Any]) -> dict[str, str]:
        if not by.read_too:
            return {}
        try:
            found = faults_in(
                await by.read_too(prompt, about | {"questions": part}), part, draft.subject
            )
        except NoAnswerError:
            return {}
        return {it: fault for it, fault in found.items() if fault != NOT_CHECKED}

    faults = await by.at_once(*(first(it) for it in parts), *(second(it) for it in parts))
    return dict(ChainMap(*faults))


def _at_first_sight(question: Question, draft: Draft) -> str | None:
    if false := false_reason(question, draft.subject):
        return _FALSE[false]
    if why := cannot_be_known(question, draft):
        return _UNCLEAR[why]
    if isinstance(question, SortItem):
        name = next(it.label for it in draft.groups if it.id == question.group)
        if _says(name, question.text, draft):
            return "the text has the name of its nest in it, so it gives the answer away"
    if isinstance(question, QuickItem) and says_its_answer(question, draft.subject):
        return _SAYS_IT
    if has_a_brand(_all_words(question, draft)):
        return _A_BRAND
    if draft.subject == "science" and is_dangerous(_all_words(question, draft)):
        return _HURTS
    if isinstance(question, OrderItem) and _SAME_BOTTOM.search(question.why):
        bottoms = {below for card in question.cards for below in _BOTTOM.findall(card)}
        if len(bottoms) > 1:
            return "the bottom numbers aren't the same: write first what each fraction is worth"
    return None


def _all_words(question: Question, draft: Draft) -> list[str]:
    """What it says, where it belongs, and why"""
    nest = [it.label for it in draft.groups if getattr(question, "group", None) == it.id]
    return [*texts_of(question), *nest, question.why]


def _too_large(draft: Draft, about: dict[str, Any]) -> list[tuple[str, Question]]:
    """Only in Maths. Elsewhere 1066 is a year, and a whale weighs 30,000 kg."""
    if not code_knows(draft.subject):
        return []
    year, goals = about["year"], {it["code"]: it["words"] for it in about["goals"]}
    return [
        (_TOO_LARGE.format(most=most, year=year), it)
        for it in draft.questions
        if (most := goes_above(it, year, goals))
    ]


def _too_early(draft: Draft, about: dict[str, Any]) -> list[tuple[str, Question]]:
    """In English, words in capitals are what it's about, such as a sign in a story."""
    if not is_about_facts(draft.subject):
        return []
    words = {it.id: too_late(texts_of(it), about) for it in draft.questions}
    return [(_TOO_LATE.format(word=words[it.id]), it) for it in draft.questions if words[it.id]]


def _says(name: str, text: str, draft: Draft) -> bool:
    """Whether a child can read there where it goes, such as "quarter past 2" to "Quarter past"."""
    if not re.search("[^\\W\\d]", name):
        return False
    if code_knows(draft.subject):
        return bool(re.search(rf"(?<!\w){re.escape(name)}(?!\w)", text, re.IGNORECASE))
    # "I saw __ dog in a box" goes to "a", and the other "a" doesn't tell. Nor does "it's" for "s".
    around = r"[\w'\u2019-]"
    is_there = re.search(rf"(?<!{around}){re.escape(name)}(?!{around})", text, re.IGNORECASE)
    return bool(is_there and not _EMPTY.search(text))


def _too_many_guesses(draft: Draft) -> tuple[Question, ...]:
    """Yes-or-no questions, for example. One in four of what the game will have is enough."""
    guesses = [it for it in draft.questions if isinstance(it, QuickItem) and len(it.choices) == 2]
    return tuple(guesses[min(len(draft.questions), MOST_QUESTIONS) // 4 :])


def _put_right(question: Question, draft: Draft) -> Question:
    """Cards in a wrong order can stay, if code knows the right one.

    And a question that would say its own answer is read aloud in another way.
    """
    if isinstance(question, OrderItem):
        return in_the_right_order(question, draft.subject)
    if isinstance(question, QuickItem):
        say = instead_of_the_answer(question.ask, question.choices[question.answer])
        return question.model_copy(update={"say": say}) if say else question
    return question


def with_reasons(draft: Draft, whole: Draft | None = None) -> dict[str, Any]:
    """`whole` is the game, if `draft` is only a part of it."""
    shown = {}
    for number, it in enumerate(draft.questions, 1):
        asked, _, right = puzzle(it, whole or draft, Random(number))  # noqa: S311 - only mixes the choices
        words: dict[str, Any] = {"question": asked, "right": right, "reason": it.why}
        if isinstance(it, SpotItem):
            words = {"question": it.ask, "lines": it.lines, "the wrong line": right[0]}
            words |= {"put right": it.fix, "reason": it.why}
        if isinstance(it, QuickItem):
            words |= {"choices": it.choices}
        if it.say:
            words |= {"read aloud": it.say}
        shown[str(number)] = words
    return shown


def faults_in(read: Answer, sent: Collection[str], subject: Subject) -> dict[str, str]:
    """What's wrong, by the number of the question or "title".

    Silence proves nothing. So a question it skipped has a fault too, and if we can't tell which
    question a fault is about, it's no answer at all.
    """
    steps, said = read.said.get("steps"), read.said.get("faults")
    # In Science it also says if a child who tries it at home could get hurt (`safe_to_try.py`).
    hurts = read.said.get("hurts") if subject == "science" else {}
    if not isinstance(steps, dict) or not isinstance(said, dict) or not isinstance(hurts, dict):
        raise NoAnswerError("it didn't say what it did, or if there are faults", read.tokens)
    done = {number for place in steps for number in _NUMBER.findall(place)}
    faults = {number: NOT_CHECKED for number in sent if number not in done}
    hurt = {it: f"dangerous: {how}" for it, how in hurts.items() if _is_yes(how)}
    for place, fault in (*said.items(), *hurt.items()):
        places = ["title"] if place.strip().casefold() == "title" else _NUMBER.findall(place)
        if not places or not {*places} <= {*sent, "title"}:
            raise NoAnswerError("it found a fault, but not in a question we sent", read.tokens)
        faults |= dict.fromkeys(places, str(fault))
    return faults


def _is_yes(how: object) -> bool:
    """ "2": "no" isn't what we asked for, but it's clear."""
    return str(how).strip(" .").casefold() not in {"", "no", "none", "nothing", "safe", "false"}
