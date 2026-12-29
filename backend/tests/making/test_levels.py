"""A game about facts gets harder with its level, and code looks if it does (MAKE-4)."""

from dataclasses import replace
from random import Random
from typing import Any

import pytest

from app.games.content import QuickItem
from app.games.samples import Level
from app.making.drafts import Draft, read_draft
from app.making.kinds import KINDS, kinds_for
from app.making.levels import too_easy
from app.making.make import GameMaker
from app.making.parts import Goal, Made, Wish
from app.values import Subject
from tests.making.test_two_checkers import KEY, NOUNS, PLURALS, QUESTIONS, TwoModels

THINGS = ["rabbit", "dandelion", "mouse", "owl", "rose", "fern"]
FACTS: tuple[Subject, ...] = ("science", "computing", "humanities")
EATS = Goal("3Be.01", "Know what eats what", "Food")


def quiz(
    why: str, ask: str = "Who is {}?", choices: tuple[str, ...] = ("New{}", "B", "C")
) -> Draft:
    """ "{}" is the thing itself. The first choice is right."""
    written = {
        "type": "quick",
        "title": "Run home",
        "questions": [
            {
                "ask": ask.format(it),
                "right": choices[0].format(it),
                "wrong": [other.format(it) for other in choices[1:]],
                "why": why.format(it),
                "goal": EATS.code,
            }
            for it in THINGS
        ],
    }
    draft = read_draft(written, "quick", [EATS.code], Random(1), "science")  # noqa: S311
    assert draft
    assert len(draft.questions) == len(THINGS)
    return draft


def found(
    draft: Draft, level: Level = "medium", subject: Subject = "science"
) -> list[tuple[str, str]]:
    wish = Wish(3, subject, level, None, (EATS,), "")
    return [(why, it.ask) for why, it in too_easy(draft, wish, ()) if isinstance(it, QuickItem)]


@pytest.mark.parametrize("subject", FACTS)
@pytest.mark.parametrize("level", ["medium", "advanced"])
def test_the_same_reason_a_third_time_is_the_same_question_again(
    subject: Subject, level: Level
) -> None:
    """A real one: "A plant makes its own food, so it is a producer" stood in it six times."""
    out = found(quiz("A plant makes its own food."), level, subject)
    assert [ask for _, ask in out] == [f"Who is {it}?" for it in THINGS[2:]]
    assert "the same reason" in out[0][0]


def test_only_another_name_in_it_is_no_other_reason() -> None:
    assert len(found(quiz("The {} makes its own food in its leaves."))) == len(THINGS) - 2


def test_one_other_word_is_no_other_reason() -> None:
    """Real ones: five of eleven said that something eats something "to get energy"."""
    eaten = iter(["grass", "seeds", "flies", "leaves", "worms", "fish"])
    same = quiz("It is a consumer because it eats ??? to get energy.")
    questions = [
        it.model_copy(update={"why": it.why.replace("???", next(eaten))}) for it in same.questions
    ]
    assert len(found(replace(same, questions=tuple(questions)))) == len(THINGS) - 2


def test_reasons_that_differ_are_fine() -> None:
    assert found(quiz("It lives in {}land.")) == []


@pytest.mark.parametrize(
    ("level", "subject"),
    [("easy", "english"), ("medium", "english"), ("advanced", "maths")],
)
def test_that_is_fine_where_a_rule_is_practised(level: Level, subject: Subject) -> None:
    """ "Add an s" is the reason every time in a game about more than one."""
    assert found(quiz("A plant makes its own food."), level, subject) == []
    assert (
        found(quiz("In {}land.", "A {} flashes. What?", ("A flash", "B", "C")), level, subject)
        == []
    )


def test_working_something_out_has_its_own_numbers() -> None:
    """ "Add 2 to 6, that's 8" and "Add 2 to 5, that's 7" are two questions."""
    assert found(quiz("It goes 2, 4, 6.")) == []


