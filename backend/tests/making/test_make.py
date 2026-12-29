"""Writing a game and checking it, with a stand-in for the AI (GAME-4)."""

import json
from collections import Counter
from collections.abc import Callable
from dataclasses import replace
from random import Random
from typing import Any, Literal

import pytest

from app.games.content import MatchContent, SortContent, questions
from app.making.drafts import signs
from app.making.ilmu import Answer, NoAnswerError
from app.making.make import CHECKERS, WRITER, GameMaker
from app.making.parts import Failed, GameType, Goal, Made, Refused, Wish

TABLES = Goal("3Ni.07", "Know the times tables", "Whole numbers")
ROUND = Goal("3Np.05", "Round to the nearest 10", "Rounding")

type Reply = dict[str, Any] | Exception


def a_wish(type_: GameType | None = "quick", goals: tuple[Goal, ...] = (TABLES,)) -> Wish:
    return Wish(3, "maths", "medium", type_, goals, "Only the 6 times table, please")


def times(a: int, b: int, **changes: Any) -> dict[str, Any]:
    right = a * b
    question = {
        "ask": f"{a} × {b}",
        "right": str(right),
        "wrong": [str(right + a), str(right - 1)],
        "why": f"{a} × {b} = {right}.",
        "goal": "3Ni.07",
    }
    return question | changes


GOOD = [times(a, b) for a in (6, 7, 8) for b in range(2, 12)]


def a_quick(asked: list[dict[str, Any]]) -> dict[str, Any]:
    return {"type": "quick", "title": "Run home", "questions": asked}


class FakeAi:
    """Gives these replies in turn: the writer's, the blind solver's, and about the reasons."""

    def __init__(
        self,
        *written: Reply,
        solve: Callable[[dict[str, Any]], Reply] | None = None,
        faults: Reply | Callable[[dict[str, Any]], Reply] | None = None,
        silent: tuple[str, ...] = (),
    ) -> None:
        self.silent = silent
        self.written = list(written)
        self.solve = solve or (lambda _: NoAnswerError("nobody should ask"))
        self.faults = faults if faults is not None else {"faults": {}}
        """If it has faults and no steps, it says that it went through every question."""
        self.asked: list[tuple[str, dict[str, Any]]] = []

    @property
    def briefs(self) -> list[dict[str, Any]]:
        """What the writer got, each time"""
        return [it for _, it in self.asked if "parent_wrote" in it]

    @property
    def checked(self) -> list[dict[str, Any]]:
        return [it for _, it in self.asked if "parent_wrote" not in it]

    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        sent = json.loads(user)
        self.asked.append((model, sent))
        if model in self.silent:
            raise NoAnswerError("late", 10)
        if "practice games" in system:
            reply = self.written.pop(0) if self.written else NoAnswerError("no more")
        else:
            reply = self.solve(sent) if "Nobody tells you" in system else self._read(sent)
        if isinstance(reply, Exception):
            raise reply
        return Answer(reply, 100)

    def _read(self, sent: dict[str, Any]) -> Reply:
        faults = self.faults(sent) if callable(self.faults) else self.faults
        if isinstance(faults, Exception) or "faults" not in faults:
            return faults
        return {"steps": dict.fromkeys(sent["questions"], "I did it.")} | faults


def fault_in(*numbers: str, fault: str = "untrue: something") -> Callable[[dict[str, Any]], Reply]:
    """The questions come in parts, and each reply is only about its own."""
    return lambda sent: {"faults": {it: fault for it in numbers if it in sent["questions"]}}


async def make(ai: FakeAi, wish: Wish | None = None) -> tuple[Made | Refused | Failed, list[str]]:
    steps: list[str] = []

    async def now(step: Literal["writing", "checking"]) -> None:
        steps.append(step)

    result = await GameMaker(ai, rng=Random(5))(wish or a_wish(), now)  # noqa: S311
    return result, steps


async def test_a_good_game_is_made_in_one_go() -> None:
    result, steps = await make(FakeAi(a_quick(GOOD[:26])))
    assert isinstance(result, Made)
    assert steps == ["writing", "checking"]
    assert result.title == "Run home"
    asked = questions(result.content)
    assert len(asked) == 12
    assert {it.goal for it in asked} == {"3Ni.07"}
    assert len({it.id for it in asked}) == 12
    assert result.used.tokens == 300
    assert result.used.prompt_version
    assert result.used.models == (WRITER, *CHECKERS)


async def test_the_right_answer_is_in_different_places() -> None:
    result, _ = await make(FakeAi(a_quick(GOOD[:26])))
    assert isinstance(result, Made)
    assert {it.answer for it in questions(result.content)} == {0, 1, 2}  # type: ignore[union-attr]


@pytest.mark.parametrize(
    "bad",
    [
        pytest.param(times(5, 6, right="31"), id="a wrong answer"),
        pytest.param(times(5, 6, wrong=["30.0", "35"]), id="two right answers"),
        pytest.param(
            times(5, 6, why="5 × 5 = 26, and 5 more is 30."), id="a wrong sum in the reason"
        ),
        pytest.param(times(5, 6, right=""), id="an answer that's missing"),
        pytest.param(times(5, 6, wrong=["30"]), id="the right answer among the wrong ones"),
        pytest.param(times(5, 6, ask="5 × 6 " * 20), id="too long"),
        pytest.param({"ask": "5 × 6"}, id="half a question"),
        pytest.param("5 × 6 = 30", id="no question at all"),
        pytest.param(GOOD[0], id="the same question again"),
    ],
)
async def test_a_bad_question_never_comes_through(bad: Any) -> None:
    # It comes first, so it would be there if it were good.
    result, steps = await make(FakeAi(a_quick([bad, *GOOD[:12]])))
    assert isinstance(result, Made)
    asked = [it.ask for it in questions(result.content)]  # type: ignore[union-attr]
    assert sorted(asked) == sorted(it["ask"] for it in GOOD[:12])
    assert steps == ["writing", "checking"]


