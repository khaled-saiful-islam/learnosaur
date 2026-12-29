"""Right questions of the subjects in which code can't work out much. None of them may be lost.

Many have numbers, days, months or sums in them that mean something else than in Maths.
"""

from collections.abc import Sequence
from typing import Any

from app.games.content import Group, OrderItem, Pair, Question, QuickItem, SortItem, SpotItem
from app.making.drafts import Draft
from app.values import Subject


def sort(
    subject: Subject, title: str, nests: dict[str, Sequence[str]], why: str = "Read it aloud."
) -> Draft:
    groups = tuple(Group(id=f"g{n}", label=it) for n, it in enumerate(nests))
    eggs = [(nest.id, egg) for nest in groups for egg in nests[nest.label]]
    items = [SortItem(text=egg, group=it, **_rest(n, why)) for n, (it, egg) in enumerate(eggs)]
    return Draft("sort", title, groups, tuple(items), subject)


def match(
    subject: Subject, title: str, pairs: dict[str, str], why: str = "They belong together."
) -> Draft:
    made = [Pair(left=it, right=pairs[it], **_rest(n, why)) for n, it in enumerate(pairs)]
    return Draft("match", title, (), tuple(made), subject)


def order(subject: Subject, *asked: tuple[str, Sequence[str]], why: str = "Look again.") -> Draft:
    made = [
        OrderItem(ask=ask, cards=cards, **_rest(n, why)) for n, (ask, cards) in enumerate(asked)
    ]
    return _game("order", made, subject)


def spot(
    subject: Subject, ask: str, *asked: tuple[str, str, Sequence[str]], why: str = "Look again."
) -> Draft:
    """Each with the wrong line, what it should be, and the lines that are fine."""
    made = [
        SpotItem(ask=ask, lines=(*fine, wrong), wrong=len(fine), fix=fix, **_rest(n, why))
        for n, (wrong, fix, fine) in enumerate(asked)
    ]
    return _game("spot", made, subject)


def quick(subject: Subject, *asked: tuple[str, Sequence[str]], why: str = "Look again.") -> Draft:
    """The first choice is right."""
    made = [
        QuickItem(ask=ask, choices=choices, answer=0, **_rest(n, why))
        for n, (ask, choices) in enumerate(asked)
    ]
    return _game("quick", made, subject)


def _game(type_: Any, made: Sequence[Question], subject: Subject) -> Draft:
    return Draft(type_, "Dino school", (), tuple(made), subject)


def _rest(n: int, why: str) -> dict[str, Any]:
    return {"id": f"i{n}", "goal": "3Xx.01", "why": why}


ABC = "Put these words in alphabetical order"

