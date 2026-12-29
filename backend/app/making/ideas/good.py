"""Whether an idea may go to a parent (MAKE-3, D-33).

A game made from it can only show words and numbers, so an idea must not promise more. A word that
one of the goals has itself is always fine: "Know the sound each letter makes".
"""

import re
from collections.abc import Collection, Iterable

from app.making.amounts import whole_numbers_in
from app.making.names import names_in
from app.making.parts import IdeaWish
from app.making.prompt import MOST_LETTERS, tidy
from app.making.too_large import goes_up_to

_LEAST_LETTERS = 120
_FEWEST_SENTENCES, _MOST_SENTENCES = 2, 5
_NEXT_SENTENCE = re.compile(r"[.!?][\"'’”)]*\s+(?=[\"'“‘(]?[A-Z0-9])")  # noqa: RUF001
_PLAIN = re.compile(r"[A-Za-zÀ-ɏ0-9 .,:;!?'’‘“”\"()%°£$€&+−×÷/=<>…–—-]+")  # noqa: RUF001
_LINK = re.compile(r"www\.|https?:|\.(?:com|org|net)\b", re.IGNORECASE)
_ANSWER = re.compile(
    r"\d\s*[+−×÷-]\s*\d+\s+(?:is|makes?|equals?|gives)\b"
    r"|\banswer is\b(?! (?:right|wrong|in|there))",
    re.IGNORECASE,
)
# Each with what to say about it. The words are only looked for where a goal doesn't have them.
_NOT_IN_IT = (
    (
        re.compile(
            r"\b(?:pictures?|images?|photos?|draw(?:s|ings?)?|videos?|animat\w*|music|songs?"
            r"|sounds?(?! (?:alike|like|right|the same))"
            r"|sing(?:s|ing)?|listen\w*|hears?|audio|voices?|aloud|timers?|timed|stopwatch"
            r"|countdowns?|(?:against|beat) the clock|time limits?"
            r"|(?<!compass )(?<!decimal )points|high scores?|scoreboards?"
            r"|rewards?|badges?|prizes?|unlock\w*|(?:next|new|extra) (?:level|life|lives)|levels"
            r"|click\w*|drag\w*|swip\w*)\b"
        ),
        "our games only show words and numbers. They have no pictures, sound, timers or points, so "
        "leave this out: {words}",
    ),
    (
        re.compile(
            r"\b(?:guns?|kni(?:fe|ves)|swords?|weapons?|bombs?|explosions?|explod\w*|blood\w*|kill\w*|dead|death"
            r"|murder\w*|fights?|fighting|war|wars|beer|wine|alcohol\w*|drunk|smoking|cigarettes?"
            r"|drugs?|gambl\w*|casinos?|lotter\w*|bets?|betting|gods?|church\w*|mosques?|temples?"
            r"|pray\w*|christmas|easter|halloween|ramadan|eid|diwali|bible|quran|witch\w*|devils?"
            r"|pork|bacon|ham)\b"
        ),
        "every family in every country has to like it, so leave this out: {words}",
    ),
    (
        re.compile(
            r"\b(?:lego|disney|pok[eé]mon|minecraft|roblox|fortnite|nintendo|barbie|marvel|batman"
            r"|superman|spider-?man|harry potter|mcdonald\w*|coca-?cola|google|youtube|tiktok"
            r"|netflix)\b"
        ),
        "no brands and nobody from a film, so leave this out: {words}",
    ),
    (
        re.compile(r"[?]"),
        "somebody else writes the questions, so an idea has none in it: no {words}",
    ),
    (
        re.compile(r"[=<>]"),
        "an idea is in plain words, without a sum and its answer: no {words}",
    ),
)
_HE_OR_SHE = re.compile(r"\b(?:he|him|his|himself|she|hers?|herself)\b", re.IGNORECASE)
_WORD = re.compile(r"[a-zà-ɏ]{4,}")
# They say nothing about what a goal is.
_ANY_GOAL_HAS = frozenset(
    re.findall(
        r"\w+",
        "about also answer answers common describe different each explain explore familiar find"
        " from have including into know learn less look make makes more most need notice number"
        " numbers other others read recognise same simple some start such talk tell text than"
        " that their them then there these they things this those three four five seven eight"
        " nine understand used uses using what when where which with words word work works write"
        " your",
    )
)
_STEM = 5