async def test_what_is_missing_is_asked_for_once_more() -> None:
    ai = FakeAi(a_quick(GOOD[:8]), a_quick([*GOOD[4:8], *GOOD[8:17]]))
    result, steps = await make(ai)
    assert isinstance(result, Made)
    assert steps == ["writing", "checking", "writing", "checking"]
    assert len(questions(result.content)) == 12
    second = ai.briefs[1]
    assert "6 × 2" in str(second["already_have"])
    # Up to twelve, and five to spare
    assert [it["questions"] for it in ai.briefs] == [17, 9]


async def test_the_second_round_hears_what_was_wrong() -> None:
    wrong = [times(5, n, right="1") for n in range(2, 6)]
    ai = FakeAi(a_quick([*GOOD[:8], *wrong]), a_quick(GOOD[8:20]), faults=fault_in("1", fault="x"))
    await make(ai)
    mistakes = ai.briefs[1]["mistakes"]
    assert any("5 × 2" in it and "right" in it for it in mistakes)
    assert any("6 × 2" in it and it.endswith("x") for it in mistakes)
    assert "mistakes" not in ai.briefs[0]


async def test_nests_that_do_not_work_are_not_kept_for_the_second_round() -> None:
    both = [{"text": str(6 * n), "group": "Multiples of 3", "why": "Look."} for n in range(1, 20)]
    first = {"type": "sort", "title": "A", "groups": ["Multiples of 3", "Multiples of 2"]}
    second = {
        "type": "sort",
        "title": "B",
        "groups": ["Rounds to 20", "Rounds to 30", "Rounds to 40"],
        "questions": [it for it in SORTED if it["group"] != "Rounds to 50"][:26],
    }
    ai = FakeAi(first | {"questions": both}, second)
    result, _ = await make(ai, a_wish("sort", (ROUND,)))
    assert isinstance(result, Made)
    assert "groups" not in ai.briefs[1]
    assert result.title == "B"


TEN_NESTS = {
    "type": "sort",
    "title": "Rounding",
    "groups": [f"Rounds to {n}0" for n in range(1, 11)],
    "questions": [{"text": "12", "group": "Rounds to 10", "why": "It's near.", "goal": "3Np.05"}],
}


@pytest.mark.parametrize(
    "said",
    [
        pytest.param(TEN_NESTS, id="ten nests"),
        pytest.param(TEN_NESTS | {"groups": ["Even", "Odd"]}, id="no question that fits"),
    ],
)
async def test_the_writer_hears_that_nothing_could_be_used(said: dict[str, Any]) -> None:
    """The AI made ten nests, three times in a row, because it never heard why not."""
    ai = FakeAi(said, said)
    await make(ai, a_wish("sort", (ROUND,)))
    first, second, *_ = ai.briefs
    assert "mistakes" not in first
    assert any("2 to 4 nests" in it for it in second["mistakes"])


async def test_after_three_rounds_it_stops() -> None:
    # For "pairs that make 10" there aren't ten different pairs, however often we ask.
    few = [a_quick(GOOD[n : n + 3]) for n in (0, 3, 6)]
    result, steps = await make(FakeAi(*few, a_quick(GOOD[15:30])))
    assert isinstance(result, Refused)
    assert "another kind of game" in result.problem
    assert result.used.tokens == 600
    assert steps.count("writing") == 3


async def test_the_third_round_can_save_it() -> None:
    result, _ = await make(FakeAi(a_quick(GOOD[:3]), a_quick(GOOD[3:6]), a_quick(GOOD[6:20])))
    assert isinstance(result, Made)


@pytest.mark.parametrize(("each", "rounds"), [(29.0, 3), (31.0, 2), (61.0, 2)])
async def test_no_third_round_when_it_is_late(each: float, rounds: int) -> None:
    """A parent waits for this. The second one always comes."""
    ai = FakeAi(*(a_quick(GOOD[n : n + 3]) for n in (0, 3, 6)))
    steps: list[str] = []

    async def now(step: str) -> None:
        steps.append(step)

    maker = GameMaker(ai, rng=Random(5), clock=lambda: each * steps.count("checking"))  # noqa: S311
    assert isinstance(await maker(a_wish(), now), Refused)
    assert steps.count("writing") == rounds


async def test_if_we_chose_the_type_the_second_round_is_another_one() -> None:
    pairs = [{"left": str(n), "right": str(10 - n), "why": "10."} for n in range(4)]
    said = {"type": "match", "title": "Pairs", "questions": pairs}
    ai = FakeAi(said, a_quick(GOOD[:26]))
    result, _ = await make(ai, a_wish(None))
    assert isinstance(result, Made)
    assert result.content.type == "quick"
    assert "match" not in ai.briefs[1]["questions"]
    assert "already_have" not in ai.briefs[1]