ENGLISH = [
    sort("english", "How many beats?", {
        "One": ["ten", "June", "two"], "Two": ["seven", "April", "Monday", "twenty"],
        "Three": ["eleven", "seventy", "Saturday", "a pentagon"],
    }),
    sort("english", "a or an?", {
        "a": ["I saw __ dog in a box.", "It has __ unicorn.", "__ hundred eggs"],
        "an": ["She ate __ egg.", "We waited __ hour.", "__ eleven-year-old"],
    }),
    sort("english", "its or it's?", {
        "its": ["The dog wagged ___ tail.", "The bird left ___ nest."],
        "it's": ["I think ___ raining.", "Now ___ six o'clock."],
    }),
    sort("english", "Capital letters", {
        "Right": ["London", "Monday", "in June", "20 May"],
        "Wrong": ["london", "monday", "in june", "20 may"],
    }),
    sort("english", "One or more?", {
        "Singular": ["one child", "a mouse", "1 foot"], "Plural": ["mice", "2 feet", "children"],
    }),
    sort("english", "How is it written?", {
        "With one l": ["until", "twelve"], "With double l": ["shell", "a hundred hills"],
    }),
    match("english", "They sound the same", {
        "two": "too", "four": "for", "eight": "ate", "one": "won", "week": "weak", "hour": "our",
    }),
    match("english", "Opposites", {
        "first": "last", "more": "less", "none": "all", "half": "whole", "a.m.": "p.m.",
        "Thirty minutes late": "Early",
    }),
    match("english", "Small and big letters", {"cat": "CAT", "ten": "TEN", "a": "A", "b": "B"}),
    match("english", "Letters in each word", {
        "one hundred": "10", "seven": "5", "four": "4", "eleven": "6", "ten": "3", "eighteen": "8",
    }),
    match("english", "Short forms", {
        "Monday": "Mon", "January": "Jan", "do not": "don't", "kilometre": "km", "minutes": "min",
    }),
    match("english", "One and many", {
        "day": "days", "foot": "feet", "half": "halves", "minute": "minutes",
    }),
    order(
        "english",
        (ABC, ["one", "three", "two"]),
        (ABC, ["Friday", "Monday", "Sunday"]),
        (ABC, ["April", "June", "May"]),
        ("Start with the first word in the alphabet", ["fifty", "five", "fourth"]),
        ("Start with the word that comes last in the alphabet", ["zebra", "lion", "ant"]),
        ("Put these words in order to make a sentence", ["Two", "dogs", "ran", "home."]),
        ("Shortest word first", ["ten", "five", "seven", "hundred"]),
        ("Longest word first", ["eleven", "seven", "nine", "two"]),
        ("Shortest word first", ["May", "June", "August"]),
        ("Start with the word with the fewest letters", ["six", "zero", "three"]),
        ("From the weakest to the strongest word", ["good", "better", "best"]),
        ("Start with Friday", ["Friday", "Saturday", "Sunday"]),
        ("What happens first in the story?", ["Day 3: They meet", "Day 1: They fight", "The end"]),
    ),
    spot(
        "english", "Which sentence is wrong?",
        ("We has 3 apples.", "We have 3 apples.", ["I have 2 apples.", "She has 1 apple."]),
        ("monday is before Tuesday.", "Monday is before Tuesday.", ["June is after May."]),
        ("Two and two is four?", "Two and two is four.", ["Is 5 more than 4?", "Is it ten?"]),
        ("There is five eggs.", "There are five eggs.", ["There is one egg.", "I am ten."]),
        ("2 + 2 make four", "2 + 2 make four.", ["1 + 1 make two.", "3 + 3 make six."]),
    ),
    quick(
        "english",
        ("Which word is missing? Two ___ less than three.", ["is", "are", "be"]),
        ("We stay for two ___.", ["days", "day", "day's"]),
        ("The film takes ___.", ["two hours", "two hour", "two hour's"]),
        ("We wait for ___.", ["2 days", "2 day", "2 day's"]),
        ("Which month is written the right way?", ["June", "june", "jUne"]),
        ("Which is spelled right?", ["twelve", "twelv", "twelf"]),
        ("Which word has three beats?", ["eleven", "ten", "seven"]),
        ("Which word comes first in the alphabet?", ["eight", "one", "two"]),
        ("Which is the longest word?", ["eighteen", "hundred", "ninety"]),
        ("Which is the shortest word?", ["ten", "zero", "five"]),
        ("Which word means the same as big?", ["large", "small", "tiny"]),
        ("Which of these is a noun?", ["the shoes", "old", "run"]),
        ("How do you write 8?", ["eight", "ate", "eigt"]),
        ("Which one is a question?", ["Is 2 + 2 four?", "2 + 2 is four.", "Add two!"]),
        ("What is the plural of half?", ["halves", "half", "halfs"]),
        ("Which has a full stop in the right place?", ["I am 10.", "I am. 10", "I. am 10"]),
    ),
]  # fmt: skip

COMPUTING = [
    match("computing", "Binary numbers", {"2": "10", "3": "11", "4": "100", "5": "101"}),
    match("computing", "What does it do?", {
        "print(3 + 4)": "shows 7", 'print("3 + 4")': "shows 3 + 4", "repeat 3": "does it 3 times",
        "print(7)  # 3 + 4": "shows only 7",
    }),
    sort("computing", "True or false?", {
        "True": ["3 < 5", "2 + 2 == 4", "10 >= 10"], "False": ["3 > 5", "2 + 2 == 5", "1 == 2"],
    }),
    sort("computing", "Binary or not?", {
        "Binary": ["101", "1001", "0", "11"], "Not binary": ["102", "12", "7"],
    }),
    sort("computing", "How big?", {"5 or less": ["101", "11"], "More than 5": ["110", "111"]}),
    sort("computing", "An egg is x. What is x + 1?", {"3": ["2"], "4": ["3"], "5": ["4"]}),
    sort("computing", "Passwords", {
        "Strong": ["9Tree!7moon", "blue-7-Fish-2"], "Weak": ["1234", "password", "a strong one"],
    }),
    order(
        "computing",
        ("What does a robot do first?", ["Turn on", "Go 3 steps", "Turn left", "Stop"]),
        ("Smallest first", ["1 KB", "1 MB", "1 GB"]),
        ("Smallest number first", ["1", "10", "11", "100"]),
        ("Start with the word that comes first in the alphabet", ["byte", "code", "data"]),
        ("The oldest first", ["the abacus", "the first computer", "the smartphone"]),
    ),
    spot(
        "computing", "Which line has a bug?",
        ('pritn("3 + 4")', 'print("3 + 4")', ['print("Hi")', "x = 3"]),
        ("repeat 5 times: square", "repeat 4 times: square", ["repeat 3 times: triangle"]),
        ("5 = 101", "x = 101", ["y = 5", "z = 7"]),
    ),
    quick(
        "computing",
        ("What is 101 in binary worth?", ["5", "101", "11"]),
        ("What does print(3 * 4) show?", ["12", "3 * 4", "34"]),
        ("How many bits are in a byte?", ["8", "10", "4"]),
        ("Which is the safest password?", ["a long password", "password", "1234"]),
        ("What comes after 1 in binary?", ["10", "2", "11"]),
        ("x = 5. What is x + 1?", ["6", "5", "x1"]),
        why="3 > 5 is false, so the robot turns left.",
    ),
]  # fmt: skip

