import type { GameType, Subject } from "../games/content";

/** "Make a Maths game", "Make an English game" */
export const aOrAn = (word: string) => (/^[AEIOU]/.test(word) ? "an" : "a");

/**
 * Something to write about each subject, for whoever has no idea yet. Children learn it in every
 * year: "their and there" is for Year 4, so a parent of a younger child wouldn't get it.
 */
export const EXAMPLES: Record<Subject, string> = {
  maths: "adding numbers, with a dinosaur who collects eggs",
  english: "words that are hard to spell, with a dinosaur who writes letters",
  science: "what plants need, with a dinosaur who has a garden",
  computing: "steps in the right order, with a dinosaur who bakes",
  humanities: "homes long ago, with a dinosaur who digs things up",
};

/** How a game is played, to finish the sentence "…, played by" */
export const WAYS: Record<GameType, string> = {
  sort: "sorting",
  match: "matching",
  order: "putting things in order",
  spot: "spotting the mistake",
  quick: "answering fast",
};
export const ANY_WAY = "whatever fits best";
