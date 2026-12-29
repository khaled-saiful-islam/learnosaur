"""Asking AI for an idea, without ever reaching it (MAKE-3)."""

import json
from collections.abc import Iterator
from dataclasses import replace
from typing import Any

import pytest

from app.making.ideas.slips import slips_for
from app.making.ideas.think import IdeaThinker, what_we_ask
from app.making.ideas.voices import Voice, a_voice
from app.making.ilmu import Answer, NoAnswerError
from app.making.make import WRITER
from app.making.parts import IdeaWish, Thought, Used
from app.making.prompts import prompts_for
from tests.making.ideas.wishes import SPARK, TABLES, every_goal, wish

GOOD = {
    "story": "A long line waits in the tea house, and Pip keeps miscounting the cups.",
    "practise": "Practise the 4 and 8 times tables up to 10 × 8, as trays, rows and shares",
    "mistakes": "Build in Pip's usual slips: adding instead of multiplying, and one row short.",
    "harder": "Start with small trays, and end with two-step orders.",
}
AS_ONE = (
    "A long line waits in the tea house, and Pip keeps miscounting the cups. Practise the 4 and 8 "
    "times tables up to 10 × 8, as trays, rows and shares. Build in Pip's usual slips: adding "
    "instead of multiplying, and one row short. Start with small trays, and end with two-step "
    "orders."
)
BAD = GOOD | {"harder": "Show a picture at the end."}
VOICE = Voice(
    practise="Practise …, as ….",
    mistakes="Build in {helper}'s usual slips: … and ….",
    harder="Start with …, and end with ….",
    order=("story", "practise", "mistakes", "harder"),
)


class Ilmu:
    """Says these one after another. A number is how many seconds that answer takes."""

    def __init__(self, *says: dict[str, Any] | NoAnswerError, takes: float = 1) -> None:
        self._says: Iterator[dict[str, Any] | NoAnswerError] = iter(says)
        self._takes = takes
        self.now = 0.0
        self.asked: list[tuple[str, str, dict[str, Any], int, float]] = []

    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        self.asked.append((model, system, json.loads(user), most_tokens, patience))
        self.now += self._takes
        said = next(self._says)
        if isinstance(said, NoAnswerError):
            raise said
        return Answer(said, 900)

    async def think(
        self, wish: IdeaWish, nicknames: tuple[str, ...] = (), voice: Voice = VOICE
    ) -> Thought:
        thinker = IdeaThinker(self, clock=lambda: self.now, voice=lambda: voice)
        return await thinker(wish, nicknames)


async def test_the_parts_become_one_text() -> None:
    ai = Ilmu(GOOD)
    thought = await ai.think(wish())
    assert (thought.idea, thought.refused) == (AS_ONE, ())
    assert thought.used.tokens == 900
    assert thought.used.models == (WRITER,)
    assert thought.used.prompt_version == what_we_ask("maths").version
    assert len(ai.asked) == 1


async def test_the_parts_come_in_the_order_of_the_voice() -> None:
    voice = replace(VOICE, order=("story", "harder", "practise", "mistakes"))
    thought = await Ilmu(GOOD).think(wish(), voice=voice)
    assert thought.idea is not None
    assert [thought.idea.index(it[:12]) for it in (GOOD["harder"], GOOD["mistakes"])] == sorted(
        thought.idea.index(it[:12]) for it in (GOOD["harder"], GOOD["mistakes"])
    )
    assert thought.idea.startswith(GOOD["story"])


async def test_what_it_hears_and_nothing_else() -> None:
    """SAFE-4: the year, the subject, the level, the goals, and what our own code thought of."""
    ai = Ilmu(BAD, GOOD)
    await ai.think(wish(), ("Aina", "Danish"))
    (_, system, first, _, _), (_, again, second, _, _) = ai.asked
    assert first == {
        "year": 3,
        "age": "7 to 8",
        "subject": "Maths",
        "level": first["level"],
        "goals": [TABLES.words],
        "kinds": first["kinds"],
        "spark": {"place": SPARK.setting, "helper": "Pip", "twist": SPARK.twist},
        "usual_mistakes": list(slips_for("maths", TABLES.words)),
        "say_it_like": {
            "practise": "Practise …, as ….",
            "mistakes": "Build in Pip's usual slips: … and ….",
            "harder": "Start with …, and end with ….",
        },
    }
    assert first["level"].startswith("Medium")
    assert len(first["kinds"]) == 5
    assert second == first | {"last_time": second["last_time"]}
    assert "picture" in second["last_time"]
    for sent in (system, again, json.dumps(first), json.dumps(second)):
        assert "Aina" not in sent
        assert "Danish" not in sent


