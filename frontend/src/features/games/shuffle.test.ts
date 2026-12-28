import { expect, test, vi } from "vitest";
import { inOrder, shuffled } from "./shuffle";

const SIZES = Array.from({ length: 14 }, (_, i) => i + 2);
const numbers = (count: number) => Array.from({ length: count }, (_, i) => i);

test.each(SIZES)("%i things keep all of them, and never stay as they were", (count) => {
  const list = numbers(count);
  for (let time = 0; time < 300; time++) {
    const mixed = shuffled(list, list);
    expect(mixed).not.toEqual(list);
    expect(mixed.toSorted((a, b) => a - b)).toEqual(list);
  }
  expect(list, "the list itself is left alone").toEqual(numbers(count));
});

// The unluckiest numbers there are: with these, a plain shuffle leaves everything where it was.
test.each([0, 0.5, 0.999999])("it holds when chance always says %d", (chance) => {
  vi.spyOn(Math, "random").mockReturnValue(chance);
  for (const count of SIZES) {
    const list = numbers(count);
    expect(shuffled(list, list)).not.toEqual(list);
    const last = shuffled(list, list);
    expect(shuffled(list, last)).not.toEqual(last);
  }
});

test("every order can come up", () => {
  const seen = new Set(numbers(500).map(() => shuffled([1, 2, 3], [1, 2, 3]).join()));
  expect(seen.size).toBe(5);
});

test("one thing, or nothing, can't be in another order", () => {
  expect(shuffled(["a"], ["a"])).toEqual(["a"]);
  expect(shuffled([], [])).toEqual([]);
});

test("items come back in the order of the round", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  expect(inOrder(items, ["c", "a", "b"]).map(({ id }) => id)).toEqual(["c", "a", "b"]);
});
