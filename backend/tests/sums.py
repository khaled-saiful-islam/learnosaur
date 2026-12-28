"""Works out a sum in a game, so a test never has to copy the answer."""

import re


def value(sum_: str) -> int:
    """Work out something like 3 × 4 or 20 - 6 + 1, from left to right with × first."""
    signs = {"×": "*", "\N{MINUS SIGN}": "-"}
    plain = "".join(signs.get(letter, letter) for letter in sum_)
    assert re.fullmatch(r"\d+( [-+*] \d+)*", plain), sum_
    total = 0
    for sign, product in re.findall(r"(^|[-+] )(\d+(?: \* \d+)*)", plain):
        worth = 1
        for factor in product.split(" * "):
            worth *= int(factor)
        total += -worth if sign == "- " else worth
    return total


def is_true(line: str) -> bool:
    left, right = line.split(" = ")
    return value(left) == value(right)
