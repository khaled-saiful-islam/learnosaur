/** Where everything is in the meadow. All in pixels from the top left of the stage, and no React. */

import { clamp } from "../clamp";
import { LETTER, longestWord } from "../text";

export type Point = { x: number; y: number };
/** A flower: its middle, and where it starts and ends */
export type Pad = { x: number; top: number; bottom: number };

export type Place = {
  width: number;
  height: number;
  /** The size of the dinosaur. 1 is as it was drawn. */
  scale: number;
  /** Where its feet are while it waits */
  home: Point;
  pads: Pad[];
  /** How high the ground is, from the bottom */
  ground: number;
};

/** The dinosaur as it was drawn: its height, and how far its tail and its nose reach */
const RUNNER = { height: 124, tail: 98, nose: 92 };
/** A flower gives way a little under its feet. */
const SINK = 8;
/** The flowers never stand wider than this. */
const WIDEST = 980;

/** `path` is how much room there is under the flowers, for the dinosaur to run in. */
export function placeRun(
  { width, height }: { width: number; height: number },
  path: number,
  pads: Pad[],
): Place {
  const scale = clamp(0.4, path / (RUNNER.height + 14), 1.2);
  const left = Math.max(0, (width - WIDEST) / 2);
  return {
    width,
    height,
    scale,
    home: { x: left + (RUNNER.tail + 6) * scale, y: height - 10 * scale },
    pads,
    ground: path * 0.5,
  };
}

/** Where its feet land on a flower. Its nose stays inside the stage. */
export function landOn({ pads, width, scale }: Place, flower: number): Point | undefined {
  const pad = pads[flower];
  return pad && { x: Math.min(pad.x, width - RUNNER.nose * scale), y: pad.top + SINK };
}

/** A jump from `from` to `to`, at `t` from 0 to 1. It always goes up first, then down. */
export function leapAt(from: Point, to: Point, t: number, scale: number): Point {
  const over = Math.abs(from.y - to.y) * 0.35 + 46 * scale;
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t - over * 4 * t * (1 - t),
  };
}

/** A stem from under a flower down to the ground. Each leans a little, so they don't line up. */
export function stemPath({ x, bottom }: Pad, ground: number, i: number): string {
  const lean = (i % 2 ? 1 : -1) * Math.min(26, Math.abs(ground - bottom) * 0.25);
  const middle = (bottom + ground) / 2;
  return `M${String(x)} ${String(bottom - 12)}Q${String(x + lean)} ${String(middle)} ${String(x + lean * 0.4)} ${String(ground)}`;
}

export type Petal = Point & { turn: number };

const arc = (x: number, y: number, r: number, from: number) => (d: number) => {
  const turn = from + (d / r) * (180 / Math.PI);
  const angle = ((turn - 90) * Math.PI) / 180;
  return { x: x + r * Math.cos(angle), y: y + r * Math.sin(angle), turn };
};

/** Petals all around a piece of paper with round corners, each pointing away from it. */
export function petalsAround(width: number, height: number, round: number, step: number): Petal[] {
  const r = Math.min(round, width / 2, height / 2);
  if (r <= 0) return [];
  const across = width - 2 * r;
  const down = height - 2 * r;
  const corner = (Math.PI * r) / 2;
  const sides = [
    { long: across, at: (d: number) => ({ x: r + d, y: 0, turn: 0 }) },
    { long: corner, at: arc(width - r, r, r, 0) },
    { long: down, at: (d: number) => ({ x: width, y: r + d, turn: 90 }) },
    { long: corner, at: arc(width - r, height - r, r, 90) },
    { long: across, at: (d: number) => ({ x: width - r - d, y: height, turn: 180 }) },
    { long: corner, at: arc(r, height - r, r, 180) },
    { long: down, at: (d: number) => ({ x: 0, y: height - r - d, turn: 270 }) },
    { long: corner, at: arc(r, r, r, 270) },
  ];
  const starts = sides.map((_, i) => sides.slice(0, i).reduce((sum, { long }) => sum + long, 0));
  const total = 2 * (across + down) + 4 * corner;
  const count = Math.max(8, Math.round(total / step));
  return Array.from({ length: count }, (_, i) => {
    const far = ((i + 0.5) * total) / count;
    const side = starts.findLastIndex((start) => start <= far);
    return sides[side]?.at(far - (starts[side] ?? 0)) ?? { x: 0, y: 0, turn: 0 };
  });
}

/** The words on a flower: their size in rem, and the paper around them in pixels. */
export const WORDS = {
  huge: { rem: 3.5, across: 36, above: 24 },
  big: { rem: 2.25, across: 8, above: 8 },
  medium: { rem: 1.375, across: 8, above: 8 },
  /** For whole sentences, in our plainer letters */
  small: { rem: 1.0625, across: 14, above: 8 },
};
export type WordSize = keyof typeof WORDS;

/** All in pixels, because a phone stays as small when its owner makes the text larger. */
export const FLOWERS = {
  /** Between two of them */ gap: 4,
  /** For the petals, on both sides together */ petals: 36,
  /** The narrowest paper. A finger has to fit. */ least: 88,
  edge: 3,
};
/** The least room for one flower. A sentence needs more, or it's very tall. */
const NARROWEST = { huge: 220, big: 118, medium: 118, small: 118 };
const NARROWEST_SENTENCE = 190;
/** Longer words than this may break, because nothing else would make them fit. */
const LONG_WORD = 10;

/** "100" over two lines reads as 10 and 0. */
export const mayBreak = (text: string) => text.split(/\s+/).some((it) => it.length > LONG_WORD);

type Room = {
  /** Between the row's own margins */
  width: number;
  /** One rem, so it also fits when someone has made their text larger */
  rem: number;
  /** A phone that's held sideways */
  isLow?: boolean;
};

/** How many flowers stand side by side, and how big their words are, so that no word is broken. */
export function layoutFor(choices: string[], { width, rem, isLow = false }: Room) {
  const longest = Math.max(...choices.map(({ length }) => length));
  const word = longestWord(choices);
  const sizes: WordSize[] = ["small"];
  if (longest <= 18) sizes.unshift("medium");
  if (longest <= 5) sizes.unshift("big");
  if (longest <= 5 && !isLow) sizes.unshift("huge");
  for (const columns of new Set([choices.length, Math.min(2, choices.length)]))
    for (const size of sizes) {
      const each = (width - FLOWERS.gap * (columns - 1)) / columns;
      const paper = Math.max(FLOWERS.least, each - FLOWERS.petals);
      const room = paper - 2 * (WORDS[size].across + FLOWERS.edge);
      const least = longest > 24 ? NARROWEST_SENTENCE : NARROWEST[size];
      if (each >= least && word * LETTER * WORDS[size].rem * rem <= room) return { columns, size };
    }
  return { columns: 1, size: "small" as WordSize };
}
