import unicodedata
from typing import Annotated

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field

MAX_EMAIL = 254


def normalise_email(value: str) -> str:
    """One spelling for each address, so nobody ends up with two accounts by accident.

    Pasting often adds invisible characters, and some keyboards type wide letters.
    """
    visible = (
        letter
        for letter in unicodedata.normalize("NFKC", value)
        if unicodedata.category(letter) != "Cf"
    )
    return "".join(visible).strip().lower()


def _tidy(value: object) -> object:
    """Leave anything far too long as it is. The length rule refuses it without any more work."""
    if isinstance(value, str) and len(value) <= 2 * MAX_EMAIL:
        return normalise_email(value)
    return value


def _is_true(value: bool) -> bool:
    if not value:
        raise ValueError("Consent is needed.")
    return value


# Plain letters, digits and signs only: lookalike letters from other alphabets could copy
# someone's address. Nothing proves the address is real until Phase 7 (D-18).
Email = Annotated[
    str,
    BeforeValidator(_tidy),
    Field(max_length=MAX_EMAIL, pattern=r"^[!-?A-~]+@[!-?A-~]+\.[!-?A-~]+$"),
]
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]
Consent = Annotated[bool, Field(strict=True), AfterValidator(_is_true)]


class SignUp(BaseModel):
    email: Email
    password: NewPassword
    consent: Consent


class PagesHalf(BaseModel):
    """The page stores this, if the parent is still there. Without it nothing opens (D-21)."""

    key: str
    is_new_here: bool = False
    """The device didn't belong to this family until now."""


class ConfirmPassword(BaseModel):
    password: Annotated[str, Field(min_length=1, max_length=128)]
