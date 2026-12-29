"""Makes a game: one model writes it, code and other models check it (GAME-4, D-26)."""

import asyncio
import json
import logging
from collections.abc import Awaitable, Callable, Iterable
from dataclasses import replace
from itertools import chain, zip_longest
from math import ceil
from random import Random, SystemRandom
from time import monotonic
from typing import Any, Literal

from pydantic import ValidationError

from app.games.content import (
    FEWEST_QUESTIONS,
    MOST_QUESTIONS,
    GameContent,
    Pair,
    Question,
    SortItem,
    check_content,
)
from app.games.samples import Level
from app.making.check import Checked, check
from app.making.checkers import CHECKERS, checkers_for, code_knows
from app.making.drafts import WITH_CAPITALS, Draft, read_draft, traces, without_doubles
from app.making.ilmu import Ask, NoAnswerError
from app.making.kinds import KINDS
from app.making.pairs import named
from app.making.parts import Failed, GameType, Goal, Made, Refused, Used, Wish
from app.making.prompts import about_child, prompts_for
from app.making.shares import at_most, fewest_each, missing
from app.making.tables import fair_share, with_tables_after
from app.values import Subject

logger = logging.getLogger(__name__)

__all__ = ["CHECKERS", "WRITER", "GameMaker"]

WRITER = "ilmu-v3.1"

_ROUNDS = 3
# A third round only starts if it can still end in time.
_LAST_ROUND_STARTS_WITHIN = 60.0
_NOT_ENOUGH = (
    "We couldn't find enough good questions for this kind of game. "
    "Pick another kind of game, or let us pick one."
)
_NOT_ENOUGH_OF_ANY_KIND = (
    "We couldn't find enough good questions for this. Say it in other words, or pick another goal."
)
# For when only some of the goals have too few
_NOT_ENOUGH_FOR = (
    "We couldn't find enough good questions for {goals} in this kind of game. "
    "Leave {that} out, or let us pick the kind of game."
)
_NOT_ENOUGH_FOR_IN_ANY_KIND = (
    "We couldn't find enough good questions for {goals} in this game. "
    "Leave {that} out, or make another game for {it}."
)
# Some don't pass the check. A few too many are cheaper than another round.
_SPARE = 5
_MOST_ASKED = 30
_MOST_MISTAKES = 10
_WHOLE_BUILD_SECONDS = 115.0
_WRITER_SECONDS, _CHECKER_SECONDS = 45.0, 35.0
# Outside Maths each has fewer questions at a time, and a second try in still smaller parts. Nearly
# all good answers come within 17 seconds.
_EACH_OF_TWO_SECONDS = 20.0
_WRITER_TOKENS, _CHECKER_TOKENS = 9_000, 8_000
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
_OUR_TITLES = {
    "sort": "Eggs to nests",
    "match": "Two that belong",
    "order": "One after the other",
    "spot": "Find the slip",
    "quick": "Run home",
}

_NOTHING_WE_CAN_USE = (
    "your whole last answer: it doesn't have the shape we asked for. Give every field, and for a "
    "sorting game 2 to 4 nests with different names, each question with one of those names"
)

_LEFT_OUT_BEFORE = (
    "it was left out before because it wasn't clear, so it can't come back, also not with another "
    "answer. Ask about something else"
)
_HAVE_IT = "we have this one already, so it isn't used twice. Ask about something else"
_BAD_IDEA = (
    "careful teachers couldn't agree on half of these, so we used none. The idea itself isn't "
    "clear: ask in another way, about things that are right or wrong without any doubt"
)

_CHOOSE = "the game that suits the goals best"
# Otherwise it's a game for one of them, and the others have no place in it.
_CHOOSE_FOR_MORE = "a game that can practise every one of the goals"
_QUICK_IS_FOR_MORE = ". In `quick`, nearly every goal can be"

type Now = Callable[[Literal["writing", "checking"]], Awaitable[None]]
type Watch = Callable[[str, object], None]