async def test_a_writer_that_does_not_answer_gets_one_more_chance() -> None:
    result, _ = await make(FakeAi(NoAnswerError("late", tokens=50), a_quick(GOOD[:26])))
    assert isinstance(result, Made)
    assert result.used.tokens == 350


@pytest.mark.parametrize(
    "said", [{}, {"type": "quick"}, {"type": "chess", "questions": []}, {"questions": "none"}]
)
async def test_an_answer_of_another_shape_is_only_a_failed_try(said: dict[str, Any]) -> None:
    result, _ = await make(FakeAi(said, said))
    assert isinstance(result, Failed)


WORDY = [
    {
        "ask": f"A hen lays {n} eggs a day. How many in 6 days?",
        "right": str(6 * n),
        "wrong": [str(6 * n + 6), str(6 * n - 1)],
        "why": f"6 × {n} = {6 * n}.",
        "goal": "3Ni.07",
    }
    for n in range(2, 28)
]


def solved(
    sent: dict[str, Any], change: Callable[[str, list[str]], list[str]] | None = None
) -> Reply:
    """The right letters for `WORDY`, unless changed."""
    replies: dict[str, Any] = {}
    for number, it in sent["questions"].items():
        right = str(6 * int(it["ask"].split()[3]))
        letters = [letter for letter, text in it["choices"].items() if text == right]
        replies[number] = {"right": change(it["ask"], letters) if change else letters}
    return replies


async def test_what_code_cannot_read_is_answered_blind() -> None:
    seen: list[dict[str, Any]] = []

    def solve(sent: dict[str, Any]) -> Reply:
        seen.append(sent)
        return solved(sent)

    result, _ = await make(FakeAi(a_quick(WORDY), solve=solve))
    assert isinstance(result, Made)
    # It isn't told which answer the writer thinks is right.
    assert "right" not in json.dumps(seen[0])
    assert "why" not in json.dumps(seen[0])


@pytest.mark.parametrize("said", [[], ["A", "B"], ["Z"], "A and B", None])
async def test_a_question_the_blind_solver_answers_differently_is_dropped(said: Any) -> None:
    def change(ask: str, letters: list[str]) -> list[str]:
        return said if " 7 eggs" in ask else letters

    result, _ = await make(FakeAi(a_quick(WORDY), solve=lambda sent: solved(sent, change)))
    assert isinstance(result, Made)
    assert " 7 eggs" not in result.content.model_dump_json()


async def test_without_the_blind_solver_nothing_unproven_comes_through() -> None:
    ai = FakeAi(a_quick(WORDY), a_quick(WORDY), solve=lambda _: NoAnswerError("late"))
    result, _ = await make(ai)
    assert isinstance(result, Failed)


async def test_a_question_with_a_fault_in_its_words_is_dropped() -> None:
    ai = FakeAi(a_quick(GOOD[:26]), faults=fault_in("1"))
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert '"6 × 2"' not in result.content.model_dump_json()


async def test_without_a_check_of_the_words_nothing_comes_through() -> None:
    result, _ = await make(FakeAi(a_quick(GOOD), a_quick(GOOD), faults=NoAnswerError("late")))
    assert isinstance(result, Failed)
    result, _ = await make(FakeAi(a_quick(GOOD), a_quick(GOOD), faults={"all": "fine"}))
    assert isinstance(result, Failed)


async def test_a_question_the_checker_skipped_is_dropped() -> None:
    def read(sent: dict[str, Any]) -> Reply:
        steps = {it: "I did it." for it in sent["questions"] if it != "3"}
        return {"steps": steps, "faults": {}}

    result, _ = await make(FakeAi(a_quick(GOOD[:26]), faults=read))
    assert isinstance(result, Made)
    assert '"6 × 4"' not in result.content.model_dump_json()


@pytest.mark.parametrize("name", ["1, 2", "1 and 2", "questions 1 and 2"])
async def test_a_fault_counts_however_its_questions_are_named(name: str) -> None:
    def read(sent: dict[str, Any]) -> Reply:
        return {"faults": {name: "untrue: x"} if "1" in sent["questions"] else {}}

    result, _ = await make(FakeAi(a_quick(GOOD[:28]), faults=read))
    assert isinstance(result, Made)
    made = result.content.model_dump_json()
    assert '"6 × 2"' not in made
    assert '"6 × 3"' not in made


@pytest.mark.parametrize("name", ["77", "the last one", ""])
async def test_a_fault_that_nobody_can_place_means_nothing_is_proven(name: str) -> None:
    ai = FakeAi(a_quick(GOOD), a_quick(GOOD), faults={"faults": {name: "untrue: x"}})
    result, _ = await make(ai)
    assert isinstance(result, Failed)


async def test_an_unsuitable_title_becomes_our_own() -> None:
    ai = FakeAi(
        a_quick(GOOD[:26]) | {"title": "Cola time"},
        faults={"faults": {"title": "unsuitable: a brand"}},
    )
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert result.title == "Run home"


@pytest.mark.parametrize(
    ("faults", "title"),
    [({}, "Second try"), ({"title": "unsuitable: a brand"}, "Run home")],
)
async def test_a_title_that_nobody_read_is_never_used(faults: dict[str, str], title: str) -> None:
    """Code dropped all of the first round, so nobody had looked at its title."""
    wrong = [times(a, b, right="1", wrong=["2", "3"]) for a in (6, 7, 8) for b in range(2, 12)]
    first = a_quick(wrong[:26]) | {"title": "Cola time"}
    ai = FakeAi(first, a_quick(GOOD[:26]) | {"title": "Second try"}, faults={"faults": faults})
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert result.title == title


