import { expect, test } from "vitest";
import { hatchedOf, nextOf, pagesOf, whyNext, type ChildsGame } from "./childsGames";

const game = (id: string, best_stars: number | null): ChildsGame => ({
  id,
  title: id,
  type: "sort",
  subject: "maths",
  level: "easy",
  is_new: best_stars === null,
  best_stars,
});
const games = (count: number) =>
  Array.from({ length: count }, (_, i) => game(`g${String(i)}`, null));

/** The server sends new games first, and then the ones shared last. */
test.each([
  ["a new game comes first", [game("new", null), game("one", 1)], "new"],
  ["the newest of two new ones", [game("newer", null), game("older", null)], "newer"],
  ["then the one with the fewest stars", [game("three", 3), game("two", 2), game("one", 1)], "one"],
  [
    "with as many stars, the one shared last",
    [game("a", 3), game("late", 2), game("b", 2)],
    "late",
  ],
  ["when all are finished, the one shared last", [game("late", 3), game("early", 3)], "late"],
])("%s", (_, all, id) => {
  expect(nextOf(all)?.id).toBe(id);
});

test("without games there's no next one", () => {
  expect(nextOf([])).toBeUndefined();
});

test.each([
  [null, "New"],
  [2, "One more star to get"],
  [1, "Two more stars to get"],
  [3, "Play it again"],
])("with %s stars it says why it's next: %s", (stars, why) => {
  expect(whyNext(game("g", stars))).toBe(why);
});

test("a game with three stars has hatched", () => {
  const all = [game("a", null), game("b", 3), game("c", 2), game("d", 3)];
  expect(hatchedOf(all).map(({ id }) => id)).toEqual(["b", "d"]);
});

const sizes = (count: number, fits: Parameters<typeof pagesOf>[1]) =>
  pagesOf(games(count), fits).map((page) => page.length);

test.each([
  ["one page if they fit", 6, [6]],
  ["no last page with only one egg", 7, [4, 3]],
  ["20 games, without the next one", 19, [5, 5, 5, 4]],
  ["nothing without games", 0, []],
])("one row of 6: %s", (_, count, expected) => {
  expect(sizes(count, { across: 6, rows: 1 })).toEqual(expected);
});

test.each([
  ["a phone", 2, 19, [4, 4, 4, 4, 3]],
  ["a phone with two pages", 2, 5, [4, 1]],
  ["a tablet", 3, 8, [6, 2]],
])("two rows fill up first: %s", (_, across, count, expected) => {
  expect(sizes(count, { across, rows: 2 })).toEqual(expected);
});

test("no game is lost or changes its place", () => {
  const all = games(19);
  for (const across of [1, 2, 3, 4, 5, 6])
    for (const rows of [1, 2, 4]) expect(pagesOf(all, { across, rows }).flat()).toEqual(all);
});
