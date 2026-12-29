"""Works out the answers of a game without any AI (GAME-4).

Everywhere: True or False when it's certain, None when only a reader can tell.
"""

import re
from collections import Counter
from collections.abc import Callable, Sequence
from fractions import Fraction
from itertools import pairwise

from app.making import alphabet
from app.making.amounts import Amount, read, read_number, tidy, unit
from app.making.truths import Test, nearest, rounded, said_about, truth

_ARTICLE = re.compile(r"^(?:an?|the) ")
_TWO_WORDS = re.compile(r"([a-z]{3,}) ([a-z]{3,})")
_NOT_A_KIND = {"not", "half", "quarter", "negative", "almost", "nearly"}
_SECONDS_IN_A_MONTH = Fraction(365 * 86_400, 12)
_CLEARLY = Fraction(11, 10)
_YES, _NO, _NEVER = {"yes", "true"}, {"no", "false"}, {"maybe", "not sure"}
GAP = re.compile(r"□|▢|☐|⬜|_+|…|\.{3}|\[ ?\]|\?")
_START = re.compile(
    r"^(?:what goes in the gap[?:.]?|fill (?:in )?the gap[:.]?|true or false[?:.]?"
    r"|(?:can you )?work out|calculate|find|solve|what(?:'s| is| are| does)|how much is)"
    r"\s+(?:the answer to )?"
)
_THINGS = "of these|one|number|numbers|amount|sum|fraction|decimal|percentage|length|time"
_WHICH = rf"^which(?: (?:{_THINGS}))*"
_LARGEST = "biggest|largest|greatest|longest|heaviest|highest|hottest|warmest|most|worth the most"
_SMALLEST = "smallest|least|shortest|lightest|lowest|coldest|worth the least"


_WHICH_OF_TWO = re.compile(
    rf"{_WHICH} is (?:(bigger|larger|greater|more|longer|taller|heavier|higher|hotter|warmer)"
    r"|(smaller|less|shorter|lighter|lower|colder|cooler))[,:?]? (.+?),? or (.+)"
)


def _from(first: str, last: str, name: str) -> re.Pattern[str]:
    """Only whole questions that we know. "Count up to the biggest" is about where it ends, and
    "biggest bottom number first" about a part of each card."""
    start = rf"(?:the )?(?:{first})(?: (?:{_THINGS}))?"
    return re.compile(
        r"(?:(?:put|write) (?:these|them) in order,? |order (?:these|them),? |put (?:these|them) )?"
        rf"(?:{start} first|(?:from )?{start} to (?:the )?(?:{last})|(?:start|begin) with {start}"
        rf"|(?:in )?{name}(?: order)?)"
    )


_UP = _from(_SMALLEST, _LARGEST, "ascending")
_DOWN = _from(_LARGEST, _SMALLEST, "descending")

_START_WITH = re.compile(r"(?:start|begin) with (\w+)")
_ROUND_AND_ROUND = (
    ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"),
    (
        *("january", "february", "march", "april", "may", "june"),
        *("july", "august", "september", "october", "november", "december"),
    ),
)
_SHORTEST_NAME = 3

# A pair can belong together because it's the same, or because every pair adds up to 10.
type _Link = Callable[[Fraction, Fraction], Fraction | None]
_LINKS: tuple[_Link, ...] = (
    lambda a, b: a + b,
    lambda a, b: a / b if b else None,
    lambda a, b: a - b,
)
_ENOUGH_PAIRS = 3
# What a fraction is estimated with, so it's no surprise if it's the exact answer too.
_FAMILIAR = (Fraction(1, 2), Fraction(1))
_MOST_PAIRS = Fraction(3, 4)

