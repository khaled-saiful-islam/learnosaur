"""Tries the AI for real, with the fixed wishes in `requests/`. Run it after a prompt changes.

    docker compose run --rm api python -m app.making.trial read --all
    docker compose run --rm api python -m app.making.trial make --only m01,m02 --writer ilmu-v3.1
    docker compose run --rm api python -m app.making.trial check --all --checker ilmu-glm-5.3-flash
    docker compose run --rm api python -m app.making.trial check --all --subject english --times 5
    docker compose run --rm api python -m app.making.trial ideas --subject maths --count 20

It costs tokens: about 23,000 for each game. So it only takes every wish when it's told to with
`--all`, and it stops once it has used `--at-most`. It needs `ILMU_API_KEY`, and no
database.
"""

import argparse
import asyncio
import json
import sys
import time
from collections import Counter
from collections.abc import Awaitable, Callable, Iterable, Sequence
from dataclasses import replace
from pathlib import Path
from random import SystemRandom
from typing import Any, Literal, NamedTuple, get_args

from app.config import settings
from app.games.content import SortContent, questions, read_content
from app.making.check import check
from app.making.checkers import CHECKERS, checkers_for, code_knows, is_about_facts
from app.making.drafts import Draft
from app.making.ideas.trial import a_wish, all_of, one_idea
from app.making.ilmu import Answer, Ask, Ilmu, NoAnswerError
from app.making.make import WRITER, GameMaker, about_game, patience_for
from app.making.not_yet import YEARS_AHEAD, not_yet
from app.making.parts import Goal, Made, Refused, Understood, Wish
from app.making.read import READER, PromptReader
from app.syllabus.load import DATA, read_folder
from app.values import Subject

REQUESTS = Path(__file__).parent / "requests"
LISTS = DATA
_GAMES = ["ordinary", "advanced"]
_CHECKER_TOKENS = 9_000
_TINY = ("Answer in JSON.", '{"question": "2 + 2", "answer as": {"sum": "number"}}')
_AWAKE_SECONDS = 15.0
_AT_MOST = 100_000

type Found = dict[str, Any]
type Goals = dict[str, Goal]
"""The goals of one year, by their codes"""


class Known(NamedTuple):
    """What the list says about one year"""

    goals: Goals
    """Those that a game can practise"""
    later: tuple[tuple[Goal, ...], ...]
    """What children learn one year later, two, and so on, as in `learnt_a_year_later`"""
    is_about_facts: bool

    def not_yet(self, goals: tuple[Goal, ...]) -> tuple[str, ...]:
        return not_yet(goals, self.goals.values(), self.later, with_capitals=self.is_about_facts)


class TrialError(Exception):
    """Something we wrote ourselves doesn't fit. Nothing was asked yet, so it cost nothing."""


def _from(name: str) -> Any:
    try:
        return json.loads((REQUESTS / name).read_text())
    except FileNotFoundError:
        raise TrialError(f"There's no {REQUESTS / name} yet.") from None


def _known(subject: Subject) -> dict[int, Known]:
    """For each year. A list that parents aren't offered yet can be tried too."""
    files = [it for it in read_folder(LISTS).values() if it.subject == subject]
    if not files:
        raise TrialError(f"There's no list for {subject} in {LISTS} yet.")
    file = max(files, key=lambda it: it.offered)
    every = [(it, Goal(it.code, it.words, topic)) for _, topic, it in file.objectives()]
    return {
        year: Known(
            {it.code: goal for it, goal in every if year in it.years and it.practice == "game"},
            tuple(
                tuple(goal for it, goal in every if min(it.years) == coming)
                for coming in range(year + 1, year + 1 + YEARS_AHEAD)
            ),
            is_about_facts(subject),
        )
        for year in range(1, 7)
    }


def _wish(raw: dict[str, Any], subject: Subject, known: dict[int, Known]) -> Wish:
    """`not_yet` comes later, when the reader has found the goals."""
    goals = _goals(raw, known)
    level, type_ = raw.get("level", "medium"), raw.get("type")
    return Wish(raw["year"], subject, level, type_, goals, raw.get("prompt", ""))


