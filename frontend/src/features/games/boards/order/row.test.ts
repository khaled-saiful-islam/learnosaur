import { expect, test } from "vitest";
import { LONGEST } from "../../../../test/longest";
import { SAMPLES } from "../../../../test/samples";
import type { OrderContent } from "../../content";
import { LETTER, longestWord, SMALLEST } from "../text";
import { rowFor, slotsOn } from "./row";

const rowsOf = (list: { content: { type: string } }[]) =>
  list.flatMap(({ content }) =>
    content.type === "order" ? [(content as OrderContent).items.map(({ cards }) => cards)] : [],
  );
const REAL = rowsOf(SAMPLES);
const LONG = rowsOf(LONGEST);
const STORY = [["Egg", "Caterpillar", "Chrysalis", "Butterfly"]];
const FIVE = [["1", "12", "23", "34", "45"]];

/** What's left for the game on real screens: [width, height]. The last is the owner's. */
const SCREENS = [
  [390, 385],
  [375, 274],
  [360, 281],
  [844, 236],
  [740, 206],
  [768, 780],
  [1024, 520],
  [1440, 600],
  [2560, 1020],
] as const;

test("there are samples to try", () => {
  expect(REAL.length).toBeGreaterThan(1);
  expect(LONG.length).toBeGreaterThan(0);
});

test.each(SCREENS)(
  "at %i x %i the samples have their words on the plates, and fit",
  (width, height) => {
    for (const rows of [...REAL, FIVE])
      for (const listen of [false, true]) {
        const row = rowFor(rows, { width, height, rem: 16, listen });
        expect(row.onPlates).toBe(true);
        // With speakers, more than three plates may need to scroll a little on the smallest phones.
        const isMany = rows.some(({ length }) => length > 3);
        const isTight = isMany && listen && width < 560 && height < 300;
        expect(row.total).toBeLessThanOrEqual(height + (isTight ? 48 : 0));
        expect(row.card.width).toBeGreaterThanOrEqual(SMALLEST);
        expect(row.card.height).toBeGreaterThanOrEqual(SMALLEST);
        expect(row.columns * row.card.width).toBeLessThanOrEqual(width);
        expect(row.dino.width).toBeLessThanOrEqual(width);
      }
  },
);

test("words too long for a plate lie in rows, and the plates get numbers", () => {
  expect(rowFor(STORY, { width: 390, height: 424, rem: 16, listen: false }).onPlates).toBe(false);
  expect(rowFor(LONG[0] ?? [], { width: 1440, height: 600, rem: 16, listen: false }).onPlates).toBe(
    false,
  );
});

test.each(SCREENS)("at %i x %i no word is broken that can stay whole", (width, height) => {
  for (const rows of [...REAL, ...LONG, STORY])
    for (const listen of [false, true]) {
      const row = rowFor(rows, { width, height, rem: 16, listen });
      const needs = longestWord(rows.flat()) * LETTER * row.font * 16;
      expect(row.font * 16).toBeGreaterThanOrEqual(17);
      if (needs < width * 0.6) expect(needs).toBeLessThanOrEqual(row.card.width);
    }
});

test("with bigger text a word of ten letters stays whole, also on a small phone", () => {
  for (const rows of [...REAL, ...LONG, STORY])
    for (const width of [320, 390])
      for (const rem of [16, 24, 32])
        for (const listen of [false, true]) {
          const row = rowFor(rows, { width, height: 350, rem, listen });
          const word = Math.min(10, longestWord(rows.flat())) * LETTER * row.font * rem;
          const inside = row.onPlates
            ? row.plate.width * 0.9 - 4
            : row.card.width - 24 - (row.stacked ? 0 : 38) - (listen ? 68 : 0);
          expect(word).toBeLessThanOrEqual(inside);
        }
});

test.each([3, 4, 5])("%i plates stand on its back from the tail to the neck", (count) => {
  const slots = slotsOn(count);
  expect(slots).toHaveLength(count);
  for (const { x, y } of slots) {
    expect(x).toBeGreaterThan(0.1);
    expect(x).toBeLessThan(0.82);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThan(0.45);
  }
  const across = slots.map(({ x }) => x);
  expect(across).toEqual(across.toSorted((a, b) => a - b));
});

test("it has an answer before anything is measured", () => {
  const row = rowFor([["a", "b", "c"]], { width: 0, height: 0, rem: 16, listen: false });
  expect(row.columns).toBeGreaterThan(0);
  expect(row.dino.width).toBeGreaterThan(0);
});