_SUM = re.compile(r"(?<![\w:.£$])[\d(-][\d\s.,/+×÷()=≠<>²³%-]*")
# After these, or before those, the numbers alone don't say what's meant: "17 ÷ 5 = 3 r 2".
_CHANGED_BEFORE = re.compile(r"\b(?:double|half|quarter|third|tenth|of|triple|nearest|about)\s*$")
_CHANGED_AFTER = re.compile(r"^\s*[a-z]+\b")
_A_PART_MORE = re.compile(r"^\s*and \d+/\d")
_ROUNDED_SUM = re.compile(
    r"([\d.]+(?: ?[÷/] ?[\d.]+)+) = (\d+(?:\.\d+)?)[\s,(]+(?:correct |rounded )?to "
    r"(?:the nearest (whole number|\w+)|(\d|one|two|three) (?:decimal|d\.?p))"
)
_LEFT_OVER = re.compile(
    r"(\d+) ÷ (\d+) = (\d+),? (?:(?:(?:and|with) )?(?:a )?(?:remainder|rem|r)(?: of)? (\d+)"
    r"|(?:(?:and|with) )?(\d+) (?:is |are )?(?:left|over|remaining)\b)"
)


def right_choices(ask: str, choices: Sequence[str]) -> tuple[int, ...] | None:
    """The places of all right choices. A good question has exactly one."""
    question = tidy(ask).rstrip(" .:")
    if not re.search(r"[-+×÷=<>]\s*\?$", question):
        question = question.rstrip("? ")
    if {tidy(it) for it in choices} <= _YES | _NO | _NEVER:
        return _yes_or_no(question, choices)
    question = _START.sub("", question)
    if GAP.search(question):
        return _in_the_gap(question, choices)
    amounts = [it for it in (read(it.removeprefix("about ")) for it in choices) if it]
    if len(amounts) < len(choices):
        return None
    if found := _WHICH_OF_TWO.fullmatch(question):
        return _of_two((read(found[3]), read(found[4])), amounts, largest=bool(found[1]))
    if found := re.fullmatch(
        r"(?:estimate|roughly)(?: the answer to| how much is)? (.+)", question
    ):
        return _estimated(found[1], amounts)
    if found := re.fullmatch(r"(?:estimate:? )?(.+?),? is (?:closest|nearest) to", question):
        return _estimated(found[1], amounts)
    if found := re.fullmatch(
        rf"{_WHICH} (?:is|has) (?:the )?(?:({_LARGEST})|({_SMALLEST}))", question
    ):
        return _outermost(amounts, largest=bool(found[1]))
    test = _asked(question)
    if test is None:
        return None
    verdicts = [test(it) for it in amounts]
    return None if None in verdicts else tuple(n for n, it in enumerate(verdicts) if it)


def has_another_right_one(choices: Sequence[str], right: int) -> bool:
    """Whatever is asked. Only a reader finds the others."""
    return another_is_as_much(choices, right) or another_is_a_name_for_it(choices, right)


def another_is_as_much(choices: Sequence[str], right: int) -> bool:
    """1 hour 90 minutes is also 2 hours 30 minutes. For those we needn't know what's asked.

    Only for measures: 6/8 is as much as 3/4, but it isn't the simplest form.
    """
    amount = read(choices[right])
    others = (read(it) for n, it in enumerate(choices) if n != right)
    return bool(amount and amount.kind) and amount in others


def another_is_a_name_for_it(choices: Sequence[str], right: int) -> bool:
    """A regular pentagon is a pentagon too, so "pentagon" can't be a wrong answer."""
    names = [_ARTICLE.sub("", tidy(it)) for it in choices]
    found = _TWO_WORDS.fullmatch(names[right])
    if not found or found[1] in _NOT_A_KIND or found[2] not in names:
        return False
    # Ten thousand isn't a thousand, and a square metre isn't a metre.
    is_number = any(read_number(it) is not None for it in found.groups())
    return not is_number and read(f"2 {found[2]}") is None


def _yes_or_no(question: str, choices: Sequence[str]) -> tuple[int, ...] | None:
    line = re.sub(r"^true or false[?:.]? ", "", question)
    if found := re.fullmatch(r"(?:is|are) (\S+(?: [-+×÷] \S+)*) (.+)", line):
        line = f"{found[1]} is {found[2]}"
    elif found := re.fullmatch(r"(?:does|do) (.+?) go into (.+)", line):
        line = f"{found[1]} goes into {found[2]}"
    elif found := re.fullmatch(r"can (.+?) be divided by (.+)", line):
        line = f"{found[1]} can be divided by {found[2]}"
    is_true = truth(line)
    if is_true is None:
        return None
    right = _YES if is_true else _NO
    return tuple(n for n, it in enumerate(choices) if tidy(it) in right)


