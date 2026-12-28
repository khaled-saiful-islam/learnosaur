"""Large numbers with spaces, as some countries write them: "12 500"."""

import re

from app.voice.measures import UNIT

# "3 100 g bags" are three bags, but "2 400 g less" is one number.
_BAGS = rf" ?{UNIT} (?!(?:has|is|less|this|was)\b)[a-z]{{2,}}s\b"
SPACED = (
    r"(?<![\d.,/:])(?<!\d )"
    # "100 200 300" is a list. "125 500 000" is one number.
    r"(?:\d{1,2}(?: \d{3})+|\d{3} \d{3}|\d{3}(?: \d{3})* 000)"
    # Not "5 100s", "3 100-page books" or "1 500/1000"
    rf"(?! ?\d|/|s\b|-[a-z]|{_BAGS})"
)
_SPACED = re.compile(SPACED)


def with_commas(text: str) -> str:
    """ "12,500": the way our games write it"""
    return _SPACED.sub(lambda it: it[0].replace(" ", ","), text)