def why_not(idea: str, wish: IdeaWish, nicknames: Collection[str]) -> str | None:
    """What's wrong with it, in words that AI may hear too. None if it's good."""
    goals = " ".join(it.words for it in wish.goals)
    return (
        _is_not_plain(idea, goals)
        or _is_not_the_right_length(idea)
        or _has_what_it_should_not(idea, goals)
        or _says_he_or_she(idea, goals)
        or _has_too_large_numbers(idea, wish)
        or _leaves_out_a_goal(idea, wish)
        or _has_a_name(idea, goals, nicknames)
    )


def _is_not_plain(idea: str, goals: str) -> str | None:
    if idea != tidy(idea) or set(_PLAIN.sub("", idea)) - set(goals):
        return "write plain words only: no lists, signs, links or little pictures"
    return "leave out the link" if _LINK.search(idea) else None


def _is_not_the_right_length(idea: str) -> str | None:
    if len(idea) < _LEAST_LETTERS:
        return "it's too short to make a game from. Say more about each of the four parts"
    if len(idea) > MOST_LETTERS:
        return f"it's too long: {len(idea)} letters, and {MOST_LETTERS} is the most"
    sentences = len(_NEXT_SENTENCE.findall(idea)) + 1
    if not _FEWEST_SENTENCES <= sentences <= _MOST_SENTENCES:
        return f"it has {sentences} sentences. Write four or five"
    return None


def _has_what_it_should_not(idea: str, goals: str) -> str | None:
    text, fine = idea.casefold(), goals.casefold()
    for pattern, says in _NOT_IN_IT:
        found = [it for it in dict.fromkeys(pattern.findall(text)) if it not in fine]
        if found:
            return says.format(words=", ".join(f"“{it}”" for it in found))
    gives_away = {it.casefold() for it in _ANSWER.findall(idea)} - {
        it.casefold() for it in _ANSWER.findall(goals)
    }
    return "it gives an answer away" if gives_away else None


def _says_he_or_she(idea: str, goals: str) -> str | None:
    """Any child can be the helper, and the helper's name doesn't say."""
    if "pronoun" in goals.casefold() or _HE_OR_SHE.search(goals):
        return None
    if not _HE_OR_SHE.search(idea):
        return None
    return "call the helper by name, or “they”, and nobody he, she, his or her"


def _has_too_large_numbers(idea: str, wish: IdeaWish) -> str | None:
    if wish.subject != "maths":
        return None
    most = goes_up_to(wish.year, (it.words for it in wish.goals))
    if most is None or all(it <= most for it in whole_numbers_in(idea)):
        return None
    return f"this child works with whole numbers up to {most}, so use none above that"


def _leaves_out_a_goal(idea: str, wish: IdeaWish) -> str | None:
    said = _key_words(idea)
    missing = [it.words for it in wish.goals if (keys := _key_words(it.words)) and not keys & said]
    if not missing:
        return None
    return f"it has to say in the goal's own words that it practises this: {'; '.join(missing)}"


def _key_words(text: str) -> frozenset[str]:
    """The beginnings of its words, so "rounding" is found for "round"."""
    words = _WORD.findall(text.casefold())
    return frozenset(it[:_STEM] for it in words if it not in _ANY_GOAL_HAS)


def _has_a_name(idea: str, goals: str, nicknames: Iterable[str]) -> str | None:
    """A child can have a name that's a word of the goal. There it says nothing about them."""
    ours = {it.casefold() for it in names_in(goals, nicknames)}
    if all(it.casefold() in ours for it in names_in(idea, nicknames)):
        return None
    # It doesn't say which one: AI never hears a child's name (SAFE-4).
    return "tell another story, with other people and things in it, and give only the helper a name"
