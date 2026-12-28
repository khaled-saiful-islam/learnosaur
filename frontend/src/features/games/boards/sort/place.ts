import { clamp } from "../clamp";
import { LETTER, longestWord } from "../text";

/** Where everything stands. All in pixels from the top left of the stage, and no React. */

type Point = { x: number; y: number };
/** The bowl of a nest: its rim is at `top`. */
type Bowl = { left: number; top: number; width: number };

export type Place = {
  width: number;
  height: number;
  /** The size of the dinosaur. 1 is as it was drawn. */
  scale: number;
  /** The size of the egg in its mouth. It has a number on it, so it never gets very small. */
  eggScale: number;
  body: Point;
  shoulder: Point;
  /** Where the head waits */
  rest: Point;
  nests: Record<string, Point & { width: number }>;
  /** How high the ground is, from the bottom */
  ground: number;
};

/** Enough to draw a neck */
type Neck = Pick<Place, "shoulder" | "scale">;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where the drawing's neck begins, from the corner of its body */
const NECK_AT = { x: 146, y: 62 };
const BODY_HEIGHT = 200;
/** From its tip to its foot, when it's 100 wide */
const EGG_HEIGHT = 124;
/** A nest is 240 wide and 92 high on its own paper. */
export const BOWL_HEIGHT = 92 / 240;

type Tops = {
  /** Where the highest name of a nest starts. The dark ground has to be behind it. */
  names?: number;
  /** Where the highest pile of eggs could end */
  piles?: number;
};

export function placeThings(
  { width, height }: { width: number; height: number },
  bowls: Record<string, Bowl>,
  { names = Infinity, piles = Infinity }: Tops = {},
): Place {
  const all = Object.values(bowls);
  const rim = Math.min(height, ...all.map(({ top }) => top));
  const sky = Math.min(rim, names, piles);
  const bowlHeight = (all[0]?.width ?? 0) * BOWL_HEIGHT;
  const scale = clamp(0.6, Math.min(width / 760, height / 520, sky / 300), 1.15);
  const eggScale = Math.max(0.86, scale);
  const body = { x: width * 0.28 - 150 * scale, y: rim + 40 - BODY_HEIGHT * scale };
  // Low enough for the curve of its neck, high enough for the egg to hang above the nests.
  const lowest = sky - 12 * scale - EGG_HEIGHT * eggScale - 6;
  const restY = Math.max(64 * scale, Math.min(height * 0.2, sky - 230 * scale, lowest));
  return {
    width,
    height,
    scale,
    eggScale,
    body,
    shoulder: { x: body.x + NECK_AT.x * scale, y: body.y + NECK_AT.y * scale },
    rest: { x: width * 0.56, y: restY },
    nests: Object.fromEntries(
      Object.entries(bowls).map(([id, bowl]) => [
        id,
        { x: bowl.left + bowl.width / 2, y: bowl.top, width: bowl.width },
      ]),
    ),
    ground: height - Math.min(rim + bowlHeight * 0.55, names - 12),
  };
}

/** Which way the head looks when its egg is at `x`: 1 is right, and -1 is left. */
export const sideOf = ({ shoulder, scale }: Place, x: number) =>
  x < shoulder.x - 24 * scale ? -1 : 1;

/** The same above a nest. If that's right beside its body, it reaches over it and looks back. */
export function sideOfNest(place: Place, x: number) {
  const away = x - place.shoulder.x;
  if (Math.abs(away) < 110 * place.scale) return away < 0 ? 1 : -1;
  return sideOf(place, x);
}

/** Where the head has to be for its egg to hang at a point. */
export const headAbove = ({ scale }: Place, at: Point, face: number): Point => ({
  x: at.x - face * 40 * scale,
  y: Math.max(30, at.y),
});

/** Where the egg hangs from the head */
export const mouthOf = ({ scale }: Place, head: Point, face: number): Point => ({
  x: head.x + face * 40 * scale,
  y: head.y + 12 * scale,
});

/** 0 when the head is up in the sky, 1 when it's down at the nests */
const howLow = ({ shoulder, scale }: Neck, head: Point) =>
  clamp(0, (head.y - shoulder.y) / (260 * scale) + 0.75, 1);

const NECK_LENGTH = 330;

/** The neck: one long curve from the shoulder to the head. When they're close, it arches up. */
export function neckPath(place: Neck, head: Point, face: number): string {
  const { shoulder, scale } = place;
  const low = howLow(place, head);
  const reach = Math.abs(head.x - shoulder.x);
  const way = Math.sign(head.x - shoulder.x);
  const top = Math.min(shoulder.y, head.y);
  const spare = Math.max(0, NECK_LENGTH * scale - Math.hypot(reach, head.y - shoulder.y));
  // The curve gets about three quarters as high as what pulls it, and it has to stay in the sky.
  const arch = Math.min(spare * 0.8, Math.max(0, top - 80 * scale) * 1.2);
  const points = [
    shoulder.x + 14 * scale - way * arch * 0.3,
    top - (30 + reach * 0.1) * scale - arch,
    head.x - face * mix(130, 36, low) * scale + way * arch * 0.35,
    head.y - mix(6, 170, low) * scale - arch * 0.5,
    head.x,
    head.y,
  ].map((it) => it.toFixed(1));
  return `M${String(shoulder.x)} ${String(shoulder.y)}C${points.join(" ")}`;
}

