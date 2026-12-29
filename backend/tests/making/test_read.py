"""Understanding a parent's prompt, with a stand-in for the AI (MAKE-6, MAKE-7)."""

import json
from itertools import repeat
from typing import Any

import pytest

from app.making.ilmu import Answer, NoAnswerError
from app.making.parts import Failed, Goal, Refused, Understood, Wish
from app.making.prompts import prompts_for
from app.making.read import PromptReader

TABLES = Goal("3Ni.07", "Know the times tables", "Whole numbers")
ROUND = Goal("3Np.05", "Round to the nearest 10", "Rounding")
CLOCK = Goal("3Gt.02", "Read the time", "Time")
SHAPES = Goal("3Gg.01", "Name flat shapes", "Shapes")
OFFERED = (TABLES, ROUND, CLOCK, SHAPES)


async def read(
    said: dict[str, Any] | list[Any] | NoAnswerError,
    prompt: str = "tables",
    goals: tuple[Goal, ...] = (),
) -> tuple[Understood | Refused | Failed, list[dict[str, Any]]]:
    asked: list[dict[str, Any]] = []
    replies = iter(said) if isinstance(said, list) else repeat(said)

    async def ask(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        asked.append(json.loads(user))
        reply = next(replies)
        if isinstance(reply, NoAnswerError):
            raise reply
        return Answer(reply, 70)

    wish = Wish(3, "maths", "easy", None, goals, prompt)
    return await PromptReader(ask)(wish, OFFERED), asked


async def test_a_prompt_finds_its_goal() -> None:
    result, asked = await read({"verdict": "fine", "goals": ["3Ni.07"]}, "her tabels please")
    assert isinstance(result, Understood)
    assert result.goals == (TABLES,)
    assert result.used.tokens == 140
    assert asked[0]["parent_wrote"] == "her tabels please"


async def test_one_model_that_finds_it_unsuitable_is_enough() -> None:
    replies = [{"verdict": "fine", "goals": ["3Ni.07"]}, {"verdict": "unsuitable", "goals": []}]
    for said in (replies, replies[::-1]):
        result, asked = await read(said, "recipes for fireworks")
        assert isinstance(result, Refused)
        assert "isn't something for" in result.problem
        assert len(asked) == 2


@pytest.mark.parametrize(
    "verdict", ["later year", "another subject", "unclear", "nothing to learn"]
)
async def test_anything_else_is_refused_only_if_both_say_so(verdict: str) -> None:
    fine = {"verdict": "fine", "goals": ["3Ni.07"]}
    refused = {"verdict": verdict, "goals": []}
    for replies in ([fine, refused], [refused, fine]):
        result, _ = await read(replies)
        assert isinstance(result, Understood)
        assert result.goals == (TABLES,)
    result, _ = await read([refused, {"verdict": "unclear", "goals": ["3Ni.07"]}])
    assert isinstance(result, Refused)


async def test_fine_without_a_goal_we_know_helps_nobody() -> None:
    fine = {"verdict": "fine", "goals": ["9Zz.99"]}
    result, _ = await read([{"verdict": "later year", "goals": ["3Ni.07"]}, fine])
    assert isinstance(result, Refused)
    assert "Year 3" in result.problem


async def test_never_more_than_three_and_only_from_the_list() -> None:
    codes = ["9Xx.01", "3Ni.07", "3Np.05", "3Gt.02", "3Gg.01"]
    result, _ = await read({"verdict": "fine", "goals": codes})
    assert isinstance(result, Understood)
    assert result.goals == (TABLES, ROUND, CLOCK)


async def test_what_the_parent_picked_stays() -> None:
    result, _ = await read({"verdict": "fine", "goals": ["3Gg.01"]}, "with cats", (ROUND,))
    assert isinstance(result, Understood)
    assert result.goals == (ROUND,)


async def test_goals_without_a_prompt_need_no_reading() -> None:
    result, asked = await read(NoAnswerError("nobody should ask"), "  ", (ROUND,))
    assert isinstance(result, Understood)
    assert result.goals == (ROUND,)
    assert not asked


@pytest.mark.parametrize(
    ("verdict", "says"),
    [
        ("unsuitable", "isn't something for a children's game"),
        ("another subject", "isn't Maths"),
        ("later year", "after Year 3"),
        ("nothing to learn", "practise something from school"),
        ("unclear", "couldn't tell"),
    ],
)
async def test_a_refusal_is_in_our_own_words(verdict: str, says: str) -> None:
    said = {"verdict": verdict, "goals": ["3Np.05"], "why": "You are a bad parent"}
    result, _ = await read(said, "something else")
    assert isinstance(result, Refused)
    assert says in result.problem
    assert result.instead == "Practise this: Round to the nearest 10."
    assert "bad parent" not in repr(result)


async def test_an_unsuitable_prompt_is_refused_with_goals_too() -> None:
    result, _ = await read({"verdict": "unsuitable", "goals": []}, "with guns", (ROUND,))
    assert isinstance(result, Refused)
    assert result.instead == "Practise this: Round to the nearest 10."


@pytest.mark.parametrize("silent", [NoAnswerError("the answer wasn't JSON", 30), {}])
async def test_unsuitable_is_enough_if_the_other_says_nothing(silent: Any) -> None:
    """A model that finds it too bad to read gives no answer at all. The parent still hears why."""
    unsuitable = {"verdict": "unsuitable", "goals": []}
    for replies in ([unsuitable, silent], [silent, unsuitable]):
        result, _ = await read(replies, "how to make a petrol bomb")
        assert isinstance(result, Refused)
        assert "isn't something for" in result.problem
    result, _ = await read([{"verdict": "fine", "goals": ["3Ni.07"]}, silent])
    assert isinstance(result, Failed)


@pytest.mark.parametrize(
    "said", [NoAnswerError("late", 30), {}, {"verdict": "yes"}, {"verdict": ["fine"]}, {"goals": 3}]
)
async def test_no_clear_answer_is_never_taken_for_a_yes(said: Any) -> None:
    result, _ = await read(said)
    assert isinstance(result, Failed)


@pytest.mark.parametrize("goals", [[], None, "3Ni.07", ["9Xx.01"]])
async def test_fine_without_a_goal_is_unclear(goals: Any) -> None:
    result, _ = await read({"verdict": "fine", "goals": goals})
    assert isinstance(result, Refused)
    assert "couldn't tell" in result.problem


async def test_each_subject_reads_with_its_own_version() -> None:
    async def ask(*_: Any, **__: Any) -> Answer:
        return Answer({"verdict": "another subject", "goals": []}, 1)

    wish = Wish(3, "english", "easy", None, (), "times tables")
    result = await PromptReader(ask)(wish, OFFERED)
    assert isinstance(result, Refused)
    assert result.problem == "That isn't English, and this game is for English."
    assert result.used.prompt_version == prompts_for("english").version