class GameMaker:
    """Safe to use for several games at once."""

    def __init__(
        self,
        ask: Ask,
        *,
        writer: str = WRITER,
        checkers: tuple[str, ...] = CHECKERS,
        rng: Random | None = None,
        watch: Watch | None = None,
        clock: Callable[[], float] = monotonic,
    ) -> None:
        self._ask = ask
        self._writer = writer
        self._checkers = checkers
        self._rng = rng or SystemRandom()
        self._watch = watch or (lambda _, __: None)
        self._clock = clock

    async def __call__(self, wish: Wish, now: Now) -> Made | Refused | Failed:
        version = prompts_for(wish.subject).version
        work = _Work(wish, Used((self._writer, *self._checkers), version))
        started = self._clock()
        try:
            async with asyncio.timeout(_WHOLE_BUILD_SECONDS):
                for n in range(_ROUNDS):
                    if n == _ROUNDS - 1 and self._clock() - started > _LAST_ROUND_STARTS_WITHIN:
                        break
                    await now("writing")
                    draft = await self._write(work)
                    if draft:
                        await now("checking")
                        await self._check(work, draft)
                    if work.is_enough:
                        break
                    work.start_again_if_hopeless()
        except TimeoutError:
            logger.warning("A game took too long, so it's given up")
        content = work.content()
        if content is None:
            return Refused(work.problem, used=work.used) if work.is_poor else Failed(work.used)
        return Made(work.title or _OUR_TITLES[content.type], content, work.used)

    async def _write(self, work: "_Work") -> Draft | None:
        kinds = work.kinds
        prompts = prompts_for(work.wish.subject)
        system = "\n\n".join([prompts.write, *(prompts.kinds[it] for it in kinds)])
        try:
            answer = await self._ask(
                self._writer,
                system,
                _as_json(work.brief(kinds)),
                most_tokens=_WRITER_TOKENS,
                patience=_WRITER_SECONDS,
            )
        except NoAnswerError as error:
            work.pay(error.tokens)
            self._no_answer(work, "The writer", error)
            return None
        work.pay(answer.tokens)
        self._watch("written", answer.said)
        codes = [it.code for it in work.wish.goals]
        draft = read_draft(answer.said, work.type, codes, self._rng, work.wish.subject)
        unread = draft.unread if draft else ()
        if unread:
            self._watch("unread", unread)
        if draft and draft.questions:
            return draft
        work.mistakes = [_NOTHING_WE_CAN_USE, *_one_of_each_first(unread)]
        self._watch("unusable", answer.said)
        return None

    async def _check(self, work: "_Work", draft: Draft) -> None:
        by = checkers_for(
            work.wish.subject,
            self._ask,
            self._checkers,
            most_tokens=_CHECKER_TOKENS,
            patience=patience_for(work.wish.subject),
            pay=work.pay,
        )
        new, again = work.new_in(draft)
        try:
            checked = await check(new, work.about, by, self._rng)
        except NoAnswerError as error:
            work.mistakes = [*_one_of_each_first(draft.unread), *work.mistakes]
            self._no_answer(work, "The checker", error)
            return
        if not code_knows(work.wish.subject):
            checked = work.without_a_bad_idea(checked)
            work.never_again(checked.uncertain)
        work.keep(checked.draft, is_title_fine=checked.is_title_fine)
        dropped = [(_gist(it), why) for why, it in checked.dropped]
        work.mistakes = _one_of_each_first([*dropped, *again, *draft.unread])
        self._watch("dropped", checked.dropped)

    def _no_answer(self, work: "_Work", who: str, error: NoAnswerError) -> None:
        work.is_poor = False
        self._watch("no answer", f"{who}: {error}")
        logger.warning("%s gave no answer: %s", who, error)