@pytest.mark.parametrize(
    ("written", "shown"),
    [
        ("10% off a £80 bike", "10% off an £80 bike"),
        ("A 8 cm line", "An 8 cm line"),
        ("a 18 kg bag and a 11 kg bag", "an 18 kg bag and an 11 kg bag"),
        ("a £8,500 car", "an £8,500 car"),
        ("a 11,000 m walk", "an 11,000 m walk"),
        ("a £10 toy", "a £10 toy"),
        ("a 110 g egg", "a 110 g egg"),
        ("a 1,800 m walk", "a 1,800 m walk"),
        ("a 180 cm rope", "a 180 cm rope"),
        ("Class 3a 8 times", "Class 3a 8 times"),
        # A letter that stands for a number
        ("If b = 20, what is 30 - b?", "If b = 20, what is 30 − b?"),
        ("What is d - 4 - e?", "What is d − 4 − e?"),
        ("What is 3a - 2 * b?", "What is 3a − 2 × b?"),
        ("Plan b - a trip", "Plan b - a trip"),
        ("cat - dog", "cat - dog"),
        ("a two-digit number", "a two-digit number"),
    ],
)
def test_signs_and_an_eight(written: str, shown: str) -> None:
    assert signs(written) == shown


async def test_signs_become_the_ones_we_read_aloud() -> None:
    minus = [
        {
            "ask": f"{n}-6",
            "right": str(n - 6),
            "wrong": [str(n - 5), str(n - 7)],
            "why": f"{n} - 6 = {n - 6}, and 6*1=6.",
            "goal": "3Ni.07",
        }
        for n in range(20, 46)
    ]
    result, _ = await make(FakeAi(a_quick(minus)))
    assert isinstance(result, Made)
    first = questions(result.content)[0]
    assert first.ask == "20 − 6"  # type: ignore[union-attr]
    assert first.why == "20 − 6 = 14, and 6 × 1 = 6."


SORTED = [
    {"text": str(n), "group": f"Rounds to {(n + 5) // 10 * 10}", "why": "Look at the ones."}
    for n in range(16, 45)
]


async def test_every_nest_has_eggs_though_there_were_too_many() -> None:
    """Writers fill one nest after the other. So without the last eggs a whole nest would go."""
    numbers = range(16, 33)
    eggs = [it for it in SORTED if int(it["text"]) in numbers]
    said = {"type": "sort", "title": "Nests", "groups": ["Rounds to 20", "Rounds to 30"]}
    result, _ = await make(FakeAi(said | {"questions": eggs}), a_wish("sort", (ROUND,)))
    assert isinstance(result, Made)
    assert isinstance(result.content, SortContent)
    assert sorted(Counter(it.group for it in result.content.items).values()) == [6, 6]


async def test_sorting_with_a_number_in_the_wrong_nest() -> None:
    # The real mistake of a real model: halfway goes up.
    wrong = [it | {"group": "Rounds to 20"} if it["text"] == "25" else it for it in SORTED]
    said = {
        "type": "sort",
        "title": "Nests",
        "groups": ["Rounds to 20", "Rounds to 30", "Rounds to 40"],
        "questions": wrong[:13],
    }
    result, _ = await make(FakeAi(said), a_wish("sort", (ROUND,)))
    assert isinstance(result, Made)
    texts = [it.text for it in questions(result.content)]  # type: ignore[union-attr]
    assert "25" not in texts
    assert "24" in texts


def a_match(pairs: list[tuple[str, str]]) -> dict[str, Any]:
    asked = [{"left": left, "right": right, "why": "They go together."} for left, right in pairs]
    return {"type": "match", "title": "Pairs", "questions": asked}


def tables(result: Made | Refused | Failed) -> dict[int, list[tuple[str, str]]]:
    assert isinstance(result, Made)
    assert isinstance(result.content, MatchContent)
    found: dict[int, list[tuple[str, str]]] = {}
    for it in result.content.pairs:
        found.setdefault(it.table, []).append((it.left, it.right))
    return found


HUNDRED = [(str(n), str(100 - n)) for n in range(1, 25)]


async def test_all_pairs_are_on_one_table_if_none_is_in_the_way() -> None:
    result, _ = await make(FakeAi(a_match(HUNDRED[:12])), a_wish("match"))
    assert {n: len(it) for n, it in tables(result).items()} == {1: 12}


async def test_what_fits_two_pairs_is_never_on_one_table() -> None:
    # 3 goes with 97 and with ninety-seven. A child who's right must never be told they're wrong.
    words = [("one", "ninety-nine"), ("two", "ninety-eight"), ("three", "ninety-seven")]
    result, _ = await make(FakeAi(a_match([*HUNDRED[:9], *words])), a_wish("match"))
    found = tables(result)
    # Three are too few for a table, so another pair came along.
    assert {n: len(it) for n, it in found.items()} == {1: 8, 2: 4}
    assert set(words) < set(found[2])
    assert not {("1", "99"), ("2", "98"), ("3", "97")} & set(found[2])


