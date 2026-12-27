"""Every table, in one import, so migrations see them all. Add new model files here."""

from app.access.models import Device, Session, SignInFailure
from app.accounts.models import Parent

__all__ = ["Device", "Parent", "Session", "SignInFailure"]