class _Work:
    """One game while it's being made."""

    def __init__(self, wish: Wish, used: Used) -> None:
        self.wish = wish
        self.used = used
        self.type: GameType | None = wish.type
        self.is_poor = False
        """The AI answered well, but there aren't enough different questions of this type."""
        self.mistakes: list[str] = []
        self._not_this_one: GameType | None = None
        self.title = ""
        self._kept: Draft | None = None
        self._rounds = 0
        """How many gave us questions of this type"""
        self._never_again: set[object] = set()
        """What somebody wasn't sure of. Asked often enough, they'd say yes one day."""
        self._did_not_work: tuple[Goal, ...] = ()
        """The goals that still have too few, if others have enough"""

    @property
    def about(self) -> dict[str, Any]:
        return about_game(self.wish)

    @property
    def problem(self) -> str:
        """Why there's no game, for the parent."""
        if not self._did_not_work:
            return _NOT_ENOUGH if self.wish.type else _NOT_ENOUGH_OF_ANY_KIND
        why = _NOT_ENOUGH_FOR if self.wish.type else _NOT_ENOUGH_FOR_IN_ANY_KIND
        goals = " and ".join(f'"{it.words}"' for it in self._did_not_work)
        is_one = len(self._did_not_work) == 1
        that, it = ("that goal", "it") if is_one else ("those goals", "them")
        return why.format(goals=goals, that=that, it=it)

    def brief(self, kinds: list[GameType]) -> dict[str, Any]:
        """What the writer gets. The year is the only thing in it about the child (SAFE-4)."""
        levels = _LEVELS if code_knows(self.wish.subject) else _LEVELS_ELSEWHERE
        brief = self.about | {
            "level": levels[self.wish.level],
            "parent_wrote": self.wish.prompt,
        }
        if self.mistakes:
            brief["mistakes"] = self.mistakes[:_MOST_MISTAKES]
        at_least = self._at_least
        if len(kinds) > 1:
            # Each kind with its own number, as the instructions for the writer say
            brief |= {
                "choose": self._how_to_choose,
                "questions": dict.fromkeys(kinds, self._to_ask),
            }
            return brief | ({"at_least": dict.fromkeys(kinds, at_least)} if at_least else {})
        brief["questions"] = self._to_ask
        if at_least:
            brief["at_least"] = at_least
        if self._kept:
            brief["already_have"] = [_gist(it) for it in self._kept.questions]
            if self._kept.groups:
                brief["groups"] = [it.label for it in self._kept.groups]
        return brief

    @property
    def _how_to_choose(self) -> str:
        if len(self.wish.goals) < 2:
            return _CHOOSE
        has_quick = "quick" in KINDS[self.wish.subject]
        return _CHOOSE_FOR_MORE + (_QUICK_IS_FOR_MORE if has_quick else "")

    @property
    def kinds(self) -> list[GameType]:
        """What the writer can choose from. There's always one: each subject has at least two."""
        kinds = [self.type] if self.type else KINDS[self.wish.subject]
        return [it for it in kinds if self.type or it != self._not_this_one]

    def start_again_if_hopeless(self) -> None:
        """If more than half is missing, the idea itself was wrong, such as nests that overlap.

        If we picked the type, it's another one next: "pairs that make 10" are only six.
        """
        if not self._kept:
            return
        has_half = 2 * len(self._kept.questions) >= FEWEST_QUESTIONS
        if has_half and not self._has_goal_without_a_place():
            return
        if not self.wish.type:
            self._not_this_one, self.type, self.mistakes = self._kept.type, None, []
        if not self.wish.type or self._kept.groups:
            self._kept, self._rounds = None, 0

    def _has_goal_without_a_place(self) -> bool:
        """Asked for twice, with some to spare, and it still has too few.

        If the parent picked the type, only one that has none: the nests have no place for it.
        """
        if self._rounds < 2 or not self._kept:
            return False
        have = {it.goal for it in self._kept.questions}
        return any(not self.wish.type or it not in have for it in self._too_few)

    @property
    def _too_few(self) -> dict[str, int]:
        """The goals we promised that still need questions, and how many"""
        return {} if not self._kept or self.wish.found_by_us else self._missing

    @property
    def _missing(self) -> dict[str, int]:
        return missing(self._chosen, [it.code for it in self.wish.goals], self._fewest)

    @property
    def _fewest(self) -> int:
        return fewest_each(FEWEST_QUESTIONS, len(self.wish.goals))

    @property
    def _at_least(self) -> dict[str, int]:
        """What we ask for each goal that has too few, with its part of the spare ones"""
        still = self._missing
        return {code: n + ceil(_SPARE / len(still)) for code, n in still.items()}

    @property
    def _to_ask(self) -> int:
        """Enough for the longest game, and some to spare. The same for every kind of game."""
        have = len(self._kept.questions) if self._kept else 0
        in_all = MOST_QUESTIONS - have + _SPARE
        return min(max(in_all, sum(self._at_least.values())), _MOST_ASKED)

    def pay(self, tokens: int) -> None:
        self.used = replace(self.used, tokens=self.used.tokens + tokens)

    def new_in(self, draft: Draft) -> tuple[Draft, list[tuple[str, str]]]:
        """What isn't there yet, because the rest has been checked already. And what comes back, for
        the writer."""
        have = self._kept.questions if self._kept else ()
        if self._kept and draft.groups != self._kept.groups:
            return draft.only(()), []
        capitals = draft.capitals_count
        gone = [
            it
            for it in draft.questions
            if not self._never_again.isdisjoint(traces(it, capitals_count=capitals))
        ]
        asked = [it for it in draft.questions if it not in gone]
        different = without_doubles((*have, *asked), capitals_count=capitals)
        new = draft.only(different[len(have) :])
        again = [(_gist(it), _LEFT_OUT_BEFORE) for it in gone]
        again += [(_gist(it), _HAVE_IT) for it in asked if it not in new.questions]
        # The game has one title, and some pairs depend on it.
        return new.with_title(self.title) if have and self.title else named(new), again

    def without_a_bad_idea(self, checked: Checked) -> Checked:
        if not checked.is_bad_idea:
            return checked
        rest = checked.draft.questions
        dropped = (*((_BAD_IDEA, it) for it in rest), *checked.dropped)
        uncertain = (*checked.uncertain, *rest)
        return replace(checked, draft=checked.draft.only(()), dropped=dropped, uncertain=uncertain)

    def never_again(self, questions: Iterable[Question]) -> None:
        capitals = self.wish.subject in WITH_CAPITALS
        new = (traces(it, capitals_count=capitals) for it in questions)
        self._never_again = self._never_again.union(*new)

    def keep(self, draft: Draft, *, is_title_fine: bool) -> None:
        if self._kept:
            have = self._kept.questions
            self._kept = self._kept.only((*have, *with_tables_after(have, draft.questions)))
            self.title = self.title or (draft.title if is_title_fine else "")
        else:
            self._kept, self.type = draft, draft.type
            self.title = draft.title if is_title_fine else ""
        self._rounds += 1
        self.is_poor = not self.is_enough
        few = [it for it in self.wish.goals if it.code in self._too_few]
        self._did_not_work = tuple(few) if len(few) < len(self.wish.goals) else ()

    @property
    def is_enough(self) -> bool:
        if not self._kept or self._too_few:
            return False
        nests = {it.group for it in self._chosen if isinstance(it, SortItem)}
        if self._kept.groups and len(nests) < 2:
            return False
        return len(self._kept.questions) >= FEWEST_QUESTIONS

    @property
    def _chosen(self) -> tuple[Question, ...]:
        """What the game gets of all we have. Each goal keeps its share."""
        if not self._kept:
            return ()
        if self._kept.type != "match":
            return at_most(self._kept.questions, MOST_QUESTIONS)
        pairs = [it for it in self._kept.questions if isinstance(it, Pair)]
        return fair_share(pairs, MOST_QUESTIONS, self._fewest)

    def content(self) -> GameContent | None:
        if not self._kept or not self.is_enough:
            return None
        asked = [it.model_copy(update={"id": f"i{n}"}) for n, it in enumerate(self._chosen, 1)]
        raw: dict[str, Any] = {"type": self._kept.type}
        raw["pairs" if self._kept.type == "match" else "items"] = [it.model_dump() for it in asked]
        if self._kept.groups:
            used = {getattr(it, "group", None) for it in asked}
            raw["groups"] = [it.model_dump() for it in self._kept.groups if it.id in used]
        try:
            return check_content(raw)
        except ValidationError as error:
            kinds = ", ".join({it["type"] for it in error.errors()})
            logger.warning("A checked game doesn't fit its shape: %s", kinds)
            return None


