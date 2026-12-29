"""What the two models are shown, and how strictly we read their letters (GAME-4)."""

import json
from collections.abc import Callable
from random import Random
from typing import Any

import pytest

from app.games.content import Pair, SpotContent, SpotItem
from app.making.blind import puzzle
from app.making.changed import ChangeChecker
from app.making.check import Checked, check
from app.making.checkers import Checkers
from app.making.drafts import Draft
from app.making.ilmu import Answer
from app.making.parts import Changed
from tests.making.blind import Key, answers, asked_in, choices_of, key_of, say
from tests.making.right_elsewhere import match, order, spot

type Sent = dict[str, Any]
type Change = Callable[[Sent, dict[str, Any]], dict[str, Any]]

SLIPS = spot(
    "english",
    "Which sentence is wrong?",
    ("He goed to school.", "He gone to school.", ["She went home.", "I went out."]),
    ("I seen a bird.", "I saw a bird.", ["I saw a dog.", "We saw a hen."]),
)
OPPOSITES = {"old": "new", "aged": "young", "hot": "cold", "big": "small", "wet": "dry"}


async def checked(
    draft: Draft, key: Key | None = None, first: Change = lambda _, it: it, read: Any = None
) -> Checked:
    """Both know what's right. `first` is what the first one makes of it."""
    known = key or key_of(draft)

    def solver(change: Change) -> Any:
        async def solve(_: str, sent: Sent) -> Answer:
            return Answer(change(sent, answers(sent, known)), 1)

        return solve

    async def reads(_: str, sent: Sent) -> Answer:
        faults = read(sent["questions"]) if read else {}
        return Answer(
            {"steps": dict.fromkeys(sent["questions"], "Read."), "hurts": {}, "faults": faults}, 1
        )

    by = Checkers(reads, (solver(first), solver(lambda _, it: it)))
    return await check(draft, {}, by, Random(5))  # noqa: S311


def finds_wrong(*wrong: str) -> Change:
    """Says of these lines that they're wrong, wherever it sees them"""

    def change(sent: Sent, reply: Sent) -> Sent:
        return {
            it: say(sent, it, [text for text in choices_of(sent, it).values() if text in wrong])
            for it in reply
        }

    return change


async def test_a_slip_that_is_put_right_wrongly_is_lost() -> None:
    """The child sees and hears the fix as the truth."""
    sees_it = finds_wrong("He goed to school.", "He gone to school.", "I seen a bird.")
    result = await checked(SLIPS, first=sees_it)
    assert [it.fix for it in result.draft.questions] == ["I saw a bird."]  # type: ignore[union-attr]
    assert [why.startswith("not certain") for why, _ in result.dropped] == [True]


@pytest.mark.parametrize("subject", ["maths", "english"])
def test_the_fix_is_one_of_the_lines_they_judge(subject: Any) -> None:
    draft = spot(subject, "Which one?", ("A cat flies.", "A cat runs.", ["A dog runs."]))
    asked, lines, wrong = puzzle(draft.questions[0], draft, Random(1))  # noqa: S311
    assert sorted(lines) == ["A cat flies.", "A cat runs.", "A dog runs."]
    assert wrong == ["A cat flies."]
    assert "cat" not in asked


async def test_a_parent_cannot_save_a_wrong_fix() -> None:
    sees_it = finds_wrong("He goed to school.", "He gone to school.")

    async def ask(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        sent = json.loads(user)
        if "Nobody tells you" in system:
            return Answer(sees_it(sent, dict.fromkeys(sent["questions"])), 1)
        return Answer({"steps": {"1": "Read."}, "hurts": {}, "faults": {}}, 1)

    question = SLIPS.questions[0]
    assert isinstance(question, SpotItem)
    content = SpotContent.model_construct(type="spot", items=(question,))
    changed = Changed(3, "english", "Dino school", content, question.id)
    said = await ChangeChecker(ask, rng=Random(1))(changed)  # noqa: S311
    assert said == "We came to another answer. Please check this question again."


async def test_the_reader_sees_the_fix_too() -> None:
    def read(asked: Sent) -> Sent:
        return {n: "untrue" for n, it in asked.items() if it["put right"] == "I saw a bird."}

    result = await checked(SLIPS, read=read)
    assert [it.fix for it in result.draft.questions] == ["He gone to school."]  # type: ignore[union-attr]


@pytest.mark.parametrize(
    "second",
    [
        pytest.param(lambda it: it.lower(), id="a small letter"),
        pytest.param(lambda it: f"{it}.", id="a full stop"),
        pytest.param(lambda it: f"{it}: young", id="with its text"),
        pytest.param(lambda _: "young", id="only its text"),
        pytest.param(lambda it: [it], id="a list in a list"),
        pytest.param(lambda _: "Z", id="a letter we didn't send"),
        pytest.param(lambda _: 2, id="a number"),
    ],
)
async def test_a_letter_we_cannot_read_never_means_it_does_not_fit(second: Any) -> None:
    """ "Old" goes with "young" too, says the first one, but not in a way we can read."""

    def first(sent: Sent, reply: Sent) -> Sent:
        letters = {text: letter for letter, text in choices_of(sent, "1").items()}
        right = [letters["new"], second(letters["young"])]
        of_it = [it for it in reply if '"old"' in asked_in(sent, it)]
        return reply | {it: {"work": "Both.", "right": right} for it in of_it}

    result = await checked(match("english", "Opposites", OPPOSITES), first=first)
    tables = {it.left: it.table for it in result.draft.questions if isinstance(it, Pair)}
    assert "old" not in tables or tables["old"] != tables["aged"]
    assert "hot" in tables


async def test_the_letters_have_to_be_in_the_right_order() -> None:
    draft = order(
        "english",
        ("Put the steps in order", ["Bake it", "Cut it", "Eat it"]),
        ("Put the steps in order", ["Wake up", "Get up", "Go out"]),
    )

    def first(sent: Sent, reply: Sent) -> Sent:
        turned = [it for it in reply if "Bake it" in choices_of(sent, it).values()]
        return reply | {it: reply[it] | {"right": reply[it]["right"][::-1]} for it in turned}

    result = await checked(draft, first=first)
    assert [it.cards[0] for it in result.draft.questions] == ["Wake up"]  # type: ignore[union-attr]


async def test_two_pairs_that_both_mix_up_never_share_a_table() -> None:
    """Code says 10 mm isn't 1 m. But if both models say it is, a child may think so too."""
    pairs = {"10 mm": "1 cm", "100 cm": "1 m", "1000 m": "1 km", "60 s": "1 min", "24 h": "1 day"}
    draft = match("science", "As long", pairs)
    alone = {it.left: it.table for it in (await checked(draft)).draft.questions}  # type: ignore[union-attr]
    assert alone["10 mm"] == alone["100 cm"]

    result = await checked(draft, {**key_of(draft), "10 mm": ["1 cm", "1 m"]})
    tables = {it.left: it.table for it in result.draft.questions}  # type: ignore[union-attr]
    # With so few pairs, one of the two may have no table at all.
    assert tables.get("10 mm") != tables.get("100 cm")


async def test_there_are_letters_for_more_than_26_pairs() -> None:
    pairs = {f"word {n}": f"meaning {n}" for n in range(30)}
    result = await checked(match("english", "Words", pairs))
    assert len(result.draft.questions) == 30
