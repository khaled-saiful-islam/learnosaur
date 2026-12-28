import { clamp } from "../clamp";
import { LETTER, linesOf, longestPiece, longestWord, SMALLEST, SPEAKER } from "../text";

/** How big the half shells are, and how they lie. In pixels, and no React. */
export type Halves = {
  /** How many lie side by side. There are as many rows of tops as of bottoms. */
  columns: number;
  /** The tops lie on the left and the bottoms on the right, instead of below each other. */
  beside: boolean;
  /** How high all of them are together */
  block: number;
  /** In rem */
  font: number;
  /** All of them have the same size, so size never shows what belongs together. */
  width: number;
  /** At least. Words that need more room get it. */
  height: number;
  /** The painted end, the teeth of the crack, and how far down the round end goes */
  crown: number;
  teeth: number;
  dome: number;
  /** The height of the strip where the family waits */
  family: number;
};

export type Room = {
  width: number;
  /** What's left between the question and the progress */
  height: number;
  /** One rem, so it also fits when someone has made their text larger */
  rem: number;
  /** In listening games each half has a speaker beside it. */
  listen: boolean;
};

export const GAP = 8;
/** Around the shells, and between the tops and the bottoms. That's more on a big screen. */
export const AROUND = 16;
export const between = (roomHeight: number) => Math.round(clamp(12, (roomHeight - 420) * 0.12, 56));
const SIDE = 10;
const SMALLEST_FONT = 1.0625;
const FONTS = [3.5, 2.75, 2.25, 1.75, 1.375, 1.25, SMALLEST_FONT];
const LINE = 1.16;
/** A whole egg is a bit higher than wide, and this is half of one. */
const LIKE_AN_EGG = 1.6;

/** On a phone sentences take a lot of room, and so do speakers if it's a small one. */
export const placesFor = (
  texts: readonly string[],
  { width, height, listen }: Omit<Room, "rem">,
): 3 | 4 =>
  width < 560 && (texts.some(({ length }) => length > 32) || (listen && height < 600)) ? 3 : 4;

type Way = Halves & { isWhole: boolean; fits: boolean };

/** The biggest words that fit on the screen. If none do, the page scrolls. */
export function halvesFor(texts: readonly string[], places: number, room: Room): Halves {
  const isLong = texts.some(({ length }) => length > 24);
  // A speaker beside each half needs room of its own.
  const share = isLong ? 0.9 : room.listen ? 0.72 : 0.52;
  const width = Math.max(200, Math.min(room.width - 16, Math.max(960, room.width * share)));
  const family = Math.round(clamp(40, room.height * 0.2 - 16, 140));
  const widest = clamp(220, room.height * 0.31, 320);

  const layout = (word: number, font: number, columns: number, beside = false): Way => {
    const rows = beside ? places : (2 * places) / columns;
    const across = beside ? 2 : columns;
    const middle = beside ? GAP : between(room.height);
    const cell = (width - GAP * (across - 1)) / across - (room.listen ? SPEAKER : 0);
    const letter = LETTER * font * room.rem;
    const spare = (room.height - family - AROUND - middle) / rows - GAP;
    /** How high it has to be for its words, when it's so wide */
    const heightAt = (wide: number) => {
      const lines = Math.max(...texts.map((text) => linesOf(text, (wide - 2 * SIDE) / letter)));
      return { lines, needs: wide * 0.15 + 0.08 * wide + 6 + lines * LINE * font * room.rem };
    };
    const most = Math.min(cell, isLong ? 420 : widest);
    const least = Math.ceil(Math.max(SMALLEST, word * letter + 2 * SIDE));
    // Narrow enough to look like an egg, unless its words need the room.
    const eggs = spare < SMALLEST ? most : spare * LIKE_AN_EGG;
    const wide = clamp(Math.min(least, most), eggs, most);
    const { lines, needs } = heightAt(wide);
    const height = Math.max(SMALLEST, needs, Math.min(spare, wide / LIKE_AN_EGG));
    return {
      columns,
      beside,
      block: rows * (height + GAP) - 2 * GAP + middle + AROUND,
      font,
      width: Math.floor(wide),
      height: Math.floor(height),
      crown: wide * 0.15,
      teeth: Math.min(wide * 0.08, 18),
      dome: Math.min(wide * (lines > 2 ? 0.24 : 0.42), height * 0.8),
      family,
      isWhole: least <= most,
      fits: least <= most && font * room.rem <= Math.max(wide * 0.21, 17) && height <= spare,
    };
  };

  const ways: [columns: number, beside?: boolean][] =
    places === 3 ? [[3], [1, true], [1]] : [[4], [2], [1]];
  // Side by side leaves more of the valley to see, but not if that makes the shells much smaller.
  const area = (half: Halves) => half.width * half.height;
  for (const word of [longestPiece(texts), longestWord(texts)])
    for (const font of FONTS) {
      const good = ways.map((way) => layout(word, font, ...way)).filter(({ fits }) => fits);
      const enough = 0.75 * Math.max(...good.map(area));
      const first = good.find((half) => area(half) >= enough);
      if (first) return first;
    }
  // Too much for this screen, so it scrolls. Then no word breaks that can stay whole.
  for (const word of [longestPiece(texts), longestWord(texts)]) {
    const [best] = ways
      .map((way) => layout(word, SMALLEST_FONT, ...way))
      .filter(({ isWhole }) => isWhole)
      .toSorted((a, b) => a.block - b.block);
    if (best) return best;
  }
  return layout(longestWord(texts), SMALLEST_FONT, 1);
}