@pytest.mark.parametrize(
    ("ask", "right", "wrong", "says_it"),
    [
        ("The {} beeps a warning sound. What does it give?", "A warning sound", "A picture", True),
        ("A light on the {} flashes. What is it?", "A flashing light", "A song", True),
        ("Which of them eats the other, a {} or a fox?", "A fox", "A {}", False),
        ("The {} records how warm it is. What does it record?", "A temperature", "A smell", False),
        (
            "The {} gets a radio signal. What kind of wave is it?",
            "A radio wave",
            "A water wave",
            True,
        ),
        ("The {} has 3 lives, loses 1 and gets 1. How many?", "3 lives", "5", False),
    ],
)
def test_a_question_that_says_its_answer_asks_nothing(
    ask: str, right: str, wrong: str, says_it: bool
) -> None:
    out = found(
        quiz("In {}land.", ask, (right, wrong, "A sound wave" if "wave" in wrong else "Nothing"))
    )
    assert [("says its own answer" in why) for why, _ in out].count(True) == says_it * len(THINGS)


def test_the_same_answer_a_fourth_time_lets_nobody_think() -> None:
    """In a real one "a consumer" was right in nine of twelve."""
    out = found(quiz("It lives in {}land.", choices=("A consumer", "A plant", "The Sun")))
    assert [ask for _, ask in out] == [f"Who is {it}?" for it in THINGS[3:]]
    assert "the same right answer" in out[0][0]
    assert found(quiz("It lives in {}land.", choices=("3", "4", "5"))) == []


@pytest.mark.parametrize("subject", FACTS)
@pytest.mark.parametrize("level", ["medium", "advanced"])
def test_above_easy_we_do_not_offer_to_sort_facts(subject: Subject, level: Level) -> None:
    """Of six such games, four asked for the same two or three facts again and again."""
    assert not {"sort", "match"} & {*kinds_for(subject, level)}
    assert {"order", "quick"} <= {*kinds_for(subject, level)}
    # Who asks for it in their own words gets it.
    for prompt in ("Sort animals by what they eat", "Two nests: hot and cold"):
        assert "sort" in kinds_for(subject, level, prompt)
        assert "match" not in kinds_for(subject, level, prompt)
    assert "match" in kinds_for(subject, level, "Match each animal with its food")
    assert "sort" not in kinds_for(subject, level, "All sorts of honest animals")
    assert kinds_for(subject, "easy") == KINDS[subject]
    assert kinds_for("maths", level) == KINDS["maths"]
    assert kinds_for("english", level) == KINDS["english"]