async def test_pairs_that_fit_nowhere_are_left_out() -> None:
    double = [(f"{n} × 2", str(n * 2)) for n in range(6, 14)]
    same = [(f"{n} + {10 - n}", "10") for n in range(1, 9)]
    ai = FakeAi(a_match([*double, *same]), a_match([]))
    result, _ = await make(ai, a_wish("match"))
    found = tables(result)
    assert all(len(it) >= 4 for it in found.values())
    # Each table has only one "10", and the last ones found no others to lie with.
    assert [sum(right == "10" for _, right in it) for it in found.values()] == [1] * len(found)
    assert sum(len(it) for it in found.values()) == 8 + len(found)


async def test_a_number_that_two_names_are_true_of_is_not_on_a_table_with_both() -> None:
    """In QA's game a child was told that 700 isn't divisible by 5. The model that had to say what
    else fits had left it out."""
    divisible = [
        *(("Divisible by 5", str(n)) for n in (15, 35, 55, 85, 95)),
        *(("Divisible by 10", str(n)) for n in (700, 230, 110, 340, 560)),
        *(("Divisible by 2", str(n)) for n in (36, 28, 74, 52, 98)),
    ]

    def only_its_own(sent: dict[str, Any]) -> Reply:
        return {
            n: {
                "right": [
                    key
                    for key, it in sent["choices"].items()
                    if any(
                        asked == f'What goes with "{left}"?' and it == r for left, r in divisible
                    )
                ]
            }
            for n, asked in sent["questions"].items()
        }

    ai = FakeAi(a_match([*HUNDRED[:20], *divisible]), solve=only_its_own)
    result, _ = await make(ai, a_wish("match"))
    found = tables(result)
    assert set(divisible) & {pair for table in found.values() for pair in table}
    for table in found.values():
        for left, right in table:
            if left.startswith("Divisible"):
                by = int(left.split()[-1])
                others = [it for _, it in table if it != right]
                assert not [it for it in others if int(it) % by == 0]


async def test_no_more_than_12_pairs_and_no_table_with_a_few() -> None:
    more = [(f"{n}.0", f"{100 - n}.0") for n in range(1, 6)]
    result, _ = await make(FakeAi(a_match([*HUNDRED[:12], *more])), a_wish("match"))
    assert {n: len(it) for n, it in tables(result).items()} == {1: 7, 2: 5}


async def test_the_title_says_what_the_pairs_make() -> None:
    ai = FakeAi(a_match(HUNDRED[:20]))
    result, _ = await make(ai, a_wish("match"))
    assert isinstance(result, Made)
    assert result.title == "Two that make 100"
    # The one that reads the words has to know it too.
    assert {it["title"] for it in ai.checked} == {result.title}


async def test_pairs_that_need_the_title_go_with_it() -> None:
    """If the title can't be used, the game gets another one, and nothing says 100 any more."""
    sums = [(f"{n} + {n}", str(2 * n)) for n in range(30, 50)]
    ai = FakeAi(
        a_match(HUNDRED[:9]), a_match(sums), faults=lambda sent: {"faults": {"title": "a brand"}}
    )
    result, _ = await make(ai, a_wish("match"))
    assert isinstance(result, Made)
    assert result.title == "Two that belong"
    assert not set(HUNDRED) & {pair for it in tables(result).values() for pair in it}
    assert "title" in ai.briefs[1]["mistakes"][0]


async def test_later_pairs_have_to_fit_the_first_title() -> None:
    sums = [(f"{n} + {n}", str(2 * n)) for n in range(30, 35)]
    more = [(f"{n} + {n}", str(2 * n)) for n in range(40, 50)]
    ai = FakeAi(a_match(sums), a_match(HUNDRED[:10]), a_match(more))
    result, _ = await make(ai, a_wish("match"))
    assert isinstance(result, Made)
    assert result.title == "Pairs"
    assert not set(HUNDRED) & {pair for it in tables(result).values() for pair in it}


async def test_a_gap_that_could_be_anything_is_dropped() -> None:
    sums = [(f"{n} + {n}", str(2 * n)) for n in range(30, 50)]
    ai = FakeAi(a_match([*sums[:11], ("4 + ?", "6"), ("5", "5"), ("4 + ? = 11", "7")]))
    result, _ = await make(ai, a_wish("match"))
    found = {pair for it in tables(result).values() for pair in it}
    assert found == {*sums[:11], ("4 + ? = 11", "7")}


async def test_a_question_with_such_a_gap_is_dropped_too() -> None:
    gap = {"ask": "4 + ?", "right": "6", "wrong": ["5", "7"], "why": "4 and 6 make 10."}

    def solve(sent: dict[str, Any]) -> Reply:
        (asked,) = sent["questions"].values()
        return {"1": {"right": [key for key, it in asked["choices"].items() if it == "6"]}}

    ai = FakeAi(a_quick([gap, *GOOD[:24]]), solve=solve)
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert "4 + ?" not in {it.ask for it in questions(result.content)}  # type: ignore[union-attr]