def _in_the_gap(question: str, choices: Sequence[str]) -> tuple[int, ...] | None:
    if len(GAP.findall(question)) > 1:
        return None
    verdicts = [truth(_filled(question, it)) for it in choices]
    return None if None in verdicts else tuple(n for n, it in enumerate(verdicts) if it)


def _filled(line: str, answer: str) -> str:
    return GAP.sub(f"({answer})" if read(answer) else answer, line)


def _estimated(sum_: str, amounts: Sequence[Amount]) -> tuple[int, ...] | None:
    """Fair only if one choice is clearly the nearest, and the exact answer isn't there."""
    exact = read(sum_)
    if exact is None or any(it.kind != exact.kind for it in amounts):
        return None
    away = [abs(it.value - exact.value) for it in amounts]
    first, second = sorted(away)[:2]
    is_round = exact.value % 10 == 0 or exact.value in _FAMILIAR
    if (first == 0 and not is_round) or second < 2 * first or first == second:
        return ()
    return (away.index(first),)


def _outermost(amounts: Sequence[Amount], *, largest: bool) -> tuple[int, ...] | None:
    if len({it.kind for it in amounts}) > 1:
        return None
    values = [it.value for it in amounts]
    end = max(values) if largest else min(values)
    return tuple(n for n, it in enumerate(values) if it == end)


def _of_two(
    two: tuple[Amount | None, Amount | None], amounts: Sequence[Amount], *, largest: bool
) -> tuple[int, ...] | None:
    """ "Which is bigger, 0.45 or 0.5?" """
    one, other = two
    if not one or not other or len({it.kind for it in (one, other, *amounts)}) > 1:
        return None
    if one == other:
        return ()
    values = sorted((one.value, other.value))
    return tuple(n for n, it in enumerate(amounts) if it.value == values[1 if largest else 0])


def _asked(question: str) -> Test | None:
    """What must be so of a right choice."""
    if found := re.fullmatch(
        rf"{_WHICH} (?:is|are|can|equals|makes)( ?not|n't|'t)? (.+)", question
    ):
        if found[1]:
            return said_about(f"not {found[2]}")
        return said_about(found[2]) or _equal_to(read(found[2]))
    if found := re.fullmatch(rf"{_WHICH} (goe?s? into .+)", question):
        return said_about(found[1])
    if found := re.fullmatch(r"(?:round )?(.+?),? (?:rounded )?to the nearest (.+)", question):
        what, to = read(found[1]), nearest(found[2])
        right = rounded(what.value, to) if what and what.kind is None and to else None
        return None if right is None else _equal_to(Amount(right))
    if found := re.fullmatch(r"how many (\w+) and (\w+)(?: are| is)?(?: there)? in (.+)", question):
        return _equal_to(read(found[3])) if unit(found[1]) and unit(found[2]) else None
    if found := re.fullmatch(r"how many (\w+)(?: are| is)?(?: there)? in (.+)", question):
        return _in_units(read(found[2]), unit(found[1]))
    if found := re.fullmatch(r"(.+) in (\w+)", question):
        return _in_units(read(found[1]), unit(found[2]))
    return _equal_to(read(question.rstrip("= ")))


def _equal_to(right: Amount | None) -> Test | None:
    if right is None:
        return None
    return lambda it: it.value == right.value if it.kind == right.kind else None


def _in_units(what: Amount | None, one: Amount | None) -> Test | None:
    if what is None or one is None or what.kind != one.kind:
        return None
    return lambda it: (it if it.kind else Amount(it.value * one.value, one.kind)) == what


def sorted_right(labels: Sequence[str], text: str, place: int) -> bool | None:
    """Whether it belongs in this group, and in no other."""
    amount = read(text)
    if amount is None:
        return None
    tests: Sequence[Test | None] = _rounding(labels) or [
        said_about(it) or _equal_to(_made(it)) for it in _alone(labels)
    ]
    fits = [test(amount) if test else None for test in tests]
    # That's certain, also if nobody can say what another name means.
    if fits.count(True) > 1 or (True in fits and fits[place] is False):
        return False
    # In no group at all: then the names mean something else, such as "nearest to 30".
    if None in fits or (True not in fits and all(map(read, labels))):
        return None
    return fits[place] is True and fits.count(True) == 1


