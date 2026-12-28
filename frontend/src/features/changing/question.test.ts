import { expect, test } from "vitest";
import { SAMPLES } from "../../test/samples";
import type { GameContent } from "../games/content";
import {
  contentOf,
  isSame,
  onTopOf,
  problemsIn,
  questionIn,
  tidy,
  type Question,
} from "./question";

const QUICK: Question = {
  type: "quick",
  item: {
    id: "i1",
    ask: "7 + 8",
    say: "7 plus 8",
    choices: ["14", "15"],
    answer: 1,
    why: "Double 7, and one more.",
    goal: "3Ni.04",
  },
};
const quick = (part: Partial<typeof QUICK.item>): Question => ({
  type: "quick",
  item: { ...QUICK.item, ...part },
});

test("every question of every sample can be found, and is ready to save as it is", () => {
  const idsIn = (content: GameContent) =>
    (content.type === "match" ? content.pairs : content.items).map(({ id }) => id);
  for (const { title, content } of SAMPLES)
    for (const id of idsIn(content)) {
      const question = questionIn(content, id);
      if (!question) throw new Error(`${title} has no ${id}`);
      expect(question.item.id).toBe(id);
      expect(problemsIn(question)).toEqual({});
      expect(idsIn(contentOf(question))).toEqual([id]);
    }
  const [first] = SAMPLES;
  expect(first && questionIn(first.content, "gone")).toBeNull();
});

test("two questions are the same if a parent sees the same", () => {
  expect(isSame(QUICK, quick({ ask: "  7 + 8 " }))).toBe(true);
  // An é can be one letter or two.
  expect(isSame(quick({ why: "caf\u00e9" }), quick({ why: "cafe\u0301" }))).toBe(true);
  // The server clears this when the words it belongs to change. Nobody sees it.
  expect(isSame(QUICK, quick({ say: null }))).toBe(true);
  expect(isSame(QUICK, quick({ answer: 0 }))).toBe(false);
  expect(isSame(QUICK, quick({ choices: ["15", "14"] }))).toBe(false);
  expect(isSame(QUICK, quick({ why: "Count on." }))).toBe(false);
});

test("what's sent has no spaces around it, and keeps everything else", () => {
  const { item } = tidy(quick({ ask: " 7 + 9\n", choices: ["16 ", " 15"], answer: 0 }));
  expect(item).toEqual({ ...QUICK.item, ask: "7 + 9", choices: ["16", "15"], answer: 0 });
});

test("empty boxes and long words are named one by one", () => {
  const wrong = quick({ ask: "a".repeat(81), choices: ["14", "  "], why: "w".repeat(162) });
  expect(problemsIn(wrong)).toEqual({
    ask: "That's 1 letter too long.",
    "choices.1": "Write something here.",
    why: "That's 2 letters too long.",
  });
  // As the server counts: an emoji is one letter, and spaces around the words don't count.
  expect(problemsIn(quick({ ask: `${"🥚".repeat(80)}  ` }))).toEqual({});
});

test("the right line of a slip is checked too", () => {
  const item = { id: "i1", ask: "Look", lines: ["2 + 2 = 4", ""], wrong: 1, fix: "", why: "Yes" };
  expect(Object.keys(problemsIn({ type: "spot", item }))).toEqual(["lines.1", "fix"]);
});

test("their own words on top of a newer version: the voice never reads what isn't there", () => {
  const theirs = quick({ ask: "8 + 7", say: null, goal: "3Ni.05" });
  const say = (mine: Question, newest = theirs) => onTopOf(newest, QUICK, mine).item.say;
  // New words have no words of their own for the voice.
  expect(say(quick({ ask: "7 + 9" }))).toBeNull();
  // The words it was made for are still there.
  expect(say(quick({ answer: 0 }))).toBe("7 plus 8");
  expect(say(quick({ ask: "8 + 7 " }), quick({ ask: "8 + 7", say: "8 plus 7" }))).toBe("8 plus 7");
  // Everything else a parent can't see comes from the newest one, and what they wrote stays.
  const { item } = onTopOf(theirs, QUICK, quick({ ask: "7 + 9", answer: 0 }));
  expect(item).toMatchObject({ ask: "7 + 9", answer: 0, goal: "3Ni.05" });
});

test("a pair stays on the table where it lies now", () => {
  const pair = { id: "p1", left: "1/2", right: "2/4", why: "Halves", say: "one half" };
  const was: Question = { type: "match", item: pair };
  const newest: Question = { type: "match", item: { ...pair, right: "5/10", table: 2 } };
  const mine: Question = { type: "match", item: { ...pair, why: "Both are a half." } };
  expect(onTopOf(newest, was, mine).item).toEqual({ ...mine.item, table: 2 });
});
