"""Every table, in one import, so migrations see them all. Add new model files here."""

from app.access.models import Device, Session, SignInFailure
from app.accounts.models import Parent
from app.children.models import Child
from app.games.models import Game, Round, Share

__all__ = ["Child", "Device", "Game", "Parent", "Round", "Session", "Share", "SignInFailure"]
