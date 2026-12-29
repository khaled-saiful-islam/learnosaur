import { expect, test } from "vitest";
import type { Objective } from "../syllabus/syllabus";
import {
  allWords,
  countOf,
  hardest,
  howManyRight,
  lastPractised,
  newToTry,
  paintOf,
  STATE_WORDS,
  topicWords,
} from "./progress";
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
  [[game("a"), game("b"), game("c"), game("d")], "1 doing well,", "1 practising,", "2 not yet"],
  [[game("a"), game("b")], "1 doing well,", "1 practising"],
  [[game("a"), game("c")], "1 doing well,", "1 not yet"],
  [[game("b")], "Practising"],
  [[game("b"), game("c")], "1 practising,", "1 not yet"],
  [[game("a")], "Doing well"],
  [[game("a"), together("t")], "Doing well"],
  [[game("c"), game("d")], "Not practised yet"],
  [[together("t")], "Do together"],
])("what stands beside a flower, %#", (goals, ...words) => {
  expect(topicWords(countOf(goals, MARKS))).toEqual(words);
});

test("two goals that both go well are all of them", () => {
  const both = new Map([...MARKS, ["c", mark("doing_well")]]);
  expect(topicWords(countOf([game("a"), game("c")], both))).toEqual(["All doing well"]);
});

test.each([
  [[game("a"), game("b"), game("c"), game("d")], "1 doing well, 1 practising, 2 not practised yet"],
  [[game("b"), game("c")], "1 practising, 1 not practised yet"],
  [[game("a"), game("b"), together("t")], "1 doing well, 1 practising"],
  [[game("c"), game("d")], "Not practised yet"],
  [[game("a")], "Doing well"],
  [[together("t")], ""],
])("above the goals of a topic, all of it is counted, %#", (goals, words) => {
  expect(allWords(countOf(goals, MARKS))).toBe(words);
});

test("the topic that was practised last is the one with the latest play of any of its goals", () => {
  const at = (code: string, last_played: string) =>
    [code, mark("practising", { last_played })] as const;
  const topics = [[game("a"), game("b")], [game("c")], [game("d"), together("t")]].map(
    (objectives, i) => ({ name: `Topic ${String(i)}`, objectives }),
  );
  const early = at("a", "2026-12-20T09:00:00Z");
  const late = at("c", "2026-12-28T09:00:00Z");
  expect(lastPractised(topics, new Map([early, late]))).toBe(1);
  // One game can have goals of several topics. Then it's the first of them.
  expect(lastPractised(topics, new Map([early, late, at("b", late[1].last_played)]))).toBe(0);
  // What they do together was never practised in a game, whatever the server says.
  expect(lastPractised(topics, new Map([early, at("t", "2026-12-29T09:00:00Z")]))).toBe(0);
  expect(
    lastPractised(topics, new Map([at("of another year", "2026-12-29T09:00:00Z")])),
  ).toBeNull();
  expect(lastPractised(topics, new Map())).toBeNull();
});

/** The codes of the goals that need practice most, with these results: right, asked */
const hardestOf = (results: Record<string, [right: number, asked: number]>, ...well: string[]) => {
  const codes = [...Object.keys(results), ...well];
  const topics = [
    { name: "First", objectives: [together("t"), ...codes.slice(0, 2).map(game)] },
    { name: "Second", objectives: codes.slice(2).map(game) },
  ];
  const marks = new Map([
    ...Object.entries(results).map(
      ([code, [right, asked]]) => [code, mark("practising", { right, asked })] as const,
    ),
    ...["t", ...well].map((code) => [code, mark("doing_well", { right: 1, asked: 18 })] as const),
  ]);
  return hardest(topics, marks).map(({ code, from }) => `${code} from ${from ?? "nowhere"}`);
};

test("what needs practice most comes first: the smallest part right", () => {
  expect(hardestOf({ a: [14, 18], b: [3, 6], c: [9, 20] })).toEqual([
    "c from Second",
    "b from First",
    "a from First",
  ]);
});

test("three are enough, as many as one game can practise", () => {
  expect(hardestOf({ a: [4, 10], b: [3, 10], c: [2, 10], d: [1, 10] })).toEqual([
    "d from Second",
    "c from Second",
    "b from First",
  ]);
});

test("with the same part right, more answers say more, and then the order of the list decides", () => {
  expect(hardestOf({ a: [2, 4], b: [5, 10], c: [2, 4] })).toEqual([
    "b from First",
    "a from First",
    "c from Second",
  ]);
});

test("what's mostly right isn't hard: it only needs more plays, or it's going well already", () => {
  expect(hardestOf({ a: [3, 3], b: [8, 10], c: [113, 120] }, "d")).toEqual([]);
  expect(hardestOf({ a: [3, 3], b: [7, 9] }, "d")).toEqual(["b from First"]);
  expect(hardest([{ name: "New", objectives: [game("c")] }], MARKS)).toEqual([]);
});

test("one wrong answer can be a slip, so it doesn't make a goal hard", () => {
  expect(hardestOf({ a: [1, 2], b: [3, 4], c: [0, 1] })).toEqual([]);
  expect(hardestOf({ a: [0, 2], b: [1, 2] })).toEqual(["a from First"]);
});

/** Three topics of three goals each, such as "b2". The second one of each is to do together. */
const GARDEN = ["a", "b", "c"].map((letter) => ({
  name: `Topic ${letter}`,
  objectives: [game(`${letter}1`), together(`${letter}2`), game(`${letter}3`)],
}));
const newFrom = (start: number, ...played: string[]) =>
  newToTry(
    GARDEN,
    new Map(played.map((code) => [code, mark("practising", { code })])),
    3,
    start,
  ).map(({ code, from }) => `${code} from ${from ?? "nowhere"}`);

test("what's new are goals that a game can practise, each with its topic", () => {
  expect(newFrom(0)).toEqual(["a1 from Topic a", "a3 from Topic a", "b1 from Topic b"]);
});

test("what's new starts in the topic we ask for, and goes on around the list", () => {
  expect(newFrom(1, "b3")).toEqual(["b1 from Topic b", "c1 from Topic c", "c3 from Topic c"]);
  expect(newFrom(2, "c1")).toEqual(["c3 from Topic c", "a1 from Topic a", "a3 from Topic a"]);
  expect(newToTry(GARDEN, new Map(), 2, 0).map(({ code }) => code)).toEqual(["a1", "a3"]);
});

test("what they've practised isn't new, however it went, and there may be nothing new", () => {
  expect(newFrom(0, "a1", "a3", "b1", "b3", "c1")).toEqual(["c3 from Topic c"]);
  expect(newFrom(0, "a1", "a3", "b1", "b3", "c1", "c3")).toEqual([]);
});

test("how many were right, without a percentage", () => {
  expect(howManyRight(mark("practising"))).toBe("14 of 18 right");
  expect(howManyRight(mark("practising", { right: 7, asked: 10 }))).toBe("7 of 10 right");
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