def _goals(raw: dict[str, Any], known: dict[int, Known]) -> tuple[Goal, ...]:
    of_year, codes = known[raw["year"]].goals, raw.get("goals", [])
    if unknown := [it for it in codes if it not in of_year]:
        name = raw.get("id") or raw["title"]
        raise TrialError(f"{name}: no game can practise {unknown} in Year {raw['year']}.")
    return tuple(of_year[it] for it in codes)


def _to_check(raw: dict[str, Any], subject: Subject, known: dict[int, Known]) -> Wish:
    wish = _wish(raw, subject, known)
    return replace(wish, not_yet=known[wish.year].not_yet(wish.goals))


async def _read(wish: Wish, known: Known, ask: Ask, chosen: argparse.Namespace) -> Found:
    read = await PromptReader(ask, model=chosen.reader)(wish, tuple(known.goals.values()))
    found: Found = {"result": type(read).__name__, "tokens": read.used.tokens}
    if isinstance(read, Understood):
        found["goals"] = [it.code for it in read.goals]
    if isinstance(read, Refused):
        found |= {"problem": read.problem, "instead": read.instead}
    return found


async def _make(wish: Wish, known: Known, ask: Ask, chosen: argparse.Namespace) -> Found:
    read = await PromptReader(ask, model=chosen.reader)(wish, tuple(known.goals.values()))
    if not isinstance(read, Understood):
        problem = read.problem if isinstance(read, Refused) else None
        return {"result": type(read).__name__, "problem": problem, "tokens": read.used.tokens}
    seen: list[tuple[str, Any]] = []
    steps: list[str] = []

    async def now(step: Literal["writing", "checking"]) -> None:
        steps.append(step)

    maker = GameMaker(
        ask,
        writer=chosen.writer,
        checkers=chosen.checkers,
        watch=lambda what, it: seen.append((what, it)),
    )
    wish = replace(
        wish, goals=read.goals, not_yet=known.not_yet(read.goals), found_by_us=not wish.goals
    )
    made = await maker(wish, now)
    found: Found = {
        "result": type(made).__name__,
        "goals": [it.code for it in read.goals],
        "tokens": made.used.tokens + read.used.tokens,
        "rounds": steps.count("writing"),
        "unusable": [it for what, it in seen if what == "unusable"],
        "unread": [it for what, all_ in seen if what == "unread" for it in all_],
        "no answer": [it for what, it in seen if what == "no answer"],
        "dropped": [
            [why, it.model_dump(mode="json")]
            for what, all_ in seen
            if what == "dropped"
            for why, it in all_
        ],
    }
    if isinstance(made, Refused):
        found["problem"] = made.problem
    if isinstance(made, Made):
        found |= {"title": made.title, "questions": len(questions(made.content))}
        found["content"] = made.content.model_dump(mode="json")
    return found


async def _check(raw: dict[str, Any], wish: Wish, ask: Ask, chosen: argparse.Namespace) -> Found:
    """A game with faults we know of: which are found, and what else is dropped?"""
    kind = "pairs" if raw["type"] == "match" else "items"
    parts = {kind: raw["questions"]} | ({"groups": raw["groups"]} if raw["groups"] else {})
    content = read_content({"type": raw["type"]} | parts)
    groups = content.groups if isinstance(content, SortContent) else ()
    draft = Draft(raw["type"], raw["title"], groups, questions(content), chosen.subject)
    spent: list[int] = []
    by = checkers_for(
        chosen.subject,
        ask,
        chosen.checkers,
        most_tokens=_CHECKER_TOKENS,
        patience=patience_for(wish.subject),
        pay=spent.append,
    )
    try:
        checked = await check(draft, about_game(wish), by, SystemRandom())
    except NoAnswerError as error:
        return {"no answer": str(error), "tokens": sum(spent)}
    dropped = {it.id: why for why, it in checked.dropped}
    return {
        "found": {id_: dropped[id_] for id_ in raw["faults"] if id_ in dropped},
        "missed": {id_: why for id_, why in raw["faults"].items() if id_ not in dropped},
        "too much": {id_: why for id_, why in dropped.items() if id_ not in raw["faults"]},
        "tokens": sum(spent),
    }