def _alone(labels: Sequence[str]) -> list[str]:
    """ "Multiples of 3 only" depends on the other names: here, not of 4."""
    plain = [re.sub(r"^only | only$", "", tidy(it)) for it in labels]
    if plain == [tidy(it) for it in labels]:
        return list(labels)
    numbers = [re.search(r"\d+$", it) for it in plain]
    names = []
    for n, (label, it) in enumerate(zip(labels, plain, strict=True)):
        others = [
            f" but not {number[0]}"
            for m, number in enumerate(numbers)
            if m != n and number and " and " not in plain[m]
        ]
        names.append(it + others[0] if it != tidy(label) and len(others) == 1 else it)
    return names


def _made(label: str) -> Amount | None:
    return read(re.sub(r"^(?:makes?|equals|the answer is|answer:?|=) ?", "", tidy(label)))


def _rounding(labels: Sequence[str]) -> list[Test] | None:
    found = [re.fullmatch(r"rounds? to (.+?)(?: to the nearest (.+))?", tidy(it)) for it in labels]
    if not all(found):
        return None
    ends = [read(it[1]) for it in found if it]
    steps = {nearest(it[2]) for it in found if it and it[2]} or {_step(ends)}
    to = steps.pop() if len(steps) == 1 else None
    return [_rounds_to(end, to) for end in ends]


def _step(ends: Sequence[Amount | None]) -> Fraction | None:
    """20, 30 and 40 are tens. 200 and 300 are hundreds."""
    values = [it.value for it in ends if it and it.kind is None]
    if len(values) < len(ends):
        return None
    sizes = (Fraction(10) ** power for power in range(6, -1, -1))
    return next((size for size in sizes if all(it % size == 0 for it in values)), None)


def _rounds_to(end: Amount | None, to: Fraction | None) -> Test:
    def test(amount: Amount) -> bool | None:
        if end is None or to is None or amount.kind:
            return None
        if to == 1 and amount.value.denominator == 1:
            return None
        right = rounded(amount.value, to)
        return None if right is None else right == end.value

    return test


def in_order(ask: str, cards: Sequence[str]) -> bool | None:
    """Whether these cards are in the asked order, and no other order would do."""
    if by_letters := alphabet.asked(ask):
        return alphabet.is_in_order(cards, by_letters)
    question = _order_asked(ask)
    is_up = _UP.fullmatch(question)
    if places := _days_or_months(cards):
        return False if asks_their_size(ask, cards) else _goes_round(question, *places)
    amounts = [it for it in map(read, cards) if it]
    if not (is_up or _DOWN.fullmatch(question)) or len(amounts) < len(cards):
        return None
    kinds = {it.kind for it in amounts}
    if kinds == {"time", "months"}:
        longer = pairwise(amounts if not is_up else amounts[::-1])
        return all(_is_clearly_longer(one, other) for one, other in longer)
    if len(kinds) > 1:
        return None
    steps = [after.value - before.value for before, after in pairwise(amounts)]
    return all(it > 0 for it in steps) if is_up else all(it < 0 for it in steps)


def _is_clearly_longer(one: Amount, other: Amount) -> bool:
    """A month has 28 to 31 days, so nobody should have to choose between 9 months and 40 weeks."""
    if one.kind == other.kind:
        return one.value > other.value
    return _seconds(one) >= _seconds(other) * _CLEARLY


def _seconds(amount: Amount) -> Fraction:
    return amount.value * _SECONDS_IN_A_MONTH if amount.kind == "months" else amount.value


def asks_their_size(ask: str, cards: Sequence[str]) -> bool:
    """ "Smallest first" is what an AI asked about January, February and March.

    How long each month is, a reader knows, so "Shortest first" is something else.
    """
    question = _order_asked(ask)
    by_size = _UP.fullmatch(question) or _DOWN.fullmatch(question)
    return bool(by_size and _days_or_months(cards) and not re.search("short|long", question))


