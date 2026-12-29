import { expect, test } from "vitest";
import { fitOf } from "./fit";

const LOTS = 40;

test.each([
  // The shelf's own width in px, one rem, and what stands on it: columns by rows
  ["a small phone", 335, 16, 2, 2],
  ["a phone", 350, 16, 2, 2],
  ["a phone that unfolds", 486, 16, 3, 2],
  ["a tablet", 691, 16, 4, 1],
  ["a tablet on its side", 922, 16, 4, 1],
  ["a laptop", 1296, 16, 6, 1],
  ["the owner's screen", 1664, 20, 6, 1],
  ["a phone with text twice as large", 350, 32, 1, 2],
  ["a laptop with text twice as large", 1296, 32, 3, 1],
])("%s gets as many eggs as fit", (_, width, rem, columns, rows) => {
  const fit = fitOf(width, rem, LOTS);
  expect([fit.columns, fit.rows]).toEqual([columns, rows]);
  expect(fit.hasPages).toBe(true);
});

test("every egg is as wide as its words need, with the arrows beside it or below", () => {
  for (const rem of [16, 20, 32])
    for (let width = 280; width <= 1920; width += 7)
      for (const count of [1, 3, 6, 7, 8, LOTS]) {
        const { columns, isBeside } = fitOf(width, rem, count);
        const room = width - (isBeside ? 2 * 7.5 * rem : 0);
        const each = (room - (columns - 1) * rem) / columns;
        const where = `${String(width)} px, rem ${String(rem)}, ${String(count)} games`;
        if (columns > 1) expect(each, where).toBeGreaterThanOrEqual(8.5 * rem);
      }
});

test("what fits without arrows has none", () => {
  expect(fitOf(1296, 16, 7)).toMatchObject({ columns: 7, hasPages: false, isBeside: false });
  expect(fitOf(1296, 16, 8)).toMatchObject({ columns: 6, hasPages: true, isBeside: true });
  expect(fitOf(350, 16, 4)).toMatchObject({ columns: 2, rows: 2, hasPages: false });
  expect(fitOf(350, 16, 5)).toMatchObject({ columns: 2, rows: 2, hasPages: true });
});

test("a full page never has a row that no game stands on", () => {
  expect(fitOf(350, 16, 2).rows).toBe(1);
  expect(fitOf(350, 16, 3).rows).toBe(2);
  expect(fitOf(350, 16, 0).rows).toBe(1);
});

test("a wide shelf has two rows where its page has room for them", () => {
  expect(fitOf(1664, 20, LOTS, 2)).toMatchObject({ columns: 6, rows: 2, hasPages: true });
  expect(fitOf(1664, 20, 16, 2)).toMatchObject({ rows: 2, hasPages: false });
  // A phone has two in any case.
  expect(fitOf(350, 16, LOTS, 2)).toMatchObject({ columns: 2, rows: 2 });
});
