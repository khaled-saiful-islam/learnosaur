"""The mistakes that children usually make, for an idea that code writes (MAKE-3, D-33).

They're found by words in the goal, not by its code, so another curriculum gets them too. The first
line that fits counts, so what's special stands above what's general. Each has at least three: an
idea takes two or three of them. They only name what goes wrong, never a question or an answer.
"""

import re

from app.values import Subject

type _Lines = tuple[tuple[str, str], ...]
"""Which goals, and their slips with a semicolon between them"""

_MATHS: _Lines = (
    # Time
    (
        r"time zone",
        "going the wrong way from one place to the next; mixing up morning and evening; "
        "forgetting that the day can change too",
    ),
    (
        r"timetable",
        "reading the wrong row; mixing up when it leaves and when it arrives; "
        "mixing up morning and afternoon",
    ),
    (
        r"calendar",
        "reading the wrong column; counting the first day too; mixing up the day and the date",
    ),
    (
        r"days of the week",
        "leaving one out; swapping two that stand next to each other; "
        "going back to the first one too soon",
    ),
    (
        r"tell the time|exact time|time to five minutes",
        "mixing up the hour hand and the minute hand; taking the hour that comes next; "
        "reading half past as the full hour",
    ),
    (
        r"change one into another|mixed units|past 60",
        "counting as if an hour had 100 minutes; leaving out the smaller unit; mixing up two units",
    ),
    (
        r"units of time|compare seconds|timed in|lengths? of time",
        "mixing up two units; taking the longer time for the shorter one; "
        "choosing a unit that's far too big",
    ),
    # Money
    (
        r"sets of coins",
        "counting the coins instead of what they're worth; "
        "thinking that more coins are always worth more; leaving one coin out",
    ),
    (
        r"money",
        "putting the point in the wrong place; taking the price for the change; "
        "being one coin short",
    ),
    # Shapes and measuring
    (
        r"add up to 180",
        "leaving one angle out; stopping before the last step; "
        "going by how it looks instead of working it out",
    ),
    (
        r"whole, half or quarter turn",
        "mixing up a half turn and a quarter turn; turning the wrong way; stopping too early",
    ),
    (
        r"compare angles with a right angle",
        "judging an angle by how long its lines are; "
        "taking a turned right angle for another kind; mixing up one right angle and two",
    ),
    (
        r"sort angles",
        "judging an angle by how long its lines are; mixing up acute and obtuse; "
        "taking nearly a right angle for a right angle",
    ),
    (
        r"surface area",
        "leaving one face out; counting only the faces you can see; "
        "mixing up the area of one face and of all of them",
    ),
    (
        r"area of right-angled triangles",
        "forgetting to halve; adding the sides instead of multiplying them; using the longest side",
    ),
    (
        r"perimeter|\barea\b",
        "mixing up perimeter and area; adding only two of the sides; leaving one side out",
    ),
    (
        r"radius",
        "mixing up radius and diameter; halving where it should double; "
        "taking the edge for the diameter",
    ),
    (
        r"circle has a centre",
        "taking an oval for a circle; putting the centre too close to the edge; "
        "thinking that some parts of the edge are further away",
    ),
    (
        r"capacity \(",
        "mixing up capacity and volume; counting the walls as space inside; "
        "judging by the outside alone",
    ),
    (
        r"coordinates",
        "swapping the two numbers of a point; starting to count at 1 instead of 0; "
        "going up before going along",
    ),
    (
        r"north|compass",
        "mixing up east and west; turning the wrong way; counting the starting place too",
    ),
    (
        r"flat \(2d\) shapes from solid|solid shapes",
        "taking a flat shape for a solid one; mixing up edges and faces; "
        "forgetting the faces at the back",
    ),
    (
        r"flat shapes|triangles|four-sided|flat and solid",
        "counting one side twice; not knowing a shape when it's turned; "
        "looking at its size instead of its sides",
    ),
    (
        r"with words such as (?:long|heavy|full)|weight with",
        "mixing up more and less; judging by looks alone; comparing only two of the three",
    ),
    (
        r"measur|scale\b|scales\b",
        "reading the wrong mark; mixing up two units; starting at 1 instead of 0",
    ),
    # Data and chance
    (
        r"\bmode\b|\bmedian\b",
        "mixing up mode and median; forgetting to put the numbers in order first; "
        "leaving one number out",
    ),
    (
        r"\bdata\b",
        "mixing up most and least; reading the wrong row; counting one thing twice",
    ),
    (
        r"regular or random",
        "calling a pattern random too soon; looking only at how it begins; "
        "seeing a rule where there isn't one",
    ),
    (
        r"\bchances?\b|likely|happen together",
        "mixing up what might happen and what will happen; "
        "thinking that something rare can never happen; choosing what they'd like to happen",
    ),
    # Percentages, fractions and decimals
    (
        r"proportion compares",
        "comparing with the other part instead of the whole; "
        "swapping the two numbers of a ratio; counting the whole as one of the parts",
    ),
    (
        r"\bproportion\b|\bratios?\b",
        "adding the same number instead of multiplying; "
        "changing only one of the two amounts; swapping the two amounts",
    ),
    (
        r"percentage",
        "mixing up 5% and 50%; taking the percentage itself for the amount; "
        "counting out of ten instead of out of a hundred",
    ),
    (
        r"round (?:two|three|numbers)",
        "rounding down where it should go up; rounding to the wrong place; "
        "looking at the first digit instead of the next one",
    ),
    (
        r"(?:divide|numbers) by 10 |by 10,",
        "moving the digits the wrong way; moving them one place too few; "
        "losing the zero that holds a place",
    ),
    (
        r"tenths|hundredths",
        "mixing up tenths and hundredths; thinking that more digits make a larger number; "
        "losing the zero that holds a place",
    ),
    (
        r"decimals? .*(?:number of decimal places|by whole)|one decimal place by",
        "putting the decimal point in the wrong place; "
        "lining up the last digits instead of the decimal point; forgetting what was carried",
    ),
    (
        r"add and take away fractions",
        "adding the bottom numbers too; leaving one of the parts out; "
        "adding where it should take away",
    ),
    (
        r"multiply and divide fractions",
        "multiplying the bottom number too; mixing up multiplying and dividing; "
        "swapping the top and the bottom number",
    ),
    (
        r"(?:compare|order) (?:and order )?(?:decimals|fractions|one-place)|sizes of 1/4"
        r"|each part smaller",
        "thinking that a larger bottom number makes a larger fraction; "
        "looking only at the top numbers; "
        "putting two that are close together the wrong way round",
    ),
    (
        r"worth the same|simplest form",
        "changing only the top number; adding to both numbers instead of multiplying them; "
        "mixing up the top and the bottom number",
    ),
    (
        r"quarter|\bthird\b|fraction",
        "making parts that aren't equal; mixing up the top and the bottom number; "
        "taking the number of parts for the amount",
    ),
    (
        r"\bhalf\b|\bhalves\b|two equal parts",
        "making two parts that aren't equal; doubling instead of halving; being one out",
    ),
    # Numbers
    (
        r"\bodd\b",
        "looking at the first digit instead of the last; "
        "calling it even because one of its digits is; skipping a number",
    ),
    (
        r"below (?:zero|0)",
        "forgetting the minus sign; going the wrong way at zero; counting zero twice",
    ),
    (
        r"pattern|equal steps",
        "looking only at the first step; changing the size of the step halfway; "
        "going one step too far",
    ),
    (
        r"count on",
        "counting the first number too; changing the size of the step halfway; "
        "leaving out a number",
    ),
    (
        r"1st, 2nd",
        "counting from the wrong end; being one place out; mixing up 2nd and 3rd",
    ),
    (
        r"zero means",
        "counting an empty place as one; leaving zero out; starting to count at 1",
    ),
    (
        r"numbers and their names",
        "swapping the digits; leaving out a zero; mixing up two names that look alike",
    ),
    (
        r"bigger or smaller|compare numbers",
        "looking only at the last digit; swapping the digits; "
        "putting two neighbours the wrong way round",
    ),
    (
        r"digit .* is worth|split them",
        "swapping two digits; losing the zero that holds a place; "
        "reading a digit without looking at its place",
    ),
    # Calculating
    (
        r"\bdouble\b",
        "adding two instead of doubling; halving instead of doubling; being one out",
    ),
    (
        r"pairs of numbers that make 10$",
        "being one too few; being one too many; using the same number twice",
    ),
    (
        r"pairs of numbers that make",
        "making one ten too many; being one too few; swapping two digits",
    ),
    (
        r"order of operations|set order|brackets",
        "working from left to right, whatever the signs say; adding before multiplying; "
        "using a number twice",
    ),
    (
        r"rule of arithmetic",
        "changing the order where that isn't allowed; leaving one of the numbers out; "
        "adding where it should multiply",
    ),
    (
        r"\bprime\b",
        "calling every odd number prime; counting 1 as a prime number; missing one of the factors",
    ),
    (
        r"\bcube numbers\b",
        "multiplying by 3 instead of by itself; stopping at the square number; "
        "being one layer short",
    ),
    (
        r"\bsquare numbers\b",
        "doubling a number instead of multiplying it by itself; being one row short; "
        "adding instead of multiplying",
    ),
    (
        r"into (?:exactly|a number)|goes into",
        "looking at the wrong digits; testing only half of the rule; taking nearly for exactly",
    ),
    (
        r"factors",
        "mixing up multiples and factors; leaving out the number itself; "
        "stopping before the last one",
    ),
    (
        r"multiplying and dividing are linked",
        "mixing up multiplying and dividing; being one row short; taking away instead of dividing",
    ),
    (
        r"times table|multiply",
        "adding instead of multiplying; being one row short; counting one row too many",
    ),
    (
        r"dividing as|divide",
        "making groups that aren't equal; mixing up how many groups and how many in each; "
        "stopping one group too early",
    ),
    (
        r"stand for",
        "taking the total for the missing number; adding where it should take away; being one out",
    ),
    (
        r"adding as|taking away as|from 0 to 20|are linked",
        "counting the first number too; adding where it should take away; being one out",
    ),
    (
        r"without carrying",
        "mixing up tens and ones; adding where it should take away; being one out",
    ),
    (
        r"\badd\b|adding",
        "forgetting what was carried; taking away the wrong way round; "
        "adding where it should take away",
    ),
)

