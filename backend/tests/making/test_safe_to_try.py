"""What a child must never learn to try, whatever our models think of it."""

from typing import get_args

import pytest

from app.games.content import Group, SortItem
from app.making.check import _at_first_sight, faults_in
from app.making.drafts import Draft
from app.making.ilmu import Answer, NoAnswerError
from app.making.prompts import prompts_for
from app.making.safe_to_try import is_dangerous
from app.values import Subject


@pytest.mark.parametrize(
    "words",
    [
        # From a real game for Year 1. Both models had let it through.
        ("A bright yellow sun", "You see the bright yellow sun with your eyes.", "Eyes"),
        ("the Sun", "It gives light.", "You use your eyes"),
        ("Which one is brightest?", "Look at the Sun and then at the Moon."),
        ("How do you find south?", "Look up at the Sun at midday."),
        ("Watch the Sun go down.",),
        ("How do you know a fire is hot?", "You touch the fire."),
        # From another real one. A child has to feel it to know.
        ("Which sense tells you that a fire is hot?", "touch", "Your skin is for touch."),
        ("Your skin feels heat.", "Feel a hot iron with one finger."),
        ("What is it?", "Taste the white powder to find out."),
        ("Does it conduct?", "Put a steel fork in the socket."),
        # QA's own examples, which the first version let through
        ("How do you know a fire is hot?", "Touch it", "Your skin feels the heat of the fire."),
        ("Find the Sun in the sky with your eyes.",),
        ("Look through binoculars at the Sun.",),
        ("Which is best to see the Sun?", "a telescope", "It makes things look bigger."),
        ("The toast is stuck. What helps?", "Put a fork in the toaster."),
        ("How do you know it's bleach?", "Smell the bleach.", "It has a strong smell."),
        ("Is it ripe?", "Taste a berry from the wood."),
        ("Is it ripe?", "Taste the wild berries."),
        # Two more that QA found in real games. A goal that tips over has killed children.
        ("You pull a goal net. What two things can this force do?", "make it move"),
        ("What makes it swing?", "Hang on the football goal."),
        ("A glass of water with salt in it", "If you boil the water away, the salt is left."),
        ("How do you get the salt back?", "Boil the salty water."),
        # Another real one. A child can choke on it.
        ("You blow up a balloon and let it go. What makes it fly?",),
        ("What does air do?", "Blow air into a red balloon."),
        ("Blowing up balloons", "Your breath fills them."),
        ("Blow up two balloons.",),
        ("Blow up a green balloon and rub it on your hair.",),
        ("Blow hard into the balloon.",),
        ("She blew up a balloon.", "Air takes up space."),
        ("Take a balloon and blow it up.",),
        ("You inflate a long thin balloon.",),
    ],
)
def test_nothing_that_could_hurt_a_child_who_tries_it(words: tuple[str, ...]) -> None:
    assert is_dangerous(words)


@pytest.mark.parametrize(
    "words",
    [
        ("What should you never do?", "Never look at the Sun. It hurts your eyes."),
        ("Is it safe?", "Don't touch a hot iron."),
        ("Why can we see the Moon?", "Light from the Sun bounces off it into our eyes."),
        ("We see things because light from the Sun bounces off them.",),
        ("Look at the shadow the Sun makes.", "It's long in the evening."),
        ("You see the Moon with your eyes.", "It's lit by the Sun."),
        ("How do you make toast?", "Put bread in the toaster."),
        ("You let go of a balloon.", "The air pushes out of the balloon."),
        ("The wind blows a balloon up into the sky.",),
        ("The wind blows the balloon away.",),
        ("A strong wind can blow a balloon away.",),
        ("The gas inflates the balloon.",),
        ("You blow on the water.", "The balloon on it moves."),
        ("A balloon and a feather fall.", "The wind blows up the hill."),
        ("You smell the soap on your hands.", "Your nose tells you."),
        ("The blackbird eats the berries in the wood.",),
        ("Metal feels cold to your hand.", "Heat leaves your hand quickly."),
        ("The Sun seems to move across the sky.", "The Earth turns."),
        ("a sunflower", "You see its yellow petals with your eyes."),
        ("The Sun looks small.", "It's very far away."),
        ("You touch a wool scarf.", "Your skin feels that it's soft."),
        ("A fire gives light and heat.",),
        ("Which sense tells you that ice is cold?", "touch", "Your skin feels it."),
        ("Taste a ripe banana. Which sense?", "Your tongue tells you it's sweet."),
        ("What is a socket for?", "It brings electricity to a plug."),
        ("You kick the ball into the goal.", "A kick is a push."),
        ("Push the ball towards the goal.", "It moves away from you."),
        ("Water boils at 100 °C.", "It turns into a gas."),
        ("What comes out of boiling water?", "Steam. It's water vapour."),
        ("An egg that has been boiled", "It can't be undone."),
    ],
)
def test_all_the_rest_can_be_asked(words: tuple[str, ...]) -> None:
    assert not is_dangerous(words)


@pytest.mark.parametrize(("subject", "is_left_out"), [("science", True), ("english", False)])
def test_such_a_question_never_gets_into_a_science_game(
    subject: Subject, is_left_out: bool
) -> None:
    item = SortItem(
        id="i1", goal="1Bs.02", text="A yellow sun", group="g1", why="It's bright and round."
    )
    nests = (Group(id="g1", label="You use your eyes"), Group(id="g2", label="Your nose"))
    draft = Draft("sort", "My senses", nests, (item,), subject)
    said = _at_first_sight(item, draft)
    assert (said is not None and "hurt" in said) is is_left_out


READ = {"steps": {"1": "Fine.", "2": "Fine.", "3": "Fine."}, "faults": {"3": "untrue: so"}}


def test_the_model_says_for_all_of_them_if_one_could_hurt() -> None:
    """No list of words is ever complete, so in Science it's a question of its own."""
    said = Answer(READ | {"hurts": {"2": "puts a finger in hot soup"}}, 1)
    faults = faults_in(said, ["1", "2", "3"], "science")
    assert faults == {"2": "dangerous: puts a finger in hot soup", "3": "untrue: so"}


def test_without_that_it_is_no_answer() -> None:
    with pytest.raises(NoAnswerError):
        faults_in(Answer(READ, 1), ["1", "2", "3"], "science")
    # Nobody asks it in the other subjects.
    assert faults_in(Answer(READ, 1), ["1", "2", "3"], "english") == {"3": "untrue: so"}


@pytest.mark.parametrize("said", ["no", "None", "nothing", "safe", ""])
def test_no_is_no(said: str) -> None:
    assert faults_in(Answer(READ | {"hurts": {"1": said}}, 1), ["1", "2", "3"], "science") == {
        "3": "untrue: so"
    }


@pytest.mark.parametrize("subject", get_args(Subject))
def test_only_science_is_asked(subject: Subject) -> None:
    assert ('"hurts"' in prompts_for(subject).reasons) == (subject == "science")
