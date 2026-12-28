/** Working out how much room words need, before they're on the screen. */

/** How wide a letter is on average, as a part of the text size */
export const LETTER = 0.61;

const words = (text: string) => text.trim().split(/\s+/);

/**
 * An "m" needs more room than most letters, and an "i" less. Measured in Chrome, in the wider of
 * our two fonts. Only a "1" is as in the bigger one, because that's the one numbers are shown in.
 */
const WIDTHS: [letters: RegExp, width: number][] = [
  // An accent, and what turns a heart into a red one
  [/\p{Mark}/u, 0],
  // Before the pictures: to a computer a figure is one too.
  [/1/, 0.8],
  [/4/, 1.14],
  [/[0-9]/, 1.05],
  [/[W\p{Extended_Pictographic}]/u, 1.72],
  [/[mwM]/, 1.5],
  [/[%&@#€£]/, 1.4],
  [/[A-HJ-Z+−×÷=<>]/, 1.24],
  [/[ijl.,:;'!|\s]/, 0.55],
];
const widthOf = (text: string) =>
  Array.from(text).reduce(
    (sum, letter) => sum + (WIDTHS.find(([letters]) => letters.test(letter))?.[1] ?? 1),
    0,
  );

/** How many average letters the longest word is wide */
export const longestWord = (texts: readonly string[]) =>
  Math.max(0, ...texts.flatMap(words).map(widthOf));

/** The same, but a short text such as "10 × 6" is one word: it's hard to read over three lines. */
export const longestPiece = (texts: readonly string[]) =>
  Math.max(0, ...texts.flatMap((it) => (it.length <= 8 ? [it] : words(it))).map(widthOf));

/** How many lines a text takes when so many letters fit on each. A word that's too long is broken. */
export function linesOf(text: string, letters: number): number {
  const most = Math.max(1, letters);
  let lines = 1;
  let used = 0;
  for (const word of words(text)) {
    const length = widthOf(word);
    const needs = used === 0 ? length : used + 0.55 + length;
    if (needs <= most) used = needs;
    else {
      if (used > 0) lines += 1;
      lines += Math.ceil(length / most) - 1;
      used = length % most || most;
    }
  }
  return lines;
}

/** Small fingers need this much. */
export const SMALLEST = 64;
/** The room for a speaker beside something. It doesn't grow with the text: the words need that. */
export const SPEAKER = 68;
