"""An idea has up to 600 letters, and whoever makes the game gets all of them (MAKE-3, D-33)."""

import json
from typing import Any, Literal

from httpx import AsyncClient

from app.making.ilmu import Answer
from app.making.make import WRITER, GameMaker
from app.making.parts import Failed, Goal, Understood, Wish
from app.making.prompt import MOST_LETTERS
from app.making.read import PromptReader
from tests.making import stand_in as actor
from tests.making.builds import Now, UseParts, build, outcome

LONG = "A baker packs rolls. ".ljust(MOST_LETTERS - 5, "x") + " end."
TABLES = Goal("3Ni.07", "Know the times tables", "Whole numbers")


async def test_both_steps_get_it_from_the_first_letter_to_the_last(
    parent_client: AsyncClient, dinosaur_list: None, stand_in: UseParts
) -> None:
    seen: list[Wish] = []

    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Any:
        seen.append(wish)
        return await actor.read(wish, offered)

    async def make(wish: Wish, now: Now) -> Any:
        seen.append(wish)
        return await actor.make(wish, now)

    stand_in(read=read, make=make)
    assert len(LONG) == 600
    ended = await outcome(parent_client, prompt=LONG)
    assert ended["step"] == "ready"
    assert [it.prompt for it in seen] == [LONG, LONG]
    game = (await parent_client.get(f"/api/games/{ended['game_id']}")).json()
    assert game["prompt"] == LONG
    assert (await build(parent_client, prompt=f"{LONG}x")).status_code == 422


async def test_every_model_hears_all_of_it() -> None:
    heard: list[str] = []

    async def ask(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        sent = json.loads(user)
        if "parent_wrote" in sent:
            heard.append(sent["parent_wrote"])
        is_writer = model == WRITER and "level" in sent
        return Answer({"type": "quick"} if is_writer else {"verdict": "fine", "goals": []}, 10)

    async def now(step: Literal["writing", "checking"]) -> None: ...

    wish = Wish(3, "maths", "medium", "quick", (TABLES,), LONG)
    assert isinstance(await PromptReader(ask)(wish, (TABLES,)), Understood)
    assert isinstance(await GameMaker(ask)(wish, now), Failed)
    assert len(heard) >= 3
    assert set(heard) == {LONG}
