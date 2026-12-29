"""A spark makes each idea another one: a place, a helper and a turn in the story (MAKE-3, D-33).

Code picks it, because an AI that's asked the same thing again tells the same story again. Every
place has to suit any country and any faith. No brands, no real people, and nobody gets hurt.
"""

from collections.abc import Collection, Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from random import Random
from uuid import UUID

from app import clock
from app.making.names import names_in
from app.making.parts import Spark

SETTINGS = (
    "In a bakery before sunrise, a baker gets trays of rolls ready.",
    "At a busy market, a stallholder fills baskets with fruit.",
    "On a space station, the captain packs supplies for a long trip.",
    "On a treasure hunt, an explorer follows clues from island to island.",
    "Before a football final, a coach gets both teams ready.",
    "On a night train, the conductor checks every carriage.",
    "In a zoo kitchen, a keeper packs lunch boxes for the animals.",
    "With an old pirate map, a sailor looks for a buried chest.",
    "In a lighthouse, the keeper gets ready for a foggy night.",
    "At a mountain post office, a postal worker sorts a hill of parcels.",
    "In a robot workshop, an inventor builds a robot that helps at home.",
    "On a submarine, a diver makes a map of the sea floor.",
    "At a busy airport, a loader puts every bag on the right plane.",
    "In a greenhouse, a gardener gets young plants ready to go outside.",
    "In a big old library, a librarian puts piles of books back in place.",
    "At a harbour, a crane driver loads the boats before the tide turns.",
    "In an ice cream shop, the owner gets ready for the hottest day of the year.",
    "In a snowy mountain hut, a guide packs for a long climb.",
    "In a toy workshop, a toymaker mends old toys.",
    "In a dinosaur museum, a scientist puts old bones back together.",
    "On a farm at harvest time, a farmer loads crates of vegetables.",
    "In a jungle camp, a scientist writes down every animal that walks past.",
    "On a long desert trip, a guide shares out the water and the fruit.",
    "In a restaurant kitchen, a cook gets a very big order ready.",
    "In a bicycle shop, a mechanic gets bikes ready for a big ride.",
    "On a river boat, the captain brings parcels to every village.",
    "In a tailor's shop, a tailor gets costumes ready for a school play.",
    "At a school fair, a teacher sets up the stalls.",
    "In a weather station, a forecaster puts the week's reports in order.",
    "At an animal rescue centre, a vet looks after new arrivals.",
    "In a castle kitchen, a cook gets ready for a great feast.",
    "At a fire station, the crew gets everything ready for the next call.",
    "On a mountain railway, a driver brings food to the villages.",
    "In a garden full of beehives, a beekeeper fills jars of honey.",
    "In a deep cave, an explorer marks the way back out.",
    "In a city under the sea, a builder puts up new houses.",
    "On the Moon, an astronaut plants the first garden.",
    "In a biscuit factory, a packer fills one box after another.",
    "At a kite festival, a kite maker gets every kite ready to fly.",
    "In a village of tree houses, a builder hangs up rope bridges.",
    "In a detective's office, a detective looks through a pile of clues.",
    "At a swimming pool, a coach gets the teams ready for a relay.",
    "In a recycling centre, a worker sorts what others have thrown away.",
    "At a lost property office, a clerk looks for the owner of every bag.",
    "On a turtle beach, a ranger looks after the nests.",
    "In a flower shop, a florist ties bunches for a big wedding.",
    "In a tea house, the owner serves a long line of guests.",
    "At the South Pole, a researcher packs sledges for the next camp.",
    "In a hospital for teddy bears, a doctor gives every bear a bandage.",
    "In a grand hotel, the manager hands out the keys.",
    "On a building site, a builder checks every delivery.",
    "In a pottery, a potter fills the shelves with bowls and cups.",
    "At a bus station, a driver plans the first trip of the day.",
    "In a shoe shop, the owner puts muddled pairs back together.",
)

TWISTS = (
    "{helper}, the new helper, keeps making the same mistakes.",
    "One delivery has to be exactly right, and {helper} checks it last.",
    "Two teams race to finish first, and {helper}'s team is in a hurry.",
    "The wind has mixed everything up, and {helper} puts it right again.",
    "It's {helper}'s first day, and nobody has explained how it works.",
    "{helper} has left a list with some wrong lines in it.",
    "Somebody has muddled the labels, and {helper} wants to put them right.",
    "Each right answer opens the next door, and {helper} goes first.",
    "An important visitor comes soon, and {helper} still finds mistakes.",
    "{helper} says that it's all done, but some of it isn't right.",
    "A new machine does half of the work, and {helper} finds what it gets wrong.",
    "Something has gone missing, and {helper} follows the trail to find it.",
    "{helper} and a friend don't agree, and only one of them can be right.",
    "The lights went out halfway, so {helper} has to check everything again.",
)

# Short, and hardly ever a child's own name.
HELPERS = (
    "Pip",
    "Pebble",
    "Biscuit",
    "Moss",
    "Tumble",
    "Bumble",
    "Pickle",
    "Zuzu",
    "Twig",
    "Waffle",
    "Bobbin",
    "Nibs",
    "Tango",
    "Mango",
    "Doodle",
    "Sprout",
)

_NOT_AGAIN_FOR = 12
_FORGET_AFTER = timedelta(hours=24)


@dataclass(frozen=True)
class _Seen:
    settings: tuple[str, ...]
    twist: str
    at: datetime


class Sparks:
    """Gives a family another place each time.

    What they had is only kept in memory. After a restart a place can come back sooner, and that's
    all that can go wrong.
    """

    def __init__(self, rng: Random) -> None:
        self._rng = rng
        self._seen: Mapping[UUID, _Seen] = {}

    def __len__(self) -> int:
        return len(self._seen)

    def next_for(self, parent_id: UUID, nicknames: Collection[str]) -> Spark:
        """A helper with the name of their own child would look as if AI knew it (SAFE-4)."""
        now = clock.now()
        recent = {who: it for who, it in self._seen.items() if it.at > now - _FORGET_AFTER}
        last = recent.get(parent_id, _Seen((), "", now))
        setting = self._one_of(SETTINGS, nicknames, last.settings)
        twist = self._one_of(TWISTS, nicknames, (last.twist,))
        helper = self._one_of(HELPERS, nicknames, ())
        settings = (*last.settings, setting)[-(_NOT_AGAIN_FOR - 1) :]
        self._seen = {**recent, parent_id: _Seen(settings, twist, now)}
        return Spark(setting=setting, helper=helper, twist=twist.format(helper=helper))

    def _one_of(
        self, every: tuple[str, ...], nicknames: Collection[str], had: tuple[str, ...]
    ) -> str:
        nameless = [it for it in every if not names_in(it, nicknames)]
        return self._rng.choice([it for it in nameless if it not in had] or nameless or every)