async def test_the_blind_solver_says_what_else_fits() -> None:
    shapes = [(f"shape {n}", f"{n} sides") for n in range(1, 11)]
    twins = [("shape 3", "three sides"), ("shape 4", "four sides")]

    def solve(sent: dict[str, Any]) -> Reply:
        words = {"three sides": "3 sides", "four sides": "4 sides"}
        said = {}
        for n, it in sent["questions"].items():
            wanted = it.split()[-1].strip('"?') + " sides"
            right = [
                key for key, text in sent["choices"].items() if words.get(text, text) == wanted
            ]
            said[n] = {"right": right}
        return said

    ai = FakeAi(a_match([*shapes, *twins]), solve=solve)
    result, _ = await make(ai, a_wish("match"))
    found = tables(result)
    assert sorted(len(it) for it in found.values()) == [4, 8]
    for table in found.values():
        assert not {("shape 3", "3 sides"), ("shape 3", "three sides")} <= set(table)
        assert not {("shape 4", "4 sides"), ("shape 4", "four sides")} <= set(table)


def yes_or_no(n: int) -> dict[str, Any]:
    right, wrong = ("Yes", "No") if n % 5 == 0 else ("No", "Yes")
    return {"ask": f"Is {n} a multiple of 5?", "right": right, "wrong": [wrong], "why": "Count."}


async def test_a_game_is_never_mostly_yes_or_no() -> None:
    """QA got one with nothing else: a child who only guesses gets half of it right."""
    guesses = [yes_or_no(n) for n in range(31, 57)]
    ai = FakeAi(a_quick(guesses), a_quick(GOOD[:24]))
    result, _ = await make(ai)
    assert isinstance(result, Made)
    asked = questions(result.content)
    assert sum(it.ask.startswith("Is ") for it in asked) <= len(asked) / 4  # type: ignore[union-attr]
    assert "half" in ai.briefs[1]["mistakes"][0]


async def test_a_few_yes_or_no_questions_are_fine() -> None:
    result, _ = await make(FakeAi(a_quick([yes_or_no(31), yes_or_no(35), *GOOD[:10]])))
    assert isinstance(result, Made)
    assert len(questions(result.content)) == 12


async def test_large_numbers_are_written_in_one_way() -> None:
    wish = replace(a_wish(), year=4)
    big = times(5, 1000, ask="5 × 1 000", right="5 000", wrong=["500", "50 000"], why="5 000.")
    result, _ = await make(FakeAi(a_quick([big, *GOOD[:23]])), wish)
    assert isinstance(result, Made)
    first = questions(result.content)[0]
    assert first.ask == "5 × 1,000"  # type: ignore[union-attr]
    assert set(first.choices) == {"5,000", "500", "50,000"}  # type: ignore[union-attr]
    big = times(
        3, 500_000, ask="3 × 500 000", right="1 500 000", wrong=["150 000", "1 249 000"], why="Yes."
    )
    result, _ = await make(FakeAi(a_quick([big, *GOOD[:23]])), wish)
    assert isinstance(result, Made)
    first = questions(result.content)[0]
    assert set(first.choices) == {"1,500,000", "150,000", "1,249,000"}  # type: ignore[union-attr]


async def test_a_question_that_says_its_answer_is_left_out() -> None:
    ask = "The clock shows 3 o'clock. What time is it?"
    given = times(3, 1, ask=ask, right="3 o'clock", wrong=["2 o'clock", "4 o'clock"])
    ai = FakeAi(a_quick([given, *GOOD[:9]]), a_quick(GOOD[9:15]))
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert "o'clock" not in result.content.model_dump_json()
    (said,) = ai.briefs[1]["mistakes"]
    assert "says the right answer" in said


async def test_goals_as_nests_are_no_game() -> None:
    """Then a parent who picked three goals got a game in which none of them was practised."""
    clock = Goal("3Gt.01", "Tell the time", "Time")
    asked = [
        {"text": f"5 × {n}", "group": "Fives", "why": "Count.", "goal": "3Ni.07"}
        for n in range(1, 14)
    ] + [
        {"text": f"{n}:00", "group": "O'clock", "why": "Look.", "goal": "3Gt.01"}
        for n in range(1, 13)
    ]
    written = {"type": "sort", "title": "T", "groups": ["Fives", "O'clock"], "questions": asked}
    quick = a_quick([it | {"goal": ("3Ni.07", "3Gt.01")[n % 2]} for n, it in enumerate(GOOD[:26])])
    ai = FakeAi(written, quick)
    result, _ = await make(ai, a_wish(None, (TABLES, clock)))
    assert isinstance(result, Made)
    assert result.content.type == "quick"
    # It never offers sorting again for these goals.
    assert "sort" not in ai.briefs[1]["questions"]


async def test_the_solver_never_gets_the_order_of_the_writer() -> None:
    asked = [
        {"text": f"thing {n}", "group": "A" if n < 13 else "B", "why": "Look."} for n in range(26)
    ]
    written = {"type": "sort", "title": "T", "groups": ["A", "B"], "questions": asked}
    ai = FakeAi(written, solve=lambda _: {})
    await make(ai, a_wish("sort", (ROUND,)))
    sent = [it["questions"].values() for it in ai.checked if "choices" in it]
    order = [int(it.split('"')[1].split()[1]) for part in sent for it in part]
    assert sorted(order) == list(range(26))
    assert order != sorted(order)


async def test_the_second_round_gets_tables_of_its_own() -> None:
    ai = FakeAi(a_match(HUNDRED[:6]), a_match([*HUNDRED[4:6], *HUNDRED[6:12]]))
    result, _ = await make(ai, a_wish("match"))
    assert {n: len(it) for n, it in tables(result).items()} == {1: 6, 2: 6}


