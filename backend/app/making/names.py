"""Finds a child's nickname in what a parent typed, so AI never gets it (SAFE-4).

Accents and capitals don't count, so "zoe" is found for a child called "Zoë". Each part of a
nickname counts too, so "Aina" is found for "Nur-Aina" and for "⭐Aina2⭐".
"""

import re
import unicodedata
from collections.abc import Iterable, Iterator
from dataclasses import dataclass

from app.making.prompt import UNSEEN_SPACE

# As a part of "The Boss" or "Number One", these say nothing about a child. Without them a prompt
# would fall apart, and a parent couldn't change a question with "the" in it. They're taken out like
# any other name if they're the whole nickname. "this" and "does" are here for Thi's and Doe's sake.
_EVERYDAY = re.compile(
    "a|an|and|are|as|at|be|big|bin|by|does|for|from|has|he|her|his|i|in|is|it|its|little|me|miss"
    "|mr|mrs|my|no|not|number|of|on|or|our|she|so|the|this|to|up|us|van|was|we|with|you|your"
    "|zero|one|two|three|four|five|six|seven|eight|nine|ten"
)
# Letters that aren't a plain one with an accent, as far as Unicode knows
_PLAIN = str.maketrans(
    {"ø": "o", "ł": "l", "đ": "d", "ð": "d", "\u0131": "i", "æ": "ae", "œ": "oe"}
)
# Latin, Greek, Russian and Armenian have capitals, and spaces between the words. So there a name
# is a whole word: Tim isn't in "times". Chinese or Thai has no spaces to go by.
_WITH_SPACES = r"[a-z\u00df-\u024f\u0370-\u0588]"
_GAP = r"[\W\d_]{0,3}"


@dataclass(frozen=True)
class _Folded:
    """A text without accents and capitals, and where in the text each letter of it stands."""

    text: str
    places: tuple[int, ...]


def without_names(text: str, nicknames: Iterable[str]) -> str:
    """Take out every nickname, also with 's behind it.

    It may take out an ordinary word that's somebody's nickname: better a prompt with a gap than a
    child's name at the AI.
    """
    pattern = _pattern(nicknames)
    if UNSEEN_SPACE in text:
        # It can be inside a name, and it can be all there is around it. So look twice.
        once = _without(text, pattern) if pattern else text
        text = " ".join(once.replace(UNSEEN_SPACE, " ").split())
    return _without(text, pattern) if pattern else text


def _without(text: str, pattern: re.Pattern[str]) -> str:
    whole = unicodedata.normalize("NFC", text)
    folded = _fold(whole)
    places = (*folded.places, len(whole))
    kept, start = [], 0
    for found in pattern.finditer(folded.text):
        kept.append(whole[start : places[found.start()]])
        start = places[found.end()]
    return " ".join(" ".join([*kept, whole[start:]]).split())


def names_in(text: str, nicknames: Iterable[str]) -> frozenset[str]:
    """Each word in it that is a nickname or a part of one, as it's written there.

    For a child called Rose that's also "roses", so you can tell it from "Rose".
    """
    pattern = _pattern(nicknames)
    if pattern is None:
        return frozenset()
    both = (text, text.replace(UNSEEN_SPACE, " "))
    return frozenset(word for one in both for word in _as_written(one, pattern))


def _as_written(text: str, pattern: re.Pattern[str]) -> Iterator[str]:
    whole = unicodedata.normalize("NFC", text)
    folded = _fold(whole)
    places = (*folded.places, len(whole))
    for found in pattern.finditer(folded.text):
        name = found.lastindex or 0
        # The s of "roses" belongs to the word. The one of "Rose's" doesn't.
        end = found.end() if found[0].endswith(f"{found[name]}s") else found.end(name)
        words = _parts(whole[places[found.start(name)] : places[end]])
        telling = [it for it in words if not _EVERYDAY.fullmatch(_fold(it).text)]
        yield from telling or words


def _fold(text: str) -> _Folded:
    letters = [(it, at) for at, letter in enumerate(text) for it in _plain(letter)]
    return _Folded("".join(it for it, _ in letters), tuple(at for _, at in letters))


def _plain(letter: str) -> str:
    """ "É" is "e". A sign such as "™" stays, or it would look like more letters of the name."""
    kind = unicodedata.category(letter)
    if kind == "Cf" or "\ufe00" <= letter <= "\ufe0f":  # They show nothing.
        return ""
    if kind[0] not in "LM":
        return letter
    bare = "".join(it for it in unicodedata.normalize("NFKD", letter) if not _is_accent(it))
    return unicodedata.normalize("NFC", bare).casefold().translate(_PLAIN)


def _is_accent(letter: str) -> bool:
    """Above or below a letter, or a short vowel in Arabic. In Hindi or Thai a mark is a vowel."""
    where = unicodedata.combining(letter)
    return where >= 200 or 27 <= where <= 35


def _parts(folded: str) -> list[str]:
    """ "nur-aina2" is "nur" and "aina"."""
    return ["".join(it) for it in _runs(folded)]


def _runs(folded: str) -> Iterator[list[str]]:
    run: list[str] = []
    for letter in folded:
        kind = unicodedata.category(letter)[0]
        # A mark belongs to the letter before it.
        if kind == "L" or (kind == "M" and run):
            run = [*run, letter]
        elif run:
            yield run
            run = []
    if run:
        yield run


def _pattern(nicknames: Iterable[str]) -> re.Pattern[str] | None:
    names = {it for nickname in nicknames for it in _ways_to_write(_fold(nickname).text)}
    # The longest first, so "Aina Sofia" goes in one piece.
    longest_first = sorted(names, key=lambda it: (-len(it[0]), it))
    patterns = [_whole_word(name, pattern) for name, pattern in longest_first]
    return re.compile("|".join(patterns)) if patterns else None


def _ways_to_write(folded: str) -> Iterator[tuple[str, str]]:
    """As it is, with other signs between its parts or none, and each part by itself.

    Each with the pattern that finds it.
    """
    parts = _parts(folded)
    if not parts:  # A "7" or a star can't be told from what's in a sum.
        return
    yield folded.strip(), r"\s+".join(map(re.escape, folded.split()))
    if len(parts) > 1:
        yield "".join(parts), _GAP.join(map(re.escape, parts))
    for part in parts:
        if len(part) > 1 and (len(parts) == 1 or not _EVERYDAY.fullmatch(part)):
            yield part, re.escape(part)


def _whole_word(name: str, pattern: str) -> str:
    before = after = ""
    if re.match(_WITH_SPACES, name[0]):
        before = f"(?<!{_WITH_SPACES})"
    elif name[0].isdigit():
        before = r"(?<!\d)"
    if re.match(_WITH_SPACES, name[-1]):
        ending = "['\u2019]s" if _EVERYDAY.fullmatch(f"{name}s") else "['\u2019]?s"
        after = f"(?:{ending})?(?!{_WITH_SPACES})"
    elif name[-1].isdigit():
        after = r"(?!\d)"
    return f"{before}({pattern}){after}"
