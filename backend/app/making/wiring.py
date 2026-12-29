"""Which reader, maker, checker and thinker the app uses. The tests put a stand-in here instead."""

from dataclasses import dataclass
from functools import cache

from app.config import settings
from app.making.changed import ChangeChecker
from app.making.ideas.think import IdeaThinker
from app.making.ilmu import Ilmu
from app.making.make import GameMaker
from app.making.parts import Checker, Maker, Reader, Thinker
from app.making.read import PromptReader


@dataclass(frozen=True)
class Parts:
    read: Reader
    make: Maker
    check: Checker
    think: Thinker


@cache
def get_parts() -> Parts:
    ilmu = Ilmu(settings.ilmu_url, settings.ilmu_api_key.get_secret_value())
    return Parts(
        read=PromptReader(ilmu),
        make=GameMaker(ilmu),
        check=ChangeChecker(ilmu),
        think=IdeaThinker(ilmu),
    )