async def test_what_is_there_already_is_not_checked_again() -> None:
    ai = FakeAi(a_quick(GOOD[:8]), a_quick(GOOD[8:17]))
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert sum(len(it["questions"]) for it in ai.checked) == 17


async def test_a_game_is_read_in_parts_so_it_goes_faster() -> None:
    ai = FakeAi(a_quick(GOOD[:17]), faults=fault_in("3", "12"))
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert [list(it["questions"]) for it in ai.checked] == [
        [str(n) for n in range(1, 10)],
        [str(n) for n in range(10, 18)],
    ]
    asked = [it.ask for it in questions(result.content)]  # type: ignore[union-attr]
    assert len(asked) == 12
    assert not {GOOD[2]["ask"], GOOD[11]["ask"]} & set(asked)


async def test_if_the_best_checker_is_silent_another_one_checks() -> None:
    ai = FakeAi(a_quick(GOOD[:26]), silent=(CHECKERS[0],))
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert {model for model, it in ai.asked if "parent_wrote" not in it} == set(CHECKERS)
    # Also what the silent one cost.
    assert result.used.tokens == 100 + 2 * (10 + 100)


async def test_with_nobody_to_check_it_there_is_no_game() -> None:
    result, _ = await make(FakeAi(a_quick(GOOD[:26]), a_quick(GOOD[:26]), silent=CHECKERS))
    assert isinstance(result, Failed)


@pytest.mark.parametrize(
    ("cards", "why", "stays"),
    [
        (["1/4", "1/2", "3/4"], "All the bottom numbers are 4. Look at the top numbers.", False),
        (["1/4", "1/2", "3/4"], "The bottom number is the same. 1 is the smallest.", False),
        (["1/4", "1/2", "3/4"], "1/2 is the same as 2/4. Now compare the top numbers.", True),
        (["1/5", "2/5", "4/5"], "The bottom number is the same. 1 is the smallest.", True),
        (["0.1", "1/5", "0.4"], "Make the bottom numbers the same: 1/10, 2/10 and 4/10.", True),
    ],
)
async def test_a_reason_that_says_the_bottom_numbers_are_the_same(
    cards: list[str], why: str, stays: bool
) -> None:
    """The writer said it again and again, and the other model often believed it."""
    asked = [
        {"ask": "Smallest first", "cards": [f"{n}/9", f"{n + 1}/9", f"{n + 2}/9"], "why": "Look."}
        for n in range(1, 13)
    ]
    first = {"ask": "Smallest first", "cards": cards, "why": why}
    ai = FakeAi({"type": "order", "title": "T", "questions": [first, *asked]})
    result, _ = await make(ai, a_wish("order", (ROUND,)))
    assert isinstance(result, Made)
    assert (why in {it.why for it in questions(result.content)}) == stays


async def test_an_egg_with_the_name_of_its_nest_on_it() -> None:
    clock = [
        {"text": f"{word} {n}", "group": group, "why": "Look."}
        for n in range(1, 13)
        for word, group in (("quarter past", "Quarter past"), ("15 minutes to", "Quarter to"))
    ]
    said = {"type": "sort", "title": "T", "groups": ["Quarter past", "Quarter to"]}

    def solve(sent: dict[str, Any]) -> Reply:
        letter = {text: key for key, text in sent["choices"].items()}
        return {
            n: {"right": [letter["Quarter to" if "to" in it else "Quarter past"]]}
            for n, it in sent["questions"].items()
        }

    ai = FakeAi(said | {"questions": clock}, solve=solve)
    await make(ai, a_wish("sort", (ROUND,)))
    # Twelve are left, but all for one nest. So that's not a game yet.
    assert len(ai.briefs[1]["already_have"]) == 12
    assert any("quarter past 1" in it and "gives" in it for it in ai.briefs[1]["mistakes"])


async def test_a_game_that_nobody_has_to_think_for() -> None:
    """Then the nests themselves were a bad idea, so the next round gets new ones."""
    tables = [
        {"text": f"{a} × {b}", "group": f"{a} times table", "why": f"{a} × {b} = {a * b}."}
        for b in range(1, 13)
        for a in (4, 9)
    ]
    first = {"type": "sort", "title": "A", "groups": ["4 times table", "9 times table"]}
    second = {"type": "sort", "title": "B", "groups": ["Rounds to 30", "Rounds to 40"]}
    better = [it for it in SORTED if it["group"] in second["groups"]]
    ai = FakeAi(first | {"questions": tables}, second | {"questions": better})
    await make(ai, a_wish("sort", (ROUND,)))
    assert "groups" not in ai.briefs[1]
    assert all("can be read off" in it for it in ai.briefs[1]["mistakes"])


async def test_a_question_does_not_say_its_own_answer() -> None:
    words = {12: "twelve", 13: "thirteen", 20: "twenty"}
    named = [
        times(1, n, ask=f"Which word is {n}?", right=word, wrong=["two", "three"], why="Look.")
        for n, word in words.items()
    ]

    def solve(sent: dict[str, Any]) -> Reply:
        right = {
            it: [key for key, word in q["choices"].items() if word in words.values()]
            for it, q in sent["questions"].items()
        }
        return {it: {"right": keys} for it, keys in right.items()}

    result, _ = await make(FakeAi(a_quick([*named, *GOOD[:24]]), solve=solve))
    assert isinstance(result, Made)
    said = {it.ask: it.say for it in questions(result.content)}  # type: ignore[union-attr]
    assert said["Which word is 12?"] == "Which word is this?"
    assert said["6 × 2"] is None


