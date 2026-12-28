import { expect, test } from "vitest";
import { LONGEST } from "../../../../test/longest";
import { SAMPLES } from "../../../../test/samples";
import type { MatchContent } from "../../content";
import { LETTER, longestWord, SMALLEST, SPEAKER } from "../text";
import { halvesFor, placesFor } from "./halves";

const textsOf = ({ content }: { content: { type: string } }) =>
  content.type === "match"
    ? (content as MatchContent).pairs.flatMap(({ left, right }) => [left, right])
    : null;
const REAL = SAMPLES.flatMap((it) => {
  const texts = textsOf(it);
  return texts ? [texts] : [];
});
const LONG = LONGEST.flatMap((it) => {
  const texts = textsOf(it);
  return texts ? [texts] : [];
});

/** Real screens, and what they leave for the game: [width, height, stage]. The last is the owner's. */
const PHONES = [
  [390, 664, 392],
  [375, 553, 281],
  [360, 560, 288],
  [844, 390, 262],
  [740, 360, 232],
] as const;
const ROOMY = [
  [768, 1024, 780],
  [1024, 768, 520],
  [1440, 900, 600],
  [2560, 1323, 1020],
] as const;

test("there are samples to try", () => {
  expect(REAL.length).toBeGreaterThan(1);
  expect(LONG.length).toBeGreaterThan(0);
});

test.each([...PHONES, ...ROOMY])(
  "at %i x %i the samples fit without scrolling",
  (width, height, stage) => {
    for (const texts of REAL)
      for (const listen of [false, true]) {
        const places = placesFor(texts, { width, height, listen });
        // Four pairs, unless it's a small phone with a speaker beside each half.
        expect(places).toBe(listen && width < 560 && height < 600 ? 3 : 4);
        const half = halvesFor(texts, places, { width, height: stage, rem: 16, listen });
        expect(half.family + half.block).toBeLessThanOrEqual(stage);
        expect(half.height).toBeGreaterThanOrEqual(SMALLEST);
        expect(half.width).toBeGreaterThanOrEqual(SMALLEST);
        const across = half.beside ? 2 : half.columns;
        expect(across * (half.width + (listen ? 68 : 0))).toBeLessThanOrEqual(width);
      }
  },
);

test.each([...PHONES, ...ROOMY])(
  "at %i x %i no word is broken that can stay whole",
  (width, height, stage) => {
    for (const texts of [...REAL, ...LONG])
      for (const listen of [false, true]) {
        const room = { width, height: stage, rem: 16, listen };
        const half = halvesFor(texts, placesFor(texts, { width, height, listen }), room);
        const needs = longestWord(texts) * LETTER * half.font * 16;
        expect(half.font * 16).toBeGreaterThanOrEqual(17);
        if (needs < width * 0.7) expect(needs).toBeLessThanOrEqual(half.width);
      }
  },
);

test("with bigger text it still fits across a phone, and a word of ten letters stays whole", () => {
  for (const texts of [...REAL, ...LONG])
    for (const [rem, phone] of [16, 24, 32].flatMap(
      (it) =>
        [
          [it, 320],
          [it, 390],
        ] as const,
    )) {
      const room = { width: phone, height: 392, rem, listen: true };
      const { width, beside, columns, font } = halvesFor(texts, 3, room);
      const across = beside ? 2 : columns;
      expect(across * (width + SPEAKER) + (across - 1) * 8 + 16).toBeLessThanOrEqual(phone);
      const word = Math.min(10, longestWord(texts));
      expect(word * LETTER * font * rem + 20).toBeLessThanOrEqual(width);
    }
});

test("bigger screens get bigger shells and words, up to a point", () => {
  const texts = REAL.at(0) ?? [];
  const at = (width: number, height: number) =>
    halvesFor(texts, 4, { width, height, rem: 16, listen: false });
  const [phone, computer, big] = [at(390, 424), at(1440, 600), at(2560, 1020)];
  expect(computer.width).toBeGreaterThan(phone.width);
  expect(big.width).toBeGreaterThan(computer.width);
  expect(big.width).toBeLessThanOrEqual(340);
});

test("short words lie on something like half an egg, not on a plank", () => {
  for (const [width, height] of ROOMY) {
    const half = halvesFor(["3 × 4", "12"], 4, { width, height, rem: 16, listen: false });
    expect(half.width / half.height).toBeGreaterThan(1.2);
    expect(half.width / half.height).toBeLessThan(2);
  }
});

test("long sentences on a phone come three pairs at a time", () => {
  const long = "Something that is about eighty letters long, which is as long as it ever gets.";
  expect(placesFor([long, "12"], { width: 390, height: 664, listen: false })).toBe(3);
  expect(placesFor([long, "12"], { width: 1440, height: 900, listen: true })).toBe(4);
  expect(placesFor(["1 more than 14", "15"], { width: 390, height: 664, listen: true })).toBe(4);
});

test("it has an answer before anything is measured", () => {
  const half = halvesFor(["a"], 4, { width: 0, height: 0, rem: 16, listen: false });
  expect(half.columns).toBeGreaterThan(0);
  expect(half.width).toBeGreaterThan(0);
});

test("on a big screen even sentences stand side by side, so there's a valley to see", () => {
  const texts = ["First, all the little eggs hatched, and then they ran to the sea", "Yes"];
  for (const listen of [false, true])
    expect(halvesFor(texts, 4, { width: 2560, height: 1000, rem: 16, listen }).columns).toBe(4);
});

test("on a computer they stay in one row when the game begins, with speakers too", () => {
  // Before Play there's less room, because the title needs more. Then nothing may jump.
  for (const texts of REAL)
    for (const listen of [false, true])
      for (const [width, height] of [
        [1440, 420],
        [1440, 600],
        [1518, 400],
        [1518, 610],
      ] as const)
        expect(halvesFor(texts, 4, { width, height, rem: 16, listen }).columns).toBe(4);
});