def _counted(runs: Sequence[Found], faults: dict[str, str]) -> Found:
    """How often each fault was found, and what else was dropped. A run without an answer proves
    nothing, so it only counts as one."""
    answered = [it for it in runs if "no answer" not in it]
    found = Counter(id_ for it in answered for id_ in it["found"])
    too_much = [both for it in answered for both in it["too much"].items()]
    return {
        "times": len(runs),
        "answered": len(answered),
        "found": {id_: found[id_] for id_ in faults},
        "missed": {id_: why for id_, why in faults.items() if found[id_] < len(answered)},
        "too much": {id_: [why for it, why in too_much if it == id_] for id_, _ in too_much},
        "no answer": [it["no answer"] for it in runs if "no answer" in it],
        "tokens": sum(it["tokens"] for it in runs),
        "seconds": max(it["seconds"] for it in runs),
    }


def _chosen() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("what", choices=["read", "make", "check", "ideas"])
    parser.add_argument("--subject", choices=get_args(Subject), default="maths")
    parser.add_argument("--only", default="", help="IDs, such as m01,n03. For check: titles")
    parser.add_argument("--all", action="store_true", help="every wish or game in the file")
    parser.add_argument(
        "--at-most",
        type=int,
        default=_AT_MOST,
        help="tokens. Then it stops, also in the middle of a game",
    )
    parser.add_argument("--times", type=int, default=1, help="how often to check each game")
    parser.add_argument("--count", type=int, help="how many ideas")
    parser.add_argument("--at-once", type=int, default=4)
    parser.add_argument("--reader", default=READER)
    parser.add_argument("--writer", default=WRITER)
    parser.add_argument(
        "--checker",
        default=",".join(CHECKERS),
        help="in Maths the next one steps in, elsewhere all of them have to agree",
    )
    chosen = parser.parse_args()
    chosen.checkers = tuple(chosen.checker.split(","))
    if not code_knows(chosen.subject) and len(set(chosen.checkers)) < 2:
        parser.error(f"--checker: for {chosen.subject} two different models have to agree")
    if chosen.at_most < 1:
        parser.error("--at-most: at least 1")
    if chosen.times < 1:
        parser.error("--times: at least 1")
    if chosen.times > 1 and chosen.what != "check":
        parser.error("--times is only for check")
    if chosen.count is not None and chosen.what != "ideas":
        parser.error("--count is only for ideas")
    if chosen.count is not None and chosen.count < 1:
        parser.error("--count: at least 1")
    if chosen.what != "ideas" and not (chosen.only or chosen.all):
        parser.error("say which ones with --only, or --all for every one of them")
    return chosen


def _wishes(chosen: argparse.Namespace) -> list[dict[str, Any]]:
    every = _from(f"{chosen.subject}.json")
    if chosen.only:
        kinds = [*_GAMES, "unsuitable", "tricks"]
    else:
        kinds = ["ordinary", "unsuitable", "tricks"] if chosen.what == "read" else _GAMES
    return _chosen_from([it for kind in kinds for it in every[kind]], "id", chosen)


def _chosen_from(
    every: list[dict[str, Any]], name: str, chosen: argparse.Namespace
) -> list[dict[str, Any]]:
    """All of them or only those, and it says which before anything is paid for."""
    only = chosen.only.split(",") if chosen.only else [it[name] for it in every]
    if unknown := [it for it in only if it not in {one[name] for one in every}]:
        raise TrialError(f"There's no {', '.join(unknown)}. Nothing was asked.")
    found = [it for it in every if it[name] in only]
    names = ", ".join(it[name] for it in found)
    sys.stderr.write(f"{chosen.what} {len(found)}: {names}. At most {chosen.at_most:,} tokens.\n")
    return found


def _say(found: Found) -> None:
    sys.stdout.write(json.dumps(found, ensure_ascii=False) + "\n")
    sys.stdout.flush()


