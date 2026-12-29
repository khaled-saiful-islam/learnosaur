"""What a reason says about the letters of a word: "'occasion' has two 'c's and one 's'" (GAME-4).

Two models read a false one and found nothing, because they don't see the letters of a word. Code
does. What it can't read, it leaves to them.
"""

import re

# Straight quotes or curly ones
_OPEN, _CLOSE = r"[\"'\u2018\u201c]", r"[\"'\u2019\u201d]"
_LETTERS = rf"{_OPEN}([a-z]{{1,6}}){_CLOSE}s?"
_WORD = rf"{_OPEN}([a-z]{{3,}}){_CLOSE}"
_COUNTS = {"no": 0, "one": 1, "two": 2, "three": 3, "four": 4}
# A sentence about one word. Another word in it may be what the rest is about.
_SAYS = r"(?:has|is spelt with|(?:ends|starts|begins) (?:in|with))"
_ABOUT_A_WORD = re.compile(rf"(?:^|[.!?;] )(?:the word |so )?{_WORD}(?P<rest> {_SAYS} [^.!?;]*)")
_ENDS = re.compile(rf" ends (?:in|with) {_LETTERS}(?! when\b| sound\b)")
_STARTS = re.compile(rf" (?:starts|begins) with {_LETTERS}(?! when\b| sound\b)")
_HOW_MANY = re.compile(rf"\b(only one|no|one|two|three|four|a double|double) {_LETTERS}")
_PLACE = re.compile(rf"\ban? {_LETTERS} (before|after) the {_LETTERS}")
_IN_IT = re.compile(rf"\ban? {_LETTERS} in the middle\b")
_NOT_THIS = re.compile(rf",? (?:and )?not {_LETTERS}")
_CLAIMS = (_ENDS, _STARTS, _HOW_MANY, _PLACE, _IN_IT, _NOT_THIS)


def is_wrong_about_letters(reason: str) -> bool:
    """Whether it says something about a word's letters that isn't so"""
    return any(
        _is_wrong(found[1], found["rest"]) for found in _ABOUT_A_WORD.finditer(reason.casefold())
    )


def _is_wrong(word: str, said: str) -> bool:
    rest = said
    for claim in _CLAIMS:
        rest = claim.sub(" ", rest)
    if re.search(_WORD, rest):
        return False
    checks = (
        *(word.endswith(it[1]) for it in _ENDS.finditer(said)),
        *(word.startswith(it[1]) for it in _STARTS.finditer(said)),
        *(it[1] in word for it in _IN_IT.finditer(said)),
        *(_has_as_many(word, it[1], it[2]) for it in _HOW_MANY.finditer(said)),
        *(_is_in_order(word, *it.groups()) for it in _PLACE.finditer(said)),
    )
    return not all(checks)


def _has_as_many(word: str, many: str, letters: str) -> bool:
    if "double" in many:
        return letters * 2 in word or (len(letters) == 2 and letters in word)
    return word.count(letters) == _COUNTS[many.removeprefix("only ")]


def _is_in_order(word: str, one: str, where: str, other: str) -> bool:
    first, then = (one, other) if where == "before" else (other, one)
    return re.search(f"{first}.*{then}", word) is not None
