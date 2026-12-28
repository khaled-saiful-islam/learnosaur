import { describe, expect, test } from "vitest";
import { madeUp } from "../../test/syllabus";
import { heightOf, inTwoColumns } from "./columns";

const itself = (height: number) => height;
const sum = (column: number[]) => column.reduce((all, one) => all + one, 0);

describe("two columns", () => {
  test("nothing gets lost or doubled, and each column keeps the order", () => {
    for (const all of [[], [3], [1, 9], [4, 11, 2], [6, 10, 2, 5, 8], [1, 1, 1, 30, 1, 1]]) {
      const labelled = all.map((height, i) => ({ height, i }));
      const columns = inTwoColumns(labelled, ({ height }) => height);
      const places = columns.map((column) => column.map(({ i }) => i));
      expect(places.flat().toSorted((a, b) => a - b)).toEqual(all.map((_, i) => i));
      for (const column of places) expect(column).toEqual(column.toSorted((a, b) => a - b));
      // The first topic is where everyone starts to read.
      if (all.length > 0) expect(places[0]?.[0]).toBe(0);
    }
  });

  test("a cut in the middle is enough when it leaves no hole", () => {
    expect(inTwoColumns([6, 10, 2, 5, 8], itself)).toEqual([
      [6, 10],
      [2, 5, 8],
    ]);
  });

  test("a long topic in the middle has a column to itself", () => {
    expect(inTwoColumns([12, 30, 8], itself)).toEqual([[12, 8], [30]]);
  });

  test("a small hole is no reason to change the order", () => {
    expect(inTwoColumns([12, 30, 3], itself)).toEqual([[12], [30, 3]]);
  });

  test("the columns differ by no more than the longest topic", () => {
    for (const all of [
      [4, 8, 4, 13],
      [9, 9, 9],
      [1, 6, 11, 5, 2, 8],
    ]) {
      const [left, right] = inTwoColumns(all, itself);
      expect(Math.abs(sum(left) - sum(right))).toBeLessThanOrEqual(Math.max(...all));
    }
  });
});

test("a topic is taller with more lines, longer lines, and something to do together", () => {
  const line = { code: "3Dd.01", words: "Follow the trail", practice: "game" as const };
  const height = (...objectives: Parameters<typeof heightOf>[0]["objectives"]) =>
    heightOf({ name: "Trails", objectives });
  expect(height(line, line)).toBeGreaterThan(height(line));
  expect(height({ ...line, words: line.words.repeat(6) })).toBeGreaterThan(height(line));
  expect(height({ ...line, practice: "together" })).toBeGreaterThan(height(line));
});

test("the made-up list is as hard to fit as we allow: 120 characters, and a topic with 1 line", () => {
  const topics = madeUp().areas.flatMap((area) => area.topics);
  const lines = topics.flatMap(({ objectives }) => objectives);
  expect(Math.max(...lines.map(({ words }) => words.length))).toBe(120);
  expect(new Set(lines.map(({ code }) => code)).size).toBe(lines.length);
  const counts = topics.map(({ objectives }) => objectives.length);
  expect([Math.min(...counts), Math.max(...counts)]).toEqual([1, 13]);
});
