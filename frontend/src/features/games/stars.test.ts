import { expect, test } from "vitest";
import { countRight, starsFor } from "./stars";

/** `right` items right first time, the others at the third try. */
const triesOf = (right: number, items: number) =>
  Object.fromEntries(
    Array.from({ length: items }, (_, i) => [`i${String(i)}`, i < right ? 1 : 3] as const),
  );

// The server's own table is in the plan. Both have to agree, or the stars would change on arrival.
test.each([
  [10, 10, 3],
  [9, 10, 2],
  [6, 10, 2],
  [5, 10, 1],
  [0, 10, 1],
  [15, 15, 3],
  [9, 15, 2],
  [8, 15, 1],
  [7, 11, 2],
  [6, 11, 1],
])("%i of %i right first time gives %i stars", (right, items, stars) => {
  expect(countRight(triesOf(right, items))).toBe(right);
  expect(starsFor(triesOf(right, items))).toBe(stars);
});
