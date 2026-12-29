import { expect, test } from "vitest";
import { shelvesOf } from "./shelves";

const game = (id: string, good_now = true) => ({ id, good_now });
const games = (ids: string, good_now = true) => ids.split(" ").map((id) => game(id, good_now));
const ids = (all: { id: string }[]) => all.map(({ id }) => id).join(" ");

test("four of each are two shelves, in the order the games come in", () => {
  const shelves = shelvesOf([...games("M2 E1 M1 E2"), ...games("E4 E3 M3 M4", false)]);
  expect(shelves.map(({ which }) => which)).toEqual(["good", "rest"]);
  expect(shelves.map((it) => ids(it.games))).toEqual(["M2 E1 M1 E2", "E4 E3 M3 M4"]);
});

test.each([
  ["three others", "M1 M2 M3 E1", "M4 E2 M5"],
  ["three good ones", "M1 M2 E1", "M4 M5 E2 E3"],
])("with only %s there's one shelf, and the good ones come first", (_, good, rest) => {
  const [first, ...more] = shelvesOf([...games(good), ...games(rest, false)]);
  expect(more).toEqual([]);
  expect(first?.which).toBe("all");
  expect(first?.goodOnes).toBe(good.split(" ").length);
  expect(first?.games.map((it) => it.good_now)).toEqual([
    ...good.split(" ").map(() => true),
    ...rest.split(" ").map(() => false),
  ]);
});

test("a few that are all alike are still on a shelf of their own", () => {
  expect(shelvesOf(games("M1 E1"))).toMatchObject([{ which: "good", goodOnes: 2 }]);
  expect(shelvesOf(games("M1", false))).toMatchObject([{ which: "rest", goodOnes: 0 }]);
  expect(shelvesOf([])).toEqual([]);
});