async def test_a_bad_one_is_asked_for_again() -> None:
    thought = await Ilmu(BAD, GOOD).think(wish())
    assert thought.idea == AS_ONE
    assert thought.used.tokens == 1800
    [(why, text)] = thought.refused
    assert "picture" in why
    assert text.endswith("Show a picture at the end.")


async def test_three_bad_ones_are_enough() -> None:
    ai = Ilmu(BAD, BAD, BAD, GOOD)
    thought = await ai.think(wish())
    assert (thought.idea, thought.used.tokens, len(ai.asked)) == (None, 2700, 3)
    assert len(thought.refused) == 3
    # The third time it hears both of what was wrong, or it falls back into the first mistake.
    other = GOOD | {"story": "Pip plays Minecraft in a tea house, and miscounts the cups."}
    ai = Ilmu(BAD, other, GOOD)
    assert (await ai.think(wish())).idea == AS_ONE
    last = ai.asked[2][2]["last_time"]
    assert "picture" in last
    assert "minecraft" in last


@pytest.mark.parametrize("nothing", [None, "", "  ", 7, ["Start small."]])
async def test_every_part_has_to_be_there(nothing: object) -> None:
    ai = Ilmu(GOOD | {"mistakes": nothing}, {}, {}, GOOD)
    thought = await ai.think(wish())
    assert thought.idea is None
    assert "mistakes" in ai.asked[1][2]["last_time"]


async def test_if_its_silent_nobody_waits_for_a_second_try() -> None:
    ai = Ilmu(NoAnswerError("late", 500), GOOD)
    thought = await ai.think(wish())
    assert thought == Thought(None, Used((WRITER,), what_we_ask("maths").version, 500))
    assert len(ai.asked) == 1


async def test_all_tries_together_end_within_15_seconds() -> None:
    ai = Ilmu(BAD, GOOD, takes=8)
    assert (await ai.think(wish())).idea == AS_ONE
    first, second = (it[4] for it in ai.asked)
    assert first < 10
    assert 8 + second < 15
    # Too late to get another answer in time
    slow = Ilmu(BAD, GOOD, takes=12.5)
    assert (await slow.think(wish())).idea is None
    assert len(slow.asked) == 1


async def test_no_name_of_the_family_ever_comes_back() -> None:
    """AI can't know it, so it's by accident. It still looks as if we'd told it."""
    named = GOOD | {"story": "In a tea house, Danish helps the owner and keeps miscounting."}
    ai = Ilmu(named, named, named)
    thought = await ai.think(wish(), ("Danish",))
    assert thought.idea is None
    assert "Danish" not in ai.asked[1][2]["last_time"]


def test_it_stays_small() -> None:
    """Under 1,500 tokens in and out together, with the three longest goals. 4 letters make one."""
    for subject in ("maths", "english", "science", "computing"):
        asked = what_we_ask(subject)
        longest = sorted((it for _, _, it in every_goal(subject)), key=lambda it: -len(it.words))
        sent = asked.about(wish(subject=subject, goals=tuple(longest[:3])), a_voice())
        letters = len(asked.system) + len(json.dumps(sent, ensure_ascii=False))
        assert letters / 4 + asked.most_tokens < 1_500


def test_its_own_file_leaves_the_others_as_they_were() -> None:
    """A game's version says what made it, and this isn't a part of that."""
    assert what_we_ask("maths").version not in prompts_for("maths").version
    assert "[maths]" not in what_we_ask("english").system
    assert "up to 100 in Year 2" in what_we_ask("maths").system
    assert "up to 100 in Year 2" not in what_we_ask("english").system
