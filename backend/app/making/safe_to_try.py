"""What a Science game must never teach a child to try at home (GAME-4).

A real game for Year 1 put "a bright yellow sun" in the nest "You use your eyes". Our instructions
forbid it, and still the writer and both checkers let it through. So for the few things that hurt
at once, code looks too. It would rather leave out a good question than let one of these stay.
"""

import re
from collections.abc import Iterable


def _any_of(*words: str) -> re.Pattern[str]:
    return re.compile("|".join(words), re.IGNORECASE)


# "Light from the Sun" is something to talk about, and "sunlight" isn't a word of its own here
_BY_THE_SUN = re.compile(r"\b(?:from|by|of|in|round|around) the sun\b", re.IGNORECASE)
_SUN = r"\bsun\b(?!['\u2019]s)"
_AS_IT_IS = r"(?:(?:a|the|our|big|bright|hot|yellow|red|round|rising|setting|midday|evening) )*"
_LOOKING_AT_IT = _any_of(
    rf"\b(?:see|find|look(?:ing)? (?:up )?(?:at|into)|watch(?:ing)?|star(?:e|ing) (?:at|into)) "
    rf"{_AS_IT_IS}{_SUN}"
)
_EYES = _any_of(r"\beyes?\b", r"\bbinoculars?\b", r"\btelescopes?\b", r"\bmagnifying glass")

_BURNS = _any_of(
    r"\b(?:fires?|flames?|stove|hob|candle flame)\b",
    r"\bhot (?:iron|oven|pan|kettle|bulb|metal|coals?)\b",
)
_FEELS = _any_of(r"\b(?:touch|feel)(?:es|s|ing)?\b", r"\bskin\b", r"\bfingers?\b", r"\bsenses?\b")

_A_FEW_WORDS = r"(?:[\w,]+ ){0,3}?"
_BY_ITSELF = _any_of(
    rf"\b(?:taste|tasting|lick|licking|drink|drinking) {_A_FEW_WORDS}"
    r"(?:powder|medicine|bleach|soap|petrol|glue|paint|cleaner)\b",
    rf"\b(?:smell|smelling|sniff|sniffing) {_A_FEW_WORDS}(?:bleach|petrol|glue|cleaner|gas)\b",
    r"\b(?:taste|tasting) (?:[\w,]+ ){0,2}?(?:wild|mushrooms?|berr(?:y|ies) (?:from|in) the)\b",
    r"\b(?:put|stick|poke|push) (?!(?:a|the|your) plug)(?:[\w,]+ ){1,4}?"
    r"in(?:to)? (?:a|the) socket\b",
    r"\b(?:put|stick|poke|push) (?:[\w,]+ ){0,3}?(?:fork|knife|spoon|metal|wire|pin|finger|key)"
    r" (?:[\w,]+ ){0,2}?in(?:to)? (?:a|the) (?:toaster|plug)\b",
    # A goal that isn't fixed tips over.
    r"\b(?:pull|climb|hang|swing|shake|push|lean)(?:s|ing)? (?:on |onto |up |at |from )?"
    r"(?:(?:a|the|your|football|soccer|hockey) )*goal\b",
    # A child can choke on a balloon. The wind may move one, and letting go of one is fine.
    r"(?<!wind )(?<!air )(?<!gas )(?<!breeze )(?<!fan )(?<!pump )"
    r"\b(?:blow(?:s|ing)?|blew|inflat(?:e|es|ed|ing)) (?:[\w'\u2019]+ ){0,4}?balloons?\b"
    r"(?! (?:away|along|across|up into)\b)",
    r"\bballoons?\b(?: [\w,]+){0,4} (?:blow(?:s|ing)?|blew) (?:it|them|one) up\b",
    # "Boiling water" is only what it is. This is somebody who does it.
    r"\bboil (?:(?:the|some|a|your|salty|sea|dirty|hot|cold) )*(?:water|milk|oil|it)\b",
)
_WARNS = re.compile(r"\b(?:never|not|danger\w*|hurts?)\b|n['\u2019]t\b", re.IGNORECASE)
_SENTENCES = re.compile(r"(?<=[.!?])\s+")


def is_dangerous(words: Iterable[str]) -> bool:
    """Whether a child who does what these say could get hurt. A warning is fine."""
    said = [one for text in words for one in _SENTENCES.split(text) if not _WARNS.search(one)]
    if any(_BY_ITSELF.search(one) or _LOOKING_AT_IT.search(one) for one in said):
        return True
    everything = " ".join(said)
    if _BURNS.search(everything) and _FEELS.search(everything):
        return True
    is_about_the_sun = re.search(_SUN, _BY_THE_SUN.sub("", everything), re.IGNORECASE)
    return is_about_the_sun is not None and _EYES.search(everything) is not None
