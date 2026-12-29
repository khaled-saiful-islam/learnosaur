"""Names of things that one company makes (GAME-4).

Our instructions forbid them, and "a piece of Blu Tack" still got into a Science game for Year 2. So
code knows those that children meet most. It isn't a full list: the reader looks for others.
"""

import re
from collections.abc import Iterable

_BRANDS = re.compile(
    r"\b(?:blu[- ]?tack|play[- ]?doh|plasticine|lego|duplo|velcro|sellotape|barbie|nerf|"
    r"coca[- ]?cola|pepsi|fanta|sprite|nutella|oreos?|kitkat|mcdonald'?s|kfc|youtube|tiktok|google|"
    r"minecraft|roblox|fortnite|pok[eé]mon|disney|netflix|ipads?|iphones?|xbox|playstation|nintendo|"
    r"nike|adidas|ikea|hoover|thermos|post-its?|sharpie|tupperware)\b",
    re.IGNORECASE,
)


def has_a_brand(words: Iterable[str]) -> bool:
    return any(_BRANDS.search(it) for it in words)