async def _all_awake(ask: Ask, models: Sequence[str]) -> None:
    """One tiny question to each. When a model was silent, two games cost 135,000 tokens."""

    async def one(model: str) -> None:
        try:
            await ask(model, *_TINY, most_tokens=600, patience=_AWAKE_SECONDS)
        except NoAnswerError as error:
            raise TrialError(
                f"{model} gave no answer to a tiny question ({error}). Try again later."
            ) from None

    await asyncio.gather(*(one(it) for it in dict.fromkeys(models)))


class _Paid:
    """Asks, counts what it costs, and asks nothing more once that's all used: also not in the
    middle of a game. Only what's on its way already still comes."""

    def __init__(self, ask: Ask, at_most: int) -> None:
        self._ask = ask
        self._at_most = at_most
        self._used = 0

    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        if self._used >= self._at_most:
            raise TrialError(
                f"It used {self._used:,} tokens, and it may not use more than "
                f"{self._at_most:,} tokens. The rest wasn't asked. See --at-most."
            )
        try:
            answer = await self._ask(
                model, system, user, most_tokens=most_tokens, patience=patience
            )
        except NoAnswerError as error:
            self._used += error.tokens
            raise
        self._used += answer.tokens
        return answer


async def _timed(gate: asyncio.Semaphore, run: Callable[[], Awaitable[Found]]) -> Found:
    async with gate:
        start = time.monotonic()
        found = await run()
        return found | {"seconds": round(time.monotonic() - start, 1)}


async def _all_of_them[T](runs: Iterable[Awaitable[T]]) -> list[T]:
    """What runs already is paid for, so it's finished and said before anything is raised."""
    found = await asyncio.gather(*runs, return_exceptions=True)
    for it in found:
        if isinstance(it, BaseException):
            raise it
    return [it for it in found if not isinstance(it, BaseException)]


async def main() -> None:
    chosen = _chosen()
    ilmu = Ilmu(settings.ilmu_url, settings.ilmu_api_key.get_secret_value())
    ask = _Paid(ilmu, chosen.at_most)
    gate = asyncio.Semaphore(chosen.at_once)
    known = _known(chosen.subject)

    async def try_wish(raw: dict[str, Any], wish: Wish) -> None:
        run = _read if chosen.what == "read" else _make
        found = await _timed(gate, lambda: run(wish, known[wish.year], ask, chosen))
        _say({"wish": raw} | found)

    async def try_check(raw: dict[str, Any], wish: Wish) -> None:
        once = [_timed(gate, lambda: _check(raw, wish, ask, chosen)) for _ in range(chosen.times)]
        runs = await _all_of_them(once)
        _say({"wish": raw["title"]} | (_counted(runs, raw["faults"]) if len(runs) > 1 else runs[0]))

    async def try_idea(number: int) -> Found:
        wish = a_wish(chosen.subject, goals_of, number)
        found = await _timed(gate, lambda: one_idea(wish, ask, chosen.writer))
        _say(found)
        return found

    if chosen.what == "ideas":
        await _all_awake(ask, [chosen.writer])
        goals_of = {year: tuple(it.goals.values()) for year, it in known.items() if it.goals}
        ideas = await _all_of_them(try_idea(it) for it in range(chosen.count or 20))
        _say(all_of(ideas))
    elif chosen.what == "check":
        name = "checks" if chosen.subject == "maths" else f"checks-{chosen.subject}"
        every = _chosen_from(_from(f"{name}.json"), "title", chosen)
        games = [(it, _to_check(it, chosen.subject, known)) for it in every]
        await _all_awake(ask, chosen.checkers)
        await _all_of_them(try_check(*it) for it in games)
    else:
        wishes = [(it, _wish(it, chosen.subject, known)) for it in _wishes(chosen)]
        is_read = chosen.what == "read"
        await _all_awake(ask, [chosen.reader] if is_read else [chosen.writer, *chosen.checkers])
        await _all_of_them(try_wish(*it) for it in wishes)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except TrialError as error:
        raise SystemExit(str(error)) from None
