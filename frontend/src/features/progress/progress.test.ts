import { expect, test } from "vitest";
import type { Objective } from "../syllabus/syllabus";
import { countOf, howManyRight, paintOf, STATE_WORDS, topicWords } from "./progress";
import type { Mark } from "./marks";

const game = (code: string): Objective => ({ code, words: `Goal ${code}`, practice: "game" });
const together = (code: string): Objective => ({ ...game(code), practice: "together" });
const mark = (state: Mark["state"], part: Partial<Mark> = {}): Mark => ({
  code: "",
  state,
  right: 14,
  asked: 18,
  plays: 2,
  last_played: "2026-12-28T09:30:00Z",
  ...part,
});
const MARKS = new Map([
  ["a", mark("doing_well")],
  ["b", mark("practising")],
  ["t", mark("doing_well")],
]);

test("each goal has one state, and one to do together has none", () => {
  const goals = [game("a"), game("b"), game("c"), game("d"), together("t")];
  expect(countOf(goals, MARKS)).toEqual({ well: 1, practising: 1, not: 2, together: 1 });
});

test("the words are the same everywhere", () => {
  expect(STATE_WORDS).toEqual({
    well: "Doing well",
    practising: "Practising",
    not: "Not practised yet",
  });
});

test.each([
  [[game("a"), game("b"), game("c")], "1 doing well,", "1 practising"],
  [[game("a"), game("c")], "1 doing well"],
  [[game("b")], "Practising"],
  [[game("b"), game("c")], "1 practising"],
  [[game("a")], "Doing well"],
  [[game("a"), together("t")], "Doing well"],
  [[game("c"), game("d")], "Not practised yet"],
  [[together("t")], "Do together"],
])("what stands below a flower, %#", (goals, ...words) => {
  expect(topicWords(countOf(goals, MARKS))).toEqual(words);
});

test("two goals that both go well are all of them", () => {
  const both = new Map([...MARKS, ["c", mark("doing_well")]]);
  expect(topicWords(countOf([game("a"), game("c")], both))).toEqual(["All doing well"]);
});

test("how many were right says what it was worked out from, without a percentage", () => {
  expect(howManyRight(mark("practising"))).toBe("14 of 18 right in the last 2 plays");
  expect(howManyRight(mark("practising", { plays: 1 }))).toBe("14 of 18 right in one play");
  expect(howManyRight(mark("practising", { right: 7, asked: 10 }))).toBe(
    "7 of 10 right in the last 2 plays",
  );
});

test("with fewer than 10 answers it says that it's early", () => {
  expect(howManyRight(mark("practising", { right: 3, asked: 3, plays: 3 }))).toBe(
    "3 of 3 right so far",
  );
  expect(howManyRight(mark("practising", { right: 7, asked: 9, plays: 1 }))).toBe(
    "7 of 9 right so far",
  );
});

test("a flower has a petal for each goal, the best first", () => {
  const goals = [game("c"), game("b"), game("d"), game("a"), together("t")];
  expect(paintOf(countOf(goals, MARKS))).toEqual(["full", "half", "pale", "pale"]);
});

test("with one, two or three goals each has more petals, so it's still a flower", () => {
  expect(paintOf(countOf([game("a")], MARKS))).toEqual(Array(6).fill("full"));
  expect(paintOf(countOf([game("a"), game("c")], MARKS))).toEqual([
    ...Array<string>(3).fill("full"),
    ...Array<string>(3).fill("pale"),
  ]);
  expect(paintOf(countOf([game("a"), game("b"), game("c")], MARKS))).toHaveLength(6);
  expect(paintOf(countOf([together("t")], MARKS))).toEqual([]);
});
