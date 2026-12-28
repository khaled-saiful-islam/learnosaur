import { expect, test } from "vitest";
import { LETTER, linesOf, longestPiece, longestWord } from "./text";

test.each([
  ["12", 10, 1],
  ["1 more than 14", 14, 1],
  ["1 more than 14", 12, 2],
  ["1 more than 14", 7, 2],
  ["1 more than 14", 6, 3],
  ["1 more than 14", 5, 4],
  ["Honorificabilitudinitatibus", 10, 3],
  ["a Honorificabilitudinitatibus b", 10, 4],
  ["", 10, 1],
])('"%s" with %i letters on a line takes %i lines', (text, letters, lines) => {
  expect(linesOf(text, letters)).toBe(lines);
});

test("the longest word is the widest one, and a short sum counts as one word", () => {
  const texts = ["1 more than 14", "three little eggs"];
  expect(longestWord(texts)).toBe(longestWord(["three"]));
  expect(longestWord(["mom", "lilly"])).toBe(longestWord(["mom"]));
  expect(longestWord(["10 × 6"])).toBe(longestWord(["10"]));
  expect(longestPiece(["10 × 6"])).toBeGreaterThan(longestWord(["10000"]) - 1);
  expect(longestPiece(texts)).toBe(longestWord(texts));
});

// Measured in Chrome, in the wider of our two fonts, as a part of the text size.
test.each([
  ["1", 0.47],
  ["4", 0.69],
  ["8", 0.64],
  ["O", 0.75],
  ["m", 0.86],
  ["W", 1.04],
  ["÷", 0.75],
  ["%", 0.85],
  ["🍎", 1],
  ["❤️", 1],
])('"%s" gets the room it needs', (letter, wide) => {
  expect(longestWord([letter.repeat(4)]) * LETTER).toBeGreaterThanOrEqual(4 * wide);
});

// The whole words, measured the same way. Too careful, and words get smaller than they need to be.
test.each([
  ["100", 1.82],
  ["1,000", 2.75],
  ["Triangles", 4.58],
  ["Quadrilaterals", 7.21],
  ["mammoth", 4.79],
])('"%s" is at most a sixth narrower than we think', (word, wide) => {
  const guess = longestWord([word]) * LETTER;
  expect(guess).toBeGreaterThan(wide * 0.97);
  expect(guess).toBeLessThan(wide * 1.17);
});

test("an accent takes no room of its own", () => {
  expect(longestWord(["cafe\u0301"])).toBe(longestWord(["cafe"]));
});