_ENGLISH: _Lines = (
    # Order, letters and spelling
    (
        r"abc order|alphabet in order",
        "swapping two neighbours of the alphabet; looking only at the first letter; "
        "starting again from the wrong letter",
    ),
    (
        r"letter of the alphabet",
        "mixing up b and d; mixing up two letters that look alike; "
        "taking the name of a letter for how it's said",
    ),
    (
        r"homophones|often mix up",
        "choosing the twin with the other meaning; "
        "taking the first spelling that comes to mind; "
        "mixing up two words that are one letter apart",
    ),
    (
        r"homonyms",
        "taking the word in its other meaning; using one meaning for both; "
        "missing the clue in the sentence",
    ),
    (
        r"plural|for more than one|more than one thing",
        "adding an -s to every word; leaving the ending off; "
        "using the word for many when there's only one",
    ),
    (
        r"root|word families|where words come from",
        "putting a word in the wrong family; changing the part that should stay the same; "
        "going by how a word begins and not by what it means",
    ),
    (
        r"single or double|long or short vowel",
        "doubling a letter that should stay single; "
        "leaving a letter single that should be doubled; keeping an e that should go",
    ),
    (
        r"prefix|suffix|different endings",
        "choosing the wrong beginning or ending; adding an ending without changing the word; "
        "getting a word that means something else",
    ),
    (
        r"rhyme",
        "thinking that the same ending always rhymes; looking only at the last letter; "
        "missing a rhyme that's spelt in another way",
    ),
    (
        r"syllable",
        "splitting a word in the wrong place; leaving out a part you hardly notice; "
        "counting letters instead of parts",
    ),
    (
        r"direct speech|exact words",
        "leaving out one of the speech marks; "
        "putting speech marks around words that nobody says; "
        "putting the comma on the wrong side",
    ),
    (
        r"apostrophes? .*owns|apostrophes correctly",
        "putting an apostrophe in every word that ends in s; "
        "putting it on the wrong side of the s; leaving it out",
    ),
    (
        r"apostrophe",
        "putting the apostrophe between the two words; leaving it out; "
        "leaving out the wrong letters",
    ),
    (
        r"\bspell|spelling|silent letters|letters for"
        r"|letters? (?:or letters )?(?:are|make|can|that)|same letters|common letters"
        r"|for each sound|letters that fit|two letters",
        "swapping two letters; leaving out a letter that you hardly notice; "
        "writing a word just as it's said",
    ),
    # Verbs
    (
        r"active verbs",
        "losing track of who does it; mixing up who does it and who it happens to; "
        "using the wrong form of the verb",
    ),
    (
        r"modal",
        "mixing up 'must' and 'might'; making something possible look certain; "
        "choosing a word that's too strong",
    ),
    (
        r"irregular past|irregular verbs|irregular ones",
        "adding -ed to every verb; mixing up today and yesterday; changing the wrong letter",
    ),
    (
        r"the past|-ed\b|regular verbs",
        "mixing up now and yesterday; leaving the ending off; using two times in one sentence",
    ),
    (
        r"'to be'|who or what does it|verb forms|standard english",
        "using a verb that doesn't fit who does it; mixing up one and many; "
        "changing the time in the middle of a sentence",
    ),
    (
        r"verb (?:before or )?after|before or after what someone says|verb before",
        "always choosing 'said'; choosing a word that doesn't fit the mood; "
        "mixing up asking and answering",
    ),
    # Sentences and punctuation
    (
        r"question mark|exclamation mark|type of sentence|right punctuation mark",
        "ending a question with a full stop; forgetting the mark at the end; "
        "forgetting the capital letter at the start",
    ),
    (
        r"statements|commands",
        "taking a command for a question; going by the first word alone; "
        "putting the words in the wrong order",
    ),
    (
        r"full stop|capital letter|begins and ends",
        "forgetting the capital letter; leaving out the full stop; "
        "letting two sentences run into one",
    ),
    (
        r"\bcommas?\b|colons|punctuation",
        "leaving out a comma that's needed; putting one where nobody pauses; using the wrong mark",
    ),
    (
        r"relative pronouns",
        "using 'which' for a person; adding the detail to the wrong word; "
        "leaving the sentence half finished",
    ),
    (
        r"pronoun",
        "leaving it open who is meant; using a verb that doesn't fit; mixing up one and many",
    ),
    (
        r"preposition",
        "mixing up where and when; choosing the opposite word; "
        "using one that people don't use there",
    ),
    (
        r"clause|connective|join|linking words|sentences with 'and'",
        "choosing a joining word that doesn't fit; "
        "mixing up the reason and what comes of it; taking half a sentence for a whole one",
    ),
    (
        r"'a' or 'an'|'the', 'a' and 'an'",
        "using 'a' where it should be 'an'; going by the wrong word; leaving the little word out",
    ),
    (
        r"how many or how much|you can count|can or can't count",
        "using the word for one thing with many; "
        "choosing a word that says too much or too little; using a verb that doesn't fit",
    ),
    (
        r"comparing, such",
        "using 'more' and -er together; comparing two things as if there were three; "
        "adding the ending to every word",
    ),
    (
        r"start of a sentence|start a sentence|start sentences|sentence openings",
        "choosing a start that doesn't fit what comes next; mixing up when and where; "
        "starting every sentence in the same way",
    ),
    (
        r"simple sentences|clear sentences|short sentences",
        "leaving out the verb; putting the words in the wrong order; "
        "letting two sentences run into one",
    ),
    # Words and what they mean
    (
        r"figurative|sayings|idioms",
        "taking a saying word for word; mixing up two sayings; missing what's being compared",
    ),
    (
        r"new words?|new phrases",
        "guessing from the first letters alone; taking the meaning they know already; "
        "missing the clue in the rest of the sentence",
    ),
    (
        r"same meaning|same or nearly|shade of meaning|small differences"
        r"|ones that are used too often|fine differences|more effect|text stronger",
        "choosing a word that's too strong; choosing a word that nearly fits; taking the opposite",
    ),
    (
        r"\bnouns?\b|\bverbs?\b|adjectives?|adverbs?|word classes",
        "going by where a word stands and not by what it does; "
        "taking a describing word for a naming word; picking the longest word",
    ),
    (
        r"belong to a topic|words of a topic|set phrases",
        "using a word from another topic; mixing up two words that often stand together; "
        "choosing an everyday word where there's a special one",
    ),
    # Texts
    (
        r"facts from opinions",
        "taking a strong opinion for a fact; "
        "thinking that a surprising fact must be an opinion; going by whether they agree",
    ),
    (
        r"order in which|comes first, next|events in order|guess the next",
        "swapping two events that are close together; starting in the middle; "
        "putting what comes of it before the reason",
    ),
    (
        r"telling a story|narrator",
        "taking the main character for the one who tells it; "
        "mixing up 'I' in the story and 'I' in what someone says; going by the title alone",
    ),
    (
        r"paragraph|similar ideas|index|contents page",
        "putting an idea in the wrong place; going by one word and not by the whole idea; "
        "splitting what belongs together",
    ),
    (
        r"fiction|genre|kinds of stories|poems|features|in a book|in a text, including"
        r"|simple stories|time or another place|like real life",
        "going by the title alone; taking a made-up text for a true one; "
        "mixing up two kinds that are close to each other",
    ),
    (
        r"\btexts?\b|understand the words|captions|theme",
        "choosing what's likely but isn't in the text; mixing up who did what; "
        "stopping after the first sentence",
    ),
)