async def test_finding_the_slip_when_the_slip_is_true() -> None:
    lines = [
        {
            "ask": "Which one is wrong?",
            "true": [f"6 × {n} = {6 * n}"],
            "slip": f"7 × {n} = {7 * n + 1}",
            "fix": f"7 × {n} = {7 * n}",
            "why": f"7 × {n} = {7 * n}.",
        }
        for n in range(2, 16)
    ]
    lines[3] = lines[3] | {"slip": "7 × 5 = 35", "fix": "7 × 5 = 36"}
    said = {"type": "spot", "title": "Slips", "questions": lines}
    result, _ = await make(FakeAi(said), a_wish("spot"))
    assert isinstance(result, Made)
    assert "7 × 5" not in result.content.model_dump_json()


async def test_cards_in_the_wrong_order() -> None:
    cards = [
        {"ask": "Smallest first", "cards": [f"1/{n + 2}", f"1/{n + 1}", f"1/{n}"], "why": "Look."}
        for n in range(2, 15)
    ]
    # Code knows the right order, so this one can stay. The next one has two that are the same.
    cards[2] = {"ask": "Biggest first", "cards": ["7/10", "7/8", "7/12"], "why": "Look."}
    cards[3] = {"ask": "Biggest first", "cards": ["1/2", "2/4", "1/3"], "why": "Look."}
    said = {"type": "order", "title": "Rows", "questions": cards}
    result, _ = await make(FakeAi(said), a_wish("order"))
    assert isinstance(result, Made)
    asked = questions(result.content)
    assert ("7/8", "7/10", "7/12") in [it.cards for it in asked]  # type: ignore[union-attr]
    assert "2/4" not in result.content.model_dump_json()


async def test_with_more_goals_each_question_says_which() -> None:
    lost = times(9, 9, goal="9Xx.99")
    rounding = [it | {"goal": "3Np.05"} for it in GOOD[:8]]
    ai = FakeAi(a_quick([*rounding, *GOOD[8:25], lost]))
    result, _ = await make(ai, a_wish("quick", (TABLES, ROUND)))
    assert isinstance(result, Made)
    assert "9 × 9" not in result.content.model_dump_json()


async def test_the_writer_picks_the_type_if_the_parent_did_not() -> None:
    ai = FakeAi(a_quick(GOOD[:26]))
    result, _ = await make(ai, a_wish(None))
    assert isinstance(result, Made)
    assert result.content.type == "quick"


async def test_another_type_than_the_parent_chose_is_a_failed_try() -> None:
    result, _ = await make(FakeAi(a_quick(GOOD), a_quick(GOOD)), a_wish("spot"))
    assert isinstance(result, Failed)


async def test_the_prompt_goes_to_the_writer_as_a_quoted_wish_only() -> None:
    ai = FakeAi(a_quick(GOOD[:26]))
    await make(ai)
    sent = ai.briefs[0]
    assert sent["parent_wrote"] == "Only the 6 times table, please"
    assert len(ai.briefs) == 1


@pytest.mark.parametrize("title", ["", "  ", "Run\nhome", "Run\u200bhome", "A" * 41, 7, None])
async def test_a_title_we_cannot_use_becomes_our_own(title: Any) -> None:
    result, _ = await make(FakeAi(a_quick(GOOD[:26]) | {"title": title}))
    assert isinstance(result, Made)
    assert result.title in ("Run home", "7")


async def test_a_number_without_quotes_is_the_same_as_with_them() -> None:
    rounding = [
        {"text": n, "group": (n + 5) // 10 * 10, "why": "Look at the ones.", "goal": "3Np.05"}
        for n in range(15, 45)
        if n % 10
    ]
    said = {"type": "sort", "title": "Nests", "groups": [20, 30, 40], "questions": rounding}

    def solve(sent: dict[str, Any]) -> Reply:
        labels = {label: letter for letter, label in sent["choices"].items()}
        texts = {n: int(asked.split('"')[1]) for n, asked in sent["questions"].items()}
        return {n: {"right": [labels[str((it + 5) // 10 * 10)]]} for n, it in texts.items()}

    result, _ = await make(FakeAi(said, solve=solve), a_wish("sort", (ROUND,)))
    assert isinstance(result, Made)


async def test_a_nest_that_makes_no_sense_costs_one_question_not_the_game() -> None:
    odd = [
        {"text": f"{n}", "group": "Odd" if n % 2 else "Even", "why": "Look at the ones."}
        for n in range(30, 60)
    ]
    odd[0]["group"] = ["Even"]  # type: ignore[assignment]
    said = {"type": "sort", "title": "Nests", "groups": ["Odd", "Even"], "questions": odd}
    result, _ = await make(FakeAi(said), a_wish("sort", (ROUND,)))
    assert isinstance(result, Made)


async def test_too_little_for_any_game_is_said_without_talking_about_a_kind() -> None:
    few = a_quick(GOOD[:3])
    chosen, _ = await make(FakeAi(few, few, few), a_wish("quick"))
    ours, _ = await make(FakeAi(few, few, few), a_wish(None))
    assert isinstance(chosen, Refused)
    assert isinstance(ours, Refused)
    assert "kind of game" in chosen.problem
    assert "kind of game" not in ours.problem