def about_game(wish: Wish) -> dict[str, Any]:
    """What everyone hears who writes the words of a game or reads them. The year is the only thing
    in it about the child (SAFE-4)."""
    goals = [{"code": it.code, "words": it.words} for it in wish.goals]
    later = {"not_yet": [*wish.not_yet]} if wish.not_yet else {}
    return about_child(wish.year, wish.subject) | {"goals": goals} | later


def patience_for(subject: Subject) -> float:
    """How long a checker may think, in seconds"""
    return _CHECKER_SECONDS if code_knows(subject) else _EACH_OF_TWO_SECONDS


def _one_of_each_first(mistakes: Iterable[tuple[str, str]]) -> list[str]:
    """What it was, and why. The writer hears only some, so not ten times the same."""
    kinds: dict[str, list[str]] = {}
    for what, why in mistakes:
        # "Untrue: 7 + 5 is 12" and "untrue: 3 + 3 is 6" are of one kind.
        kinds.setdefault(why.partition(":")[0], []).append(f"{what}: {why}")
    in_turn = chain.from_iterable(zip_longest(*kinds.values()))
    return [it for it in in_turn if it]


def _gist(question: Question) -> str:
    shown = question.model_dump(
        exclude={"id", "why", "say", "goal", "wrong", "answer", "fix", "table"}
    )
    return " | ".join(str(it) if isinstance(it, str) else ", ".join(it) for it in shown.values())


def _as_json(about: dict[str, Any]) -> str:
    return json.dumps(about, ensure_ascii=False)
