"""Kinds of values that games and the syllabus both use."""

import unicodedata
from typing import Annotated, Literal

from pydantic import AfterValidator, StringConstraints

Subject = Literal["maths", "english", "science", "computing", "humanities"]


def one_spelling(text: str) -> str:
    """An é can be stored as one letter or as two. They look the same, so they must be the same."""
    return unicodedata.normalize("NFC", text)


Text = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=80),
    AfterValidator(one_spelling),
]