def are_days_or_months(cards: Sequence[str]) -> bool:
    return _days_or_months(cards) is not None


def _order_asked(ask: str) -> str:
    return tidy(ask).rstrip(" .!").replace(":", ",")


def _days_or_months(cards: Sequence[str]) -> tuple[tuple[str, ...], list[int]] | None:
    """All the days or all the months, and where in them these cards are"""
    for names in _ROUND_AND_ROUND:
        places = [_place(it, names) for it in cards]
        known = [it for it in places if it is not None]
        if cards and len(known) == len(places):
            return names, known
    return None


def _place(text: str, names: Sequence[str]) -> int | None:
    """ "Friday", "Fri" or "Fri." """
    short = tidy(text).rstrip(".")
    if len(short) < _SHORTEST_NAME:
        return None
    return next((n for n, name in enumerate(names) if name.startswith(short)), None)


def _goes_round(question: str, names: Sequence[str], places: Sequence[int]) -> bool | None:
    """After Sunday comes Monday, so it depends on where they start."""
    start = _START_WITH.fullmatch(question)
    first = _place(start[1], names) if start else None
    if first is None:
        return None
    later = [(it - first) % len(names) for it in places]
    return later[0] == 0 and all(one < other for one, other in pairwise(later))


def put_in_order(ask: str, cards: Sequence[str]) -> list[str] | None:
    """The right order. None if only a reader can tell, or if two are worth the same."""
    if by_letters := alphabet.asked(ask):
        return alphabet.put_in_order(cards, by_letters)
    worth = {it: _seconds(amount) for it in cards if (amount := read(it))}
    for from_the_top in (False, True):
        ordered = sorted(cards, key=lambda it: worth.get(it, Fraction(0)), reverse=from_the_top)
        if in_order(ask, ordered):
            return ordered
    return None


# A square also has 4 sides, and a cube 6 faces.
_MAY_BE_A_SHAPE = re.compile(r"(?:an? )?(?:square|cube)s?")

type Fits = dict[tuple[str, str], bool | None]
"""Whether a left side and a right side belong together. None if only a reader can tell."""


def fits(pairs: Sequence[tuple[str, str]]) -> Fits:
    """For each left side with each right side, also those of other pairs."""
    lefts = {left: read(left) for left, _ in pairs}
    rights = {right: read(right) for _, right in pairs}
    belong = _link(_amounts(pairs))

    def verdict(left: str, right: str) -> bool | None:
        one, other = lefts[left], rights[right]
        if one and other:
            return belong(one, other) if belong else None
        fills = _fills_the_gap(left, right)
        return _is_said_of_it(left, right) if fills is None else fills

    return {(left, right): verdict(left, right) for left in lefts for right in rights}


def _amounts(pairs: Sequence[tuple[str, str]]) -> list[tuple[Amount, Amount]]:
    """Of the pairs with two sides that we can work out"""
    known = [(read(left), read(right)) for left, right in pairs]
    return [(left, right) for left, right in known if left and right]


def _fills_the_gap(left: str, right: str) -> bool | None:
    """ "6 + ? = 10" with "4". The whole sum is there, so no other pair is needed to tell."""
    for line, answer in ((left, right), (right, left)):
        if "=" in line and len(GAP.findall(line)) == 1 and read(answer):
            return truth(_filled(tidy(line), answer))
    return None


def _is_said_of_it(left: str, right: str) -> bool | None:
    """ "Divisible by 5" with "700", whichever of the two pairs has it."""
    for words, number in ((left, right), (right, left)):
        amount = read(number)
        if amount and not read(words) and not _MAY_BE_A_SHAPE.fullmatch(tidy(words)):
            is_so = said_about(words)
            return is_so(amount) if is_so else truth(f"{number} {words}")
    return None


def total(pairs: Sequence[tuple[str, str]]) -> Fraction | None:
    """What every two make, such as 10. None if they belong together in another way."""
    amounts = _amounts(pairs)
    if _are_the_same(amounts):
        return None
    makes = _LINKS[0]
    return _agreed(makes, _only_numbers(amounts), len(amounts))


def _are_the_same(pairs: Sequence[tuple[Amount, Amount]]) -> bool:
    return bool(pairs) and 2 * sum(left == right for left, right in pairs) > len(pairs)


