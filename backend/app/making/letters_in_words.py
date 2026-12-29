"""What a reason says about the letters of a word: "'occasion' has two 'c's and one 's'" (GAME-4).

Two models read a false one and found nothing, because they don't see the letters of a word. Code
does. It judges a sentence only if it can read all of it: "'box' ends in 'x', so the plural ends in
'es'" is true, although 'box' doesn't end in 'es'. The rest is for the models.
"""

import re
from collections.abc import Callable

# Straight quotes or curly ones
_OPEN, _CLOSE = r"[\"'\u2018\u201c]", r"[\"'\u2019\u201d]"
_LETTERS = rf"{_OPEN}([a-z]{{1,6}}){_CLOSE}"
_ABOUT_A_WORD = re.compile(rf"(?:the word )?{_OPEN}([a-z]{{3,}}){_CLOSE} (.+)")
_SENTENCE_ENDS = re.compile(r"[.!?;](?:\s+|$)")
_NEXT_CLAIM = re.compile(r",? and |, ")
_HAS = r"(?:(?:has|contains|is spel(?:t|led) with) )?"
_COUNTS = {"no": 0, "one": 1, "two": 2, "three": 3, "four": 4}


def _has_as_many(word: str, many: str, letters: str) -> bool:
    count, is_double = word.count(letters), letters * 2 in word
    if many == "one":  # "'Beginning' has one 'g' and a double 'n'"
        return count > 0 and not is_double
    if many == "two":  # Those in the middle of "cheese"
        return count == _COUNTS[many] or is_double
    return count == _COUNTS[many]


def _is_in_order(word: str, one: str, where: str, other: str) -> bool:
    first, then = (one, other) if where == "before" else (other, one)
    return re.search(f"{first}.*{then}", word) is not None


_CLAIMS: tuple[tuple[re.Pattern[str], Callable[..., bool]], ...] = (
    (re.compile(rf"ends (?:in|with) {_LETTERS}"), str.endswith),
    (re.compile(rf"(?:starts|begins) with {_LETTERS}"), str.startswith),
    (re.compile(rf"{_HAS}(?:only )?({'|'.join(_COUNTS)}) {_LETTERS}s?"), _has_as_many),
    (re.compile(rf"{_HAS}a double {_LETTERS}"), lambda word, it: it * 2 in word),
    (re.compile(rf"{_HAS}an? {_LETTERS} (before|after) the {_LETTERS}"), _is_in_order),
    (
        re.compile(rf"{_HAS}an? (?:silent )?{_LETTERS}(?: in the middle)?"),
        lambda word, it: it in word,
    ),
)


def is_wrong_about_letters(reason: str) -> bool:
    """Whether it says something about a word's letters that isn't so"""
    sentences = _SENTENCE_ENDS.split(reason.casefold())
    about = (_ABOUT_A_WORD.fullmatch(it.strip()) for it in sentences)
    return any(_is_wrong(it[1], it[2]) for it in about if it)


def _is_wrong(word: str, said: str) -> bool:
    truths = [_is_true(word, it) for it in _NEXT_CLAIM.split(said)]
    return None not in truths and False in truths


def _is_true(word: str, claim: str) -> bool | None:
    """None if we can't read it"""
    for pattern, is_so in _CLAIMS:
        if found := pattern.fullmatch(claim):
            return is_so(word, *found.groups())
    return None