SCIENCE = [
    match("science", "How many legs?", {
        "a spider": "8 legs", "an ant": "6 legs", "a dog": "4 legs", "a hen": "2 legs",
    }),
    match("science", "How hot is it?", {
        "Ice melts": "0°C", "Water boils": "100°C", "Our body": "37°C", "A warm day": "25°C",
    }),
    match("science", "Planets", {
        "3rd from the Sun": "Earth", "4th from the Sun": "Mars", "The largest": "Jupiter",
        "1st from the Sun": "Mercury",
    }),
    sort("science", "Alive?", {
        "Living": ["a tree", "a mouse", "a second cat"], "Not living": ["a stone", "1 brick"],
    }),
    sort("science", "Ice or water?", {
        "Below 0°C": ["−5°C", "−10°C"], "Above 0°C": ["5°C", "20°C"],
    }),
    sort("science", "Hours of sleep", {"Awake": ["at noon"], "Asleep": ["at midnight", "1 a.m."]}),
    order(
        "science",
        ("Start with the planet closest to the Sun", ["Mercury", "Venus", "Earth", "Mars"]),
        ("Biggest first", ["the Sun", "Earth", "the Moon"]),
        ("Slowest first", ["a snail", "a person", "a car"]),
        ("Shortest first", ["5 mm", "2 cm", "1 m"]),
        ("Shortest first", ["a second", "a day on Earth", "a year on Earth"]),
        ("What happens first?", ["egg", "tadpole", "frog"]),
        ("Coldest first", ["January", "April", "July"]),
    ),
    spot(
        "science", "Which one is wrong?",
        ("An ant has 8 legs.", "An ant has 6 legs.", ["A spider has 8 legs.", "A dog has 4 legs."]),
        ("Ice is hot.", "Ice is cold.", ["Fire is hot.", "The Sun is hot."]),
        ("A day has 12 hours.", "A day has 24 hours.", ["A year has 12 months."]),
    ),
    quick(
        "science",
        ("How many legs does an insect have?", ["6", "8", "10"]),
        ("Which moon is a whole circle?", ["a full moon", "a half moon", "a new moon"]),
        ("What does a plant need?", ["water and light", "water", "light"]),
        ("How long does Earth take to go round the Sun?", ["1 year", "1 day", "1 month"]),
        ("Which is a food chain?", ["grass, rabbit, fox", "fox", "grass"]),
        ("Which is a magnet's end?", ["the north pole", "the pole", "the middle"]),
        ("When is it coldest?", ["in January", "in June", "in August"]),
        ("Is 5 cm more than 60 mm?", ["No", "Yes", "They're the same"]),
    ),
]  # fmt: skip

HUMANITIES = [
    match("humanities", "The Olympics, and the next ones", {
        "1992": "1996", "1996": "2000", "2000": "2004", "2004": "2008", "2008": "2012",
        "2012": "2016", "2016": "2021", "2021": "2024",
    }),
    sort("humanities", "It began in ...", {"1800": ["1850", "1899"], "1900": ["1910", "1980"]}),
    order(
        "humanities",
        ("The oldest first", ["1066", "1492", "1969"]),
        (ABC, ["Ghana", "Kenya", "Peru"]),
    ),
]  # fmt: skip

RIGHT = [*ENGLISH, *COMPUTING, *SCIENCE, *HUMANITIES]
