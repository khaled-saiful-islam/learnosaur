"""Alphabetical order, for whole questions that we know (GAME-4). Answers None for all others."""

import re
import unicodedata
from collections.abc import Sequence
from dataclasses import dataclass
from itertools import pairwise

from app.making.amounts import tidy

_KIND = (
    r"(?:(?:animal|colour|describing|doing|naming|new|spelling) )?"
    r"(?:adjective|adverb|animal|bird|book|card|cit(?:y|ie)|colour|countr(?:y|ie)|day|dinosaur"
    r"|flower|food|fruit|insect|item|job|letter|month|name|noun|object|place|planet|plant|plate"
    r"|shape|sport|thing|title|town|toy|tree|vegetable|verb|word)s?"
)
_THESE = rf"(?:these|those|the|them)(?: (?:\d|three|four|five))?(?: {_KIND})?"
_BOOK = r"(?:the alphabet|alphabetical order|abc order|(?:a|the) dictionary)"
_HOW = (
    r"(?:(?:in )?(?P<reverse>reverse )?(?:alphabetical|abc|dictionary) order|alphabetically"
    r"|in (?:the )?order of the alphabet|(?:in order )?(?=(?:from )?[az] (?:to )?[az]$))"
)
_WHOLE_GAME = re.compile(
    rf"(?:can you )?(?:(?:put|write|place|sort|order|arrange) {_THESE} )?{_HOW}"
    r"(?:,? ?(?:from )?(?P<ends>a (?:to )?z|z (?:to )?a))?"
    r"(?:,? by (?:their|the) first (?:(?P<count>two|three|2|3) letters|letter))?"
)
_THE_FIRST_ONE = re.compile(
    rf"(?:start|begin) with the (?:(?P<end>first|last) (?:one|{_KIND})"
    rf"|(?:one|{_KIND})(?: (?:that|which) (?:comes|is)|(?: that)?'s) (?P<end_2>first|last))"
    rf" in {_BOOK}|(?:the )?(?P<end_3>first|last) in {_BOOK} first"
)
_COUNTS = {None: None, "two": 2, "2": 2, "three": 3, "3": 3}
_WORDS = re.compile(r"[a-z]+(?:[ '-][a-z]+)*")
_ARTICLE = re.compile(r"^(?:an?|the) ")


@dataclass(frozen=True)
class Alphabetical:
    backwards: bool = False
    letters: int | None = None
    """How many of the first letters count. None: all of them."""


def asked(question: str) -> Alphabetical | None:
    """What an `ask` wants, if it's about the alphabet and we know every word of it."""
    line = re.sub(r"[(),:]", " ", tidy(question).replace("a-z", "a z"))
    sentences = [" ".join(it.split()) for it in re.split(r"[.!?](?:\s+|$)", line) if it.strip()]
    found = {_read(it) for it in sentences}
    return found.pop() if len(found) == 1 else None


def _read(sentence: str) -> Alphabetical | None:
    if found := _THE_FIRST_ONE.fullmatch(sentence):
        return Alphabetical(backwards="last" in (found["end"], found["end_2"], found["end_3"]))
    if found := _WHOLE_GAME.fullmatch(sentence):
        from_z = (found["ends"] or "a").startswith("z")
        if found["reverse"] and found["ends"]:
            return None  # "Reverse order, Z to A": is that twice, or once?
        by_letter = sentence.endswith((" letter", " letters"))
        letters = _COUNTS[found["count"]] or 1 if by_letter else None
        return Alphabetical(bool(found["reverse"]) or from_z, letters)
    return None


def is_in_order(cards: Sequence[str], asked: Alphabetical) -> bool | None:
    """Whether it's this order and no other. None if people would sort these in different ways."""
    verdicts = {_is_so(keys, asked) for keys in _ways(cards)}
    return verdicts.pop() if len(verdicts) == 1 else None


def put_in_order(cards: Sequence[str], asked: Alphabetical) -> list[str] | None:
    for keys in _ways(cards):
        key_of = dict(zip(cards, keys, strict=True))
        ordered = sorted(cards, key=lambda it: key_of[it], reverse=asked.backwards)
        if is_in_order(ordered, asked):
            return ordered
    return None


def _is_so(keys: Sequence[str], asked: Alphabetical) -> bool:
    ordered = [it[: asked.letters] for it in keys]
    if asked.backwards:
        ordered.reverse()
    return all(one < other for one, other in pairwise(ordered))


def _ways(cards: Sequence[str]) -> list[list[str]]:
    """Letter by letter, word by word, and without a "the" in front. None of them is wrong."""
    plain = [_plain(it) for it in cards]
    known = [it for it in plain if it and _WORDS.fullmatch(it)]
    if len(known) < len(plain):
        return []
    as_words = [it.replace("'", "").replace("-", " ") for it in known]
    no_article = [_ARTICLE.sub("", it) for it in as_words]
    return [[it.replace(" ", "") for it in as_words], as_words, no_article]


def _plain(text: str) -> str:
    """Without capitals and accents: they don't count."""
    letters = unicodedata.normalize("NFKD", text.casefold().replace("\u2019", "'"))
    return " ".join("".join(it for it in letters if not unicodedata.combining(it)).split())
