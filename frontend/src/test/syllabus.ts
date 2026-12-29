import type { Subject } from "../features/games/content";
import type { Area, Syllabus } from "../features/syllabus/syllabus";

/**
 * A made-up list, as long and as uneven as a real one can be. Never put a real objective here, not even one:
 * those live only in the server's data file.
 */
type Line = string | { together: string };

const topic = (name: string, code: string, lines: Line[]): Area["topics"][number] => ({
  name,
  objectives: lines.map((line, i) => ({
    code: `${code}.${String(i + 1).padStart(2, "0")}`,
    words: typeof line === "string" ? line : line.together,
    practice: typeof line === "string" ? "game" : "together",
  })),
});

const areas = (year: number): Area[] => {
  const code = (letters: string) => `${String(year)}${letters}`;
  return [
    {
      name: "Numbers in the mud",
      topics: [
        topic("Counting footprints", code("Dd"), [
          "Count the footprints a herd left on the beach before the tide came in",
          "Say which of two trails has more footprints",
          "Guess how many toes are hiding in the mud, then wash them and count",
          "Follow a trail backwards to the nest",
          { together: "Make a trail in the garden with wet feet, and count it before it dries" },
        ]),
        topic("Sharing leaves", code("Dl"), [
          "Share a pile of leaves between hungry long-necks so that nobody grumbles",
          "Say how many leaves are left over for the beetles",
          "Find two herds that eat the same amount",
          "Pack leaves into baskets for a long walk, with the same number in every basket",
        ]),
        topic("Parts of an egg", code("Dp"), [
          "Name the parts of an egg that has cracked",
          "Put three pieces of shell back together to make a whole egg",
          "Say which piece of shell is bigger, and explain how you know when both of them come from eggs of the very same size here",
          "Find half of a nest",
          "Match a piece of shell to its picture",
          { together: "Cut a boiled egg into equal parts, and talk about what you see" },
        ]),
        topic("Adding up a very big herd", code("Dh"), [
          "Join two herds at the river and say how many there are now",
          "Work out how many stayed behind on the hill",
          "Check an answer by sending the herd home again",
          "Add a baby to every family without counting everyone again",
          "Spot when somebody has been counted twice",
          "Count a herd in twos while it walks",
          "Say which herd is bigger without counting either of them",
          "Split a herd over two hills, in as many ways as you can find",
          "Find out how many legs are in the river when only the backs can be seen",
          "Guess first, then count",
          "Write down a herd so that a friend who wasn't there can build it with stones",
          "Work out how many are missing at breakfast",
          "Say what happens to a herd when nobody joins and nobody leaves",
        ]),
        topic("Egg money", code("Dm"), [
          { together: "Play shop with real stones from the garden" },
        ]),
      ],
    },
    {
      name: "Shapes and sizes",
      topics: [
        topic("Shapes of shells", code("Zs"), [
          "Name a shell by the number of its corners",
          "Find the shells that look the same when they're folded",
          "Turn a shell without changing its shape",
          "Sort bones into flat ones and round ones",
          { together: "Build a cave from boxes, and say which shapes it has" },
        ]),
        topic("Long necks and short necks", code("Zn"), [
          "Put necks in order, from the shortest to the longest",
          "Measure a tail in footsteps",
          "Choose between a claw, a leg and a whole dinosaur for measuring something",
          { together: "Measure your own arms, and find a dinosaur bone that's just as long" },
        ]),
        topic("Where the river bends", code("Zr"), [
          "Tell a friend how to get from the volcano to the river",
          "Find the nest on a map that has squares",
          "Turn left at the third fern",
        ]),
        topic("Time for a nap", code("Zt"), [
          "Say how long a stegosaurus slept",
          "Read the sun and say whether it's breakfast or supper",
          "Put a dinosaur's day in order",
          "Work out when the egg will hatch if it was laid on a Tuesday and takes three weeks",
          "Say which nap was the longest",
        ]),
      ],
    },
    {
      name: "Finding out",
      topics: [
        topic("What feathers are worth, order and flapping", code("Wq"), [
          "Put everything with feathers on one side",
          "Think of a rule, and let someone else find it",
          "Say what doesn't belong, and why",
          "Sort the same bones in two different ways",
        ]),
        topic("Drawings in the sand", code("Wc"), [
          "Draw one stone for each dinosaur that came to drink",
          "Read a drawing and say which day was the busiest at the river",
          "Say what the drawing can't tell you",
          { together: "Ask everyone at home for their favourite dinosaur, and draw the answers" },
        ]),
        topic("Will it rain on the hill?", code("Wr"), [
          "Say whether something will surely happen, might happen or can never happen",
          { together: "Throw a painted stone twenty times, and write down how it lands" },
        ]),
      ],
    },
  ];
};

export const madeUp = (year = 3, subject: Subject = "maths"): Syllabus => ({
  curriculum: "Made-up Primary",
  edition: "Version 9.9, May 2099",
  notice:
    "These are our own words for a made-up list. Nobody at the Made-up School has checked or approved this app.",
  subject,
  year,
  areas: areas(year),
});
