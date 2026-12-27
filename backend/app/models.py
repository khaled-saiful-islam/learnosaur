"""Every table, in one import, so migrations see them all. Add new model files here."""

from app.accounts.models import Parent

__all__ = ["Parent"]