_SCIENCE: _Lines = (
    (
        r"plant|animal|living|habitat|food chain|body|skeleton|organ",
        "going by looks and not by how it lives; swapping who eats and who is eaten; "
        "taking something that moves for something alive",
    ),
    (
        r"material|solid|liquid|\bgas|dissolv|mixture|melt|substance",
        "mixing up a thing and what it's made of; "
        "taking a change that goes back for one that doesn't; "
        "thinking that what you can't see is gone",
    ),
    (
        r"force|gravity|friction|\bmass\b|float|speed",
        "thinking that heavy things always sink; getting the direction of the push wrong; "
        "forgetting a force that you can't see",
    ),
    (
        r"light|shadow|mirror",
        "taking something shiny for something that gives light; "
        "putting the shadow on the wrong side; "
        "thinking that a shadow always has the same length",
    ),
    (
        r"circuit|electric|magnet",
        "leaving a gap in the circuit; thinking that every metal is magnetic; "
        "mixing up what lets electricity through and what doesn't",
    ),
    (
        r"moon|\bsun\b|planet|stars?\b|day and night",
        "mixing up what turns and what goes round; "
        "putting two steps of a cycle the wrong way round; "
        "thinking that the Sun moves around us",
    ),
    (
        r"earth|water|rock|weather|soil|fossil",
        "putting two steps the wrong way round; mixing up two kinds that look alike; "
        "thinking that the Earth never changes",
    ),
    (
        r"\bsounds?\b|vibrat|\bpitch\b",
        "mixing up loud and high; mixing up quiet and low; "
        "thinking that a bigger thing is always louder",
    ),
)

