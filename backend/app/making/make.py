"""Makes a game: one model writes it, code and another model check it (GAME-4, D-26)."""

import asyncio
import json
import logging
from collections.abc import Awaitable, Callable
from dataclasses import replace
from random import Random, SystemRandom
from time import monotonic
from typing import Any, Literal

from pydantic import ValidationError

from app.games.content import (
    MOST_QUESTIONS,
    GameContent,
    Pair,
    Question,
    check_content,
    least_questions,
)
from app.making.check import check
from app.making.drafts import Draft, read_draft, without_doubles
from app.making.ilmu import Answer, Ask, NoAnswerError, first_answer
from app.making.pairs import named
from app.making.parts import Failed, GameType, Made, Refused, Used, Wish
from app.making.prompts import KINDS, VERSION, WRITE, about_child
from app.making.tables import fair_share, with_tables_after

logger = logging.getLogger(__name__)

WRITER = "ilmu-v3.1"
# In our trial the first found all 26 faults we'd planted, the second about 7 in 10. But it's
# slower, so the second one steps in when it takes too long.
CHECKERS = ("ilmu-glm-5.3", "ilmu-glm-5.3-flash")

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
# Some don't pass the check. A few too many are cheaper than another round.
_SPARE = 5
_MOST_ASKED = 30
_MOST_MISTAKES = 10
_WHOLE_BUILD_SECONDS = 115.0
_WRITER_SECONDS, _CHECKER_SECONDS = 45.0, 35.0
_WRITER_TOKENS, _CHECKER_TOKENS = 9_000, 8_000
_LEVELS = {
    "easy": "Easy: for a child who finds this hard. Only the friendliest numbers of the goal, such "
    "as 10%, 50% and 25% for percentages, or 2, 5 and 10 for times tables. Always one step, and "
    "nothing they'd need paper for.",
    "medium": "Medium: what most children of this year can do. All the usual numbers of the goal, "
    "one step at a time.",
    "advanced": "Advanced: the harder side of this year. At least two of every three questions "
    "take two steps, such as the new price after 15% off, or work backwards, such as ? × 7 = 56. "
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
        work = _Work(wish, Used((self._writer, *self._checkers), VERSION))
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
            why = _NOT_ENOUGH if wish.type else _NOT_ENOUGH_OF_ANY_KIND
            return Refused(why, used=work.used) if work.is_poor else Failed(work.used)
        return Made(work.title or _OUR_TITLES[content.type], content, work.used)

    async def _write(self, work: "_Work") -> Draft | None:
        kinds = work.kinds
        system = "\n\n".join([WRITE, *(KINDS[it] for it in kinds)])
        try:
            answer = await self._ask(
                self._writer,
                system,
                _as_json(work.brief(kinds)),
                most_tokens=_WRITER_TOKENS,
                patience=_WRITER_SECONDS,
            )
        except NoAnswerError as error:
            self._no_answer(work, "The writer", error)
            return None
        work.pay(answer.tokens)
        self._watch("written", answer.said)
        codes = [it.code for it in work.wish.goals]
        draft = read_draft(answer.said, work.type, codes, self._rng)
        if draft and draft.questions:
            return draft
        work.mistakes = [_NOTHING_WE_CAN_USE]
        self._watch("unusable", answer.said)
        return None

    async def _check(self, work: "_Work", draft: Draft) -> None:
        async def ask(system: str, about: dict[str, Any]) -> Answer:
            return await first_answer(
                self._ask,
                self._checkers,
                system,
                _as_json(about),
                most_tokens=_CHECKER_TOKENS,
                patience=_CHECKER_SECONDS,
            )

        try:
            checked = await check(work.new_in(draft), work.about, ask, self._rng)
        except NoAnswerError as error:
            self._no_answer(work, "The checker", error)
            return
        work.pay(checked.tokens)
        work.keep(checked.draft, is_title_fine=checked.is_title_fine)
        work.mistakes = [f"{_gist(it)}: {why}" for why, it in checked.dropped]
        self._watch("dropped", checked.dropped)

    def _no_answer(self, work: "_Work", who: str, error: NoAnswerError) -> None:
        work.pay(error.tokens)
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

    @property
    def about(self) -> dict[str, Any]:
        goals = [{"code": it.code, "words": it.words} for it in self.wish.goals]
        return about_child(self.wish.year, self.wish.subject) | {"goals": goals}

    def brief(self, kinds: list[GameType]) -> dict[str, Any]:
        """What the writer gets. The year is the only thing in it about the child (SAFE-4)."""
        brief = self.about | {
            "level": _LEVELS[self.wish.level],
            "parent_wrote": self.wish.prompt,
        }
        if self.mistakes:
            brief["mistakes"] = self.mistakes[:_MOST_MISTAKES]
        if len(kinds) > 1:
            how_many = {it: self._to_ask(it) for it in kinds}
            return brief | {"choose": "the game that suits the goals best", "questions": how_many}
        brief["questions"] = self._to_ask(kinds[0])
        if self._kept:
            brief["already_have"] = [_gist(it) for it in self._kept.questions]
            if self._kept.groups:
                brief["groups"] = [it.label for it in self._kept.groups]
        return brief

    @property
    def kinds(self) -> list[GameType]:
        return [self.type] if self.type else [it for it in KINDS if it != self._not_this_one]

    def start_again_if_hopeless(self) -> None:
        """If more than half is missing, the idea itself was wrong, such as nests that overlap.

        If we picked the type, it's another one next: "pairs that make 10" are only six.
        """
        if not self._kept:
            return
        if 2 * len(self._kept.questions) >= least_questions(self._kept.type, self.wish.year):
            return
        if not self.wish.type:
            self._not_this_one, self.type, self.mistakes = self._kept.type, None, []
        if not self.wish.type or self._kept.groups:
            self._kept = None

    def _to_ask(self, kind: GameType) -> int:
        have = len(self._kept.questions) if self._kept else 0
        return min(least_questions(kind, self.wish.year) - have + _SPARE, _MOST_ASKED)

    def pay(self, tokens: int) -> None:
        self.used = replace(self.used, tokens=self.used.tokens + tokens)

    def new_in(self, draft: Draft) -> Draft:
        """What isn't there yet. The rest has been checked already."""
        have = self._kept.questions if self._kept else ()
        if self._kept and draft.groups != self._kept.groups:
            return draft.only(())
        new = draft.only(without_doubles((*have, *draft.questions))[len(have) :])
        # The game has one title, and some pairs depend on it.
        return new.with_title(self.title) if have and self.title else named(new)

    def keep(self, draft: Draft, *, is_title_fine: bool) -> None:
        if self._kept:
            have = self._kept.questions
            self._kept = self._kept.only((*have, *with_tables_after(have, draft.questions)))
            self.title = self.title or (draft.title if is_title_fine else "")
        else:
            self._kept, self.type = draft, draft.type
            self.title = draft.title if is_title_fine else ""
        self.is_poor = not self.is_enough

    @property
    def is_enough(self) -> bool:
        if not self._kept:
            return False
        return len(self._kept.questions) >= least_questions(self._kept.type, self.wish.year)

    def content(self) -> GameContent | None:
        if not self._kept or not self.is_enough:
            return None
        asked = [
            it.model_copy(update={"id": f"i{n}"})
            for n, it in enumerate(_a_fair_share(self._kept), 1)
        ]
        raw: dict[str, Any] = {"type": self._kept.type}
        raw["pairs" if self._kept.type == "match" else "items"] = [it.model_dump() for it in asked]
        if self._kept.groups:
            used = {getattr(it, "group", None) for it in asked}
            raw["groups"] = [it.model_dump() for it in self._kept.groups if it.id in used]
        try:
            return check_content(raw, self.wish.year)
        except ValidationError as error:
            kinds = ", ".join({it["type"] for it in error.errors()})
            logger.warning("A checked game doesn't fit its shape: %s", kinds)
            return None


def _a_fair_share(draft: Draft) -> tuple[Question, ...]:
    if draft.type == "match":
        return fair_share([it for it in draft.questions if isinstance(it, Pair)], MOST_QUESTIONS)
    return draft.questions[:MOST_QUESTIONS]


def _gist(question: Question) -> str:
    shown = question.model_dump(
        exclude={"id", "why", "say", "goal", "wrong", "answer", "fix", "table"}
    )
    return " | ".join(str(it) if isinstance(it, str) else ", ".join(it) for it in shown.values())


def _as_json(about: dict[str, Any]) -> str:
    return json.dumps(about, ensure_ascii=False)