def _only_numbers(pairs: Sequence[tuple[Amount, Amount]]) -> list[tuple[Fraction, Fraction]]:
    return [(left.value, right.value) for left, right in pairs if not (left.kind or right.kind)]


def _link(pairs: Sequence[tuple[Amount, Amount]]) -> Callable[[Amount, Amount], bool] | None:
    """What makes the pairs of this game belong together, if most of them agree on it."""
    if _are_the_same(pairs):
        return lambda left, right: left == right
    numbers = _only_numbers(pairs)
    for link in _LINKS:
        result = _agreed(link, numbers, len(pairs))
        if result is not None:
            return _linked(link, result)
    return None


def _agreed(
    link: _Link, numbers: Sequence[tuple[Fraction, Fraction]], count: int
) -> Fraction | None:
    """What this gives for nearly all of the pairs"""
    results = Counter(it for it in (link(*both) for both in numbers) if it is not None)
    for result, often in results.most_common(1):
        if often >= _ENOUGH_PAIRS and often >= _MOST_PAIRS * count:
            return result
    return None


def _linked(link: _Link, result: Fraction) -> Callable[[Amount, Amount], bool]:
    def belong(left: Amount, right: Amount) -> bool:
        return not (left.kind or right.kind) and link(left.value, right.value) == result

    return belong


def spotted(lines: Sequence[str], wrong: int, fix: str) -> bool | None:
    """Whether exactly this line is false, and its fix is true."""
    truths = [truth(it) for it in lines]
    others = truths[:wrong] + truths[wrong + 1 :]
    put_right = truth(fix)
    if truths[wrong] is True or False in others or put_right is False:
        return False
    return None if None in (*truths, put_right) else True


# "About 4 weeks" is fine, and so is "4 weeks and a few days".
_MONTH_OF_FOUR_WEEKS = re.compile(
    r"\b(?:a|1|one|each|every) month (?:has|is|=)(?: exactly| only)? (?:4|four) weeks\b"
    r"(?! (?:and|plus|or)\b)"
)


def has_a_month_of_four_weeks(text: str) -> bool:
    return _MONTH_OF_FOUR_WEEKS.search(tidy(text)) is not None


def false_sums(text: str) -> bool:
    """Whether a reason has a sum in it that isn't true, such as "7 + 5 = 13"."""
    words = tidy(text)
    shared_out = list(_LEFT_OVER.finditer(words))
    rounded_off = list(_ROUNDED_SUM.finditer(words))
    if not all(map(_is_shared_out, shared_out)) or any(map(_is_rounded_wrong, rounded_off)):
        return True
    words = _ROUNDED_SUM.sub(";", _LEFT_OVER.sub(";", words))
    for found in _SUM.finditer(words):
        lines = re.split(r"[.,]\s+", found[0])
        for n, line in enumerate(lines):
            if truth(line.strip(" .,")) is not False or not re.search(r"[+×÷/-]", line):
                continue
            before = words[: found.start()] if n == 0 else ""
            after = words[found.end() :] if n == len(lines) - 1 else ""
            if not _CHANGED_BEFORE.search(before) and not _is_changed(after):
                return True
    return False


def _is_shared_out(found: re.Match[str]) -> bool:
    """ "17 ÷ 5 = 3 and 2 left over" """
    whole, by, times, left = (int(it) for it in found.groups() if it)
    return left < by and by * times + left == whole


def _is_rounded_wrong(found: re.Match[str]) -> bool:
    """ "2 ÷ 3 = 0.66 to 2 decimal places" """
    exact, said, places = read(found[1]), read(found[2]), read_number(found[4] or "")
    to = nearest(found[3]) if found[3] else Fraction(1, 10 ** int(places or 0))
    right = rounded(exact.value, to) if exact and to else None
    return bool(right is not None and said and said.value != right)


def _is_changed(after: str) -> bool:
    if _A_PART_MORE.match(after):
        return True
    found = _CHANGED_AFTER.match(after)
    if not found:
        return False
    word = found[0].strip()
    return word in {"r", "rem", "remainder", "with"} or bool(read(f"1 {word}"))