_COMPUTING: _Lines = (
    (
        r"\binputs?\b|\boutputs?\b|hardware|software",
        "mixing up what goes in and what comes out; mixing up a machine and what runs on it; "
        "thinking that a computer can guess what you mean",
    ),
    (
        r"algorithm|instruction|program|repeat|loop|debug|sequence",
        "leaving out a step; swapping two steps; repeating something once too often",
    ),
    (
        r"\bdata\b|table|record|sort",
        "putting something in the wrong group; reading the wrong row; counting one thing twice",
    ),
    (
        r"network|internet|web|device|message",
        "mixing up the internet and one website; sending something to the wrong place; "
        "forgetting a device on the way",
    ),
    (
        r"robot|computer",
        "mixing up what goes in and what comes out; "
        "thinking that a computer can guess what you mean; "
        "mixing up a machine and what runs on it",
    ),
)

_LINES: dict[Subject, _Lines] = {
    "maths": _MATHS,
    "english": _ENGLISH,
    "science": _SCIENCE,
    "computing": _COMPUTING,
    "humanities": (),
}
USUAL: dict[Subject, tuple[str, ...]] = {
    "maths": (
        "being one out",
        "mixing up two numbers",
        "stopping one step too early",
    ),
    "english": (
        "taking the first answer that looks right",
        "mixing up two words that look alike",
        "missing one small word that changes everything",
    ),
    "science": (
        "going by looks alone",
        "mixing up a reason and what comes of it",
        "taking something that's often true for something that's always true",
    ),
    "computing": (
        "leaving out a step",
        "swapping two things that look alike",
        "mixing up two words for nearly the same thing",
    ),
    "humanities": (
        "mixing up what came first and what came later",
        "taking an opinion for a fact",
        "thinking that everyone lives in the same way",
    ),
}
"""For a goal that none of the lines above fits"""


def slips_for(subject: Subject, words: str) -> tuple[str, ...]:
    """At least three, for a goal in these words"""
    goal = words.casefold()
    found = (tuple(it.split("; ")) for pattern, it in _LINES[subject] if re.search(pattern, goal))
    return next(found, USUAL[subject])