export const headTurn = (place: Neck, head: Point, face: number) =>
  mix(0, 32, howLow(place, head)) * face;

/** The nest someone means when they let go here. Nothing in the open sky. */
export function nestUnder({ nests }: Place, { x, y }: Point): string | null {
  const all = Object.entries(nests);
  const highest = Math.min(...all.map(([, nest]) => nest.y));
  if (y < highest - 70) return null;
  const away = (nest: Point) => Math.hypot(nest.x - x, (nest.y + 20 - y) * 1.4);
  return all.toSorted(([, a], [, b]) => away(a) - away(b))[0]?.[0] ?? null;
}

/**
 * How a pile looks, from few eggs to 24, which is as many as a game can have. A bigger pile has
 * smaller eggs, so it never grows out of its nest. All as parts of the nest's inside.
 */
const PILES = [
  { rows: [5], size: 0.28, apart: 0.18, step: 0 },
  { rows: [7, 6], size: 0.22, apart: 0.13, step: 0.13 },
  { rows: [9, 8, 7], size: 0.18, apart: 0.1, step: 0.095 },
] as const;
const BIGGEST = PILES[2];
/** The inside of a nest, as a part of its width, and how high it starts: see `ui/art/Nest.tsx`. */
const INSIDE = 0.78;
const FLOOR = 0.18;

/** Where each egg of a pile lies: its middle from 0 to 1, and how high its foot is. */
export function pileOf(count: number) {
  const pile =
    PILES.find(({ rows }) => count <= rows.reduce((sum: number, row) => sum + row, 0)) ?? BIGGEST;
  const { rows, size, apart, step } = pile;
  let left = count;
  const spots = rows.flatMap((most, row) => {
    const here = Math.min(most, left);
    left -= here;
    return Array.from({ length: here }, (_, i) => ({
      x: 0.5 + (i - (here - 1) / 2) * apart,
      up: row * step,
      row,
    }));
  });
  return { size, spots };
}

/** Where the next egg comes down in a nest with so many eggs. `y` is its tip. */
export function landingIn(nest: Place["nests"][string], eggs: number) {
  const { size, spots } = pileOf(eggs + 1);
  const inside = INSIDE * nest.width;
  const { x, up } = spots.at(-1) ?? { x: 0.5, up: 0 };
  const floor = nest.y + (BOWL_HEIGHT - FLOOR) * nest.width;
  return {
    x: nest.x + (x - 0.5) * inside,
    y: floor - up * inside - (EGG_HEIGHT / 100) * size * inside,
    size: size * inside,
  };
}

/**
 * The room around the nests and their names, for `Sort` and `SortNest` too. It's in pixels, so it
 * doesn't grow with the text: the words need that.
 */
export const ROOM = {
  /** Left and right of all the nests */
  sides: 10,
  /** Between two nests */
  between: 8,
  /** Left and right of a name */
  name: 4,
  /** Between a nest and the name beside it */
  beside: 12,
};
const NARROWEST_NEST = 92;
/** What a name in a listening game has around it: the button's sides, a speaker and a gap. */
const SPEAKER = 52;

/** The sizes a nest's name can have, in rem. The last one is for whole sentences. */
export const LABEL_SIZES = { big: 2.25, medium: 1.375, small: 1.0625 };
export type LabelSize = keyof typeof LABEL_SIZES;

type Room = {
  width: number;
  /** One rem, so it also fits when someone has made their text larger */
  rem: number;
  /** In listening games each name has a speaker beside it. */
  listen: boolean;
  /** A phone held sideways: a name under its nest would be off the screen. */
  low: boolean;
};

/** Beside its nest, a name has this part of the width. The same as in `SortNest`. */
const NAME_BESIDE = 5 / 8;

/**
 * How many nests stand side by side, how big their names are, and whether each name is beside its
 * nest instead of under it. No word may be broken.
 */
export function layoutFor(labels: string[], { width, rem, listen, low }: Room) {
  const longest = Math.max(...labels.map(({ length }) => length));
  const word = longestWord(labels);
  const sizes: LabelSize[] = ["small"];
  if (longest <= 16) sizes.unshift("medium");
  if (longest <= 4) sizes.unshift("big");
  const around = listen ? SPEAKER : 2 * ROOM.name;
  const fits = (room: number) =>
    sizes.find((size) => room >= word * LETTER * LABEL_SIZES[size] * rem + around);

  for (const columns of new Set([labels.length, Math.min(2, labels.length), 1])) {
    const each = (width - 2 * ROOM.sides - (columns - 1) * ROOM.between) / columns;
    const size = low || columns === 1 ? fits((each - ROOM.beside) * NAME_BESIDE) : undefined;
    if (size) return { columns, size, beside: true };
    const under = each >= NARROWEST_NEST ? fits(each) : undefined;
    if (under) return { columns, size: under, beside: false };
  }
  return { columns: 1, size: "small" as LabelSize, beside: false };
}
