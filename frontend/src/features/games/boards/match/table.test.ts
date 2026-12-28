import { expect, test } from "vitest";
import { deal, refill, takeAway, type Table } from "./table";

const IDS = Array.from({ length: 24 }, (_, i) => `p${String(i + 1)}`);
const here = (row: Table["tops"]) => row.filter((id) => id !== null);

/** Play to the end, bringing together a pair that's there, and look at the table after each move. */
function play(count: number, places: number, look: (now: Table, before: Table | null) => void) {
  let table = deal([IDS.slice(0, count)], places);
  look(table, null);
  while (here(table.tops).length > 0) {
    const tops = here(table.tops);
    const id = tops[Math.floor(Math.random() * tops.length)] ?? "";
    const before = takeAway(table, id);
    table = refill(before);
    look(table, before);
  }
  return table;
}

const EVERY_GAME = [3, 4].flatMap((places) =>
  [2, 3, 5, 14, 15, 16, 23, 24].map((n) => [n, places]),
);

test.each(EVERY_GAME)(
  "%i pairs, %i at a time: the other half of each top is there",
  (n, places) => {
    for (let time = 0; time < 15; time++) {
      const seen = new Set<string>();
      const end = play(n, places, ({ tops, bottoms }) => {
        const all = here(tops);
        for (const id of all) {
          seen.add(id);
          expect(bottoms).toContain(id);
        }
        expect(tops).toHaveLength(places);
        expect(bottoms).toHaveLength(places);
        expect(new Set(all).size).toBe(all.length);
        expect(new Set(here(bottoms)).size).toBe(here(bottoms).length);
      });
      expect(seen.size, "every pair has been there").toBe(n);
      expect(end.waiting).toEqual([]);
    }
  },
);

test.each(EVERY_GAME)("%i pairs, %i at a time: what lies there stays where it is", (n, places) => {
  play(n, places, (now, before) => {
    for (const row of ["tops", "bottoms"] as const)
      before?.[row].forEach((id, place) => {
        if (id) expect(now[row][place]).toBe(id);
      });
  });
});

test.each([
  [14, 4],
  [15, 4],
  [24, 4],
  [14, 3],
  [24, 3],
])("%i pairs, %i at a time: the last ones aren't given away", (n, places) => {
  for (let time = 0; time < 15; time++)
    play(n, places, ({ tops, bottoms, waiting }) => {
      const left = here(tops).length;
      if (left === 0) return;
      expect(here(bottoms).length).toBeGreaterThanOrEqual(places - 1);
      // Old, empty shells lie among the last ones.
      if (waiting.length === 0) expect(here(bottoms)).toHaveLength(places);
    });
});

test("two pairs come at a time, so what's new doesn't show what belongs together", () => {
  play(16, 4, (now, before) => {
    if (!before) return;
    const fresh = here(now.tops).filter((id) => !before.tops.includes(id));
    expect([0, 2]).toContain(fresh.length);
  });
});

test("a shell that has just hatched doesn't come straight back", () => {
  for (let time = 0; time < 15; time++) {
    let table = deal([IDS.slice(0, 14)], 4);
    while (here(table.tops).length > 0) {
      const id = here(table.tops)[0] ?? "";
      table = refill(takeAway(table, id));
      expect(table.bottoms).not.toContain(id);
    }
  }
});

test("where a half lies says nothing about its other half", () => {
  const times = 2_000;
  const under = [0, 0, 0, 0];
  for (let time = 0; time < times; time++) {
    const { tops, bottoms } = deal([IDS], 4);
    const at = bottoms.indexOf(tops[0] ?? "");
    under[at] = (under[at] ?? 0) + 1;
  }
  for (const count of under) expect(count / times).toBeCloseTo(0.25, 1);
});

test("a very short game puts all it has on the table", () => {
  const { tops, bottoms, waiting } = deal([["a", "b"]], 4);
  expect(here(tops).toSorted()).toEqual(["a", "b"]);
  expect(here(bottoms).toSorted()).toEqual(["a", "b"]);
  expect(waiting).toEqual([]);
});

test("what lies on one table never meets the next", () => {
  for (let time = 0; time < 15; time++) {
    const all = [IDS.slice(0, 6), IDS.slice(6, 10), IDS.slice(10, 24)];
    const seen: string[] = [];
    let table = deal(all, 4);
    while (here(table.tops).length > 0) {
      const there = [...here(table.tops), ...here(table.bottoms)];
      expect(all.filter((ids) => ids.some((id) => there.includes(id)))).toHaveLength(1);
      const tops = here(table.tops);
      const id = tops[Math.floor(Math.random() * tops.length)] ?? "";
      seen.push(id);
      table = refill(takeAway(table, id));
    }
    expect(seen.slice(0, 6).toSorted()).toEqual(all[0]?.toSorted());
    expect(seen.slice(6, 10).toSorted()).toEqual(all[1]?.toSorted());
    expect(seen).toHaveLength(24);
  }
});

test("a new table comes only when the last one is empty", () => {
  let table = deal(
    [
      ["a", "b"],
      ["c", "d"],
    ],
    4,
  );
  table = refill(takeAway(table, "a"));
  expect(here(table.tops)).toEqual(["b"]);
  // The empty shell of the first one is there again, so the last top isn't given away.
  table = takeAway(table, "b");
  expect(here(table.tops)).toEqual([]);
  table = refill(table);
  expect(here(table.tops).toSorted()).toEqual(["c", "d"]);
  expect(here(table.bottoms).toSorted()).toEqual(["c", "d"]);
});