def test_there_is_always_another_kind_to_go_on_with(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setitem(KINDS, "science", ("sort", "match"))
    assert kinds_for("science", "medium") == ("sort", "match")


async def test_the_writer_is_not_offered_it() -> None:
    ai = TwoModels(KEY, [{}] * 6)

    async def now(_: Any) -> None: ...

    wish = Wish(3, "science", "medium", None, (EATS,), "")
    await GameMaker(ai, rng=Random(5))(wish, now)  # noqa: S311
    await GameMaker(ai, rng=Random(5))(replace(wish, type="sort"), now)  # noqa: S311
    offered = [it["questions"] for it in ai.briefs]
    assert "quick" in offered[0]
    assert "sort" not in offered[0]
    assert isinstance(offered[-1], int)


async def test_what_we_have_counts_too_and_the_writer_hears_it() -> None:
    """In the next round, too: with two of them in the game, a third one can't come in."""
    same = [it | {"why": "Many need an s."} for it in QUESTIONS]
    other = [
        it | {"why": f"It works as in {n}land."} for it, n in zip(QUESTIONS, NOUNS, strict=True)
    ]
    first = {"type": "quick", "title": "Run", "questions": [*same[:8], *other[8:14]]}
    second = {"type": "quick", "title": "Run", "questions": [*same[14:17], *other[17:]]}
    ai = TwoModels(KEY, [first, second])

    async def now(_: Any) -> None: ...

    wish = Wish(3, "science", "medium", "quick", (PLURALS,), "")
    result = await GameMaker(ai, rng=Random(5))(wish, now)  # noqa: S311
    assert isinstance(result, Made)
    assert [it.why for it in result.content.items].count("Many need an s.") == 2  # type: ignore[union-attr]
    assert any("the same reason" in it for it in ai.briefs[1]["mistakes"])


@pytest.mark.parametrize(("level", "is_made"), [("easy", True), ("medium", False)])
async def test_an_easy_game_about_one_small_thing_is_made_all_the_same(
    level: Level, is_made: bool
) -> None:
    """A real one about the Sun in the middle was refused: there's only one thing to say of it.

    So for Easy we ask for others once, and then take what's alike. Harder ones stay as they are.
    """
    same = [it | {"why": "Many need an s."} for it in QUESTIONS]
    ai = TwoModels(
        KEY,
        [
            {"type": "quick", "title": "Run", "questions": same[:12]},
            {"type": "quick", "title": "Run", "questions": same[8:]},
            {"type": "quick", "title": "Run", "questions": same[8:]},
        ],
    )

    async def now(_: Any) -> None: ...

    wish = Wish(3, "science", level, "quick", (PLURALS,), "")
    result = await GameMaker(ai, rng=Random(5))(wish, now)  # noqa: S311
    assert isinstance(result, Made) == is_made
    assert any("the same reason" in it for it in ai.briefs[1]["mistakes"])


def test_another_order_is_something_new_each_time() -> None:
    chains = [["grass", "rabbit", "fox"], ["leaf", "snail", "bird"], ["seed", "mouse", "owl"]]
    written = {
        "type": "order",
        "title": "Who eats what?",
        "questions": [
            {"ask": "What eats what?", "cards": it, "why": "A plant starts.", "goal": EATS.code}
            for it in chains
        ],
    }
    draft = read_draft(written, "order", [EATS.code], Random(1), "science")  # noqa: S311
    assert draft
    assert len(draft.questions) == 3
    assert not too_easy(draft, Wish(3, "science", "medium", "order", (EATS,), ""), ())


def test_easy_may_repeat_itself_a_little() -> None:
    """ "A tablet is a device that can join a network" stood six times in a real one."""
    assert len(found(quiz("It can join a network."), "easy")) == 2
    says_it = quiz("In {}land.", "A {} flashes. What does it do?", ("It flashes", "It eats", "It"))
    assert not any("says its own answer" in why for why, _ in found(says_it, "easy"))


def test_the_longest_answer_is_not_always_the_right_one() -> None:
    """In a real one it was, in twelve of twelve."""
    long = quiz("It lives in {}land.", choices=("It lives in the {} house", "A bin", "The Sun"))
    wish = Wish(3, "science", "easy", None, (EATS,), "")
    out = too_easy(long, wish, long.questions)
    assert [why for why, _ in out] == [out[0][0]] * len(THINGS)
    assert "the longest" in out[0][0]
    assert too_easy(long, wish, ()) == ()


def ifs(*starts: int) -> Draft:
    written = {
        "type": "quick",
        "title": "Run home",
        "questions": [
            {
                "ask": f"Start with {it}. IF it is more than 50, take 9 away. ELSE add 9.",
                "right": str(it - 9 if it > 50 else it + 9),
                "wrong": [str(it), "50"],
                "why": f"Look at {it} first.",
                "goal": EATS.code,
            }
            for it in starts
        ],
    }
    draft = read_draft(written, "quick", [EATS.code], Random(1), "computing")  # noqa: S311
    assert draft
    assert len(draft.questions) == len(starts)
    return draft


@pytest.mark.parametrize(
    ("starts", "too_many"),
    [
        ((60, 61, 62, 63, 64, 65, 66, 67, 10), 1),
        ((10, 11, 12, 13, 14, 15, 16), 2),
        ((60, 61, 62, 63, 64, 65, 66, 10, 11, 12), 0),
        ((60, 61, 62, 63, 64), 0),
    ],
)
def test_an_if_is_true_now_and_false_then(starts: tuple[int, ...], too_many: int) -> None:
    """In a real one it was true in 11 of 12, so nobody had to look at it."""
    wish = Wish(5, "computing", "medium", None, (EATS,), "")
    out = too_easy(ifs(*starts), wish, ())
    assert len(out) == too_many
    assert all("the IF has the same result" in why for why, _ in out)
    # What's in the game already counts too.
    assert not too_easy(ifs(60), wish, ifs(10, 11, 12, 13, 14, 15).questions)
    assert too_easy(ifs(16), wish, ifs(10, 11, 12, 13, 14).questions)


def steps(*chains: tuple[str, ...]) -> Draft:
    written = {
        "type": "order",
        "title": "Growing up",
        "questions": [
            {"ask": f"Put the {len(it)} steps in order", "cards": [*it], "why": "It grows."}
            | {"goal": EATS.code}
            for it in chains
        ],
    }
    draft = read_draft(written, "order", [EATS.code], Random(1), "science")  # noqa: S311
    assert draft
    assert len(draft.questions) == len(chains)
    return draft


@pytest.mark.parametrize("level", ["easy", "medium", "advanced"])
def test_a_piece_of_an_order_is_not_a_new_one(level: Level) -> None:
    """In a real one there were four life cycles, and eight pieces of the same four."""
    frog = ("Egg", "Tadpole", "Froglet", "Adult frog")
    wish = Wish(3, "science", level, "order", (EATS,), "")
    bird = ("Egg", "Chick", "Bird")
    out = too_easy(steps(frog, frog[1:], bird, frog[:3]), wish, ())
    assert [it.cards for _, it in out] == [frog[1:], frog[:3]]  # type: ignore[union-attr]
    assert "a piece of" in out[0][0]
    # Also when the long one comes after the short one, or in a later round.
    assert len(too_easy(steps(frog), wish, steps(frog[1:]).questions)) == 1


@pytest.mark.parametrize(("level", "too_many"), [("easy", 0), ("medium", 2), ("advanced", 4)])
def test_what_something_is_called_is_not_hard(level: Level, too_many: int) -> None:
    """An Advanced one about the water cycle asked for a name in every third question."""
    asked = iter(["What is a {} called?", "What's the name of a {}?", "What do we call a {}?"] * 2)
    names = quiz("It lives in {}land.")
    questions = tuple(
        it.model_copy(update={"ask": next(asked).format(name)})
        for it, name in zip(names.questions, THINGS, strict=True)
    )
    out = found(replace(names, questions=questions), level)
    assert len(out) == too_many
    assert all("what something is called" in why for why, _ in out)


@pytest.mark.parametrize(("level", "too_many"), [("easy", 0), ("medium", 0), ("advanced", 2)])
def test_advanced_is_not_one_look_after_another(level: Level, too_many: int) -> None:
    """ "Which one is a consumer?" stood five times in an Advanced game: a lion, a frog, a bee."""
    looks = quiz("It lives in {}land.", ask="Which one is {}?")
    assert len(looks.questions) == 6
    out = found(looks, level)
    assert len(out) == too_many
    assert all("one look" in why for why, _ in out)
    two = "Which one lives near a {} and breathes air?"
    assert not found(quiz("It lives in {}land.", ask=two), level)


@pytest.mark.parametrize(("level", "too_many"), [("easy", 2), ("medium", 4), ("advanced", 4)])
def test_the_same_question_with_other_choices_is_the_same_question(
    level: Level, too_many: int
) -> None:
    same = quiz("It lives in {}land.")
    questions = tuple(it.model_copy(update={"ask": "Which one eats?"}) for it in same.questions)
    out = found(replace(same, questions=questions), level)
    assert len(out) == too_many
    assert all("the same words" in why for why, _ in out)
