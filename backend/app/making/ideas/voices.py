"""How an idea is put into words (MAKE-3, D-33).

A spark changes what happens in the story. Without a voice every idea was still built the same way:
"Practise ... Build in Pip's usual slips ... Start with ..., and end with ...". So code also picks
the shape of the sentences. AI puts its own content where the dots are.
"""

from dataclasses import dataclass
from random import Random, SystemRandom

PRACTISE = (
    "Practise …, as ….",
    "Every job here is about …: ….",
    "To help, children have to …, with ….",
    "All of it is practice for …, from … to ….",
    "It's the right place for …, because every … needs it.",
    "Give … a real use here: ….",
    "What counts is …, so use ….",
    "Whoever helps needs …, and meets it as … and as ….",
    "Fill it with …, in the shape of ….",
)
MISTAKES = (
    "{helper}'s usual slips are the traps: … and ….",
    "Wrong choices come from real mistakes, such as … or ….",
    "Set traps for children who … or who ….",
    "Make it tempting to …, or to ….",
    "Again and again, {helper} …, and sometimes ….",
    "Hide two mistakes that look right at first: … and ….",
    "Watch out for …, and for ….",
    "It's easy to … here, so let {helper} do that, and also ….",
    "Nearly right isn't right: … and … should both turn up.",
)
HARDER = (
    "Begin with …, move on to …, and keep … for the very end.",
    "The first few are …, and the last ones ….",
    "Let it grow from … to …, and finish the story with ….",
    "Open with …, and halfway through bring in ….",
    "After a few …, mix in …, until ….",
    "Stay with … for a while, and only then ….",
    "Save the hardest for last: ….",
    "Each step asks a bit more: first …, then …, then ….",
    "Once … feels easy, ask for ….",
)
# The story always comes first, because the rest talks about it.
ORDERS = (
    ("story", "practise", "mistakes", "harder"),
    ("story", "practise", "harder", "mistakes"),
    ("story", "mistakes", "practise", "harder"),
)


@dataclass(frozen=True)
class Voice:
    practise: str
    mistakes: str
    harder: str
    order: tuple[str, ...]


_rng = SystemRandom()


def a_voice(rng: Random = _rng) -> Voice:
    return Voice(rng.choice(PRACTISE), rng.choice(MISTAKES), rng.choice(HARDER), rng.choice(ORDERS))
