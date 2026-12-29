"""Every table, in one import, so migrations see them all. Add new model files here."""

from app.access.models import Device, Session, SignInFailure
from app.accounts.models import Parent
from app.bank.models import BankGame, BankGameGoal
from app.children.models import Child
from app.games.models import Game, GameGoal, Round, Share
from app.making.models import Build
from app.progress.models import GoalPlay
from app.syllabus.models import Objective, SyllabusEdition

__all__ = [
    "BankGame",
    "BankGameGoal",
    "Build",
    "Child",
    "Device",
    "Game",
    "GameGoal",
    "GoalPlay",
    "Objective",
    "Parent",
    "Round",
    "Session",
    "Share",
    "SignInFailure",
    "SyllabusEdition",
]
