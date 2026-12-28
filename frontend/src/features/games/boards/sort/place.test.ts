import { expect, test } from "vitest";
import {
  headAbove,
  landingIn,
  layoutFor,
  mouthOf,
  neckPath,
  nestUnder,
  pileOf,
  placeThings,
  sideOfNest,
} from "./place";

const box = (left: number, top: number, width = 160) => ({ left, top, width });
/** Three nests in a row, on a computer. */
const WIDE = placeThings(
  { width: 1200, height: 560 },
  { a: box(200, 380), b: box(520, 380), c: box(840, 380) },
);
/** Four nests in two rows, on a phone. */
const TWO_ROWS = placeThings(
  { width: 390, height: 600 },
  { a: box(20, 300), b: box(210, 300), c: box(20, 450), d: box(210, 450) },
);

test("letting go over a nest means that nest", () => {
  expect(nestUnder(WIDE, { x: 280, y: 390 })).toBe("a");
  expect(nestUnder(WIDE, { x: 925, y: 440 })).toBe("c");
  expect(nestUnder(TWO_ROWS, { x: 100, y: 320 })).toBe("a");
  expect(nestUnder(TWO_ROWS, { x: 300, y: 470 })).toBe("d");
});

test("just beside a nest is close enough for small hands, but the open sky isn't a nest", () => {
  expect(nestUnder(WIDE, { x: 385, y: 400 })).toBe("a");
  expect(nestUnder(WIDE, { x: 500, y: 400 })).toBe("b");
  expect(nestUnder(WIDE, { x: 600, y: 80 })).toBeNull();
  expect(nestUnder(TWO_ROWS, { x: 100, y: 60 })).toBeNull();
});

test("the dinosaur's head starts in the sky, inside the stage", () => {
  for (const place of [WIDE, TWO_ROWS]) {
    expect(place.rest.y).toBeGreaterThan(20);
    expect(place.rest.y).toBeLessThan(300);
    expect(place.rest.x).toBeGreaterThan(0);
    expect(place.rest.x).toBeLessThan(place.width - 60 * place.scale);
  }
});

/** Points along the middle of a neck */
function pointsOf(path: string) {
  const [x0 = NaN, y0 = NaN, x1 = NaN, y1 = NaN, x2 = NaN, y2 = NaN, x3 = NaN, y3 = NaN] = (
    path.match(/-?[\d.]+/g) ?? []
  ).map(Number);
  return Array.from({ length: 51 }, (_, i) => {
    const t = i / 50;
    const u = 1 - t;
    const at = (a: number, b: number, c: number, d: number) =>
      u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d;
    return { x: at(x0, x1, x2, x3), y: at(y0, y1, y2, y3) };
  });
}
const topOf = (path: string) => Math.min(...pointsOf(path).map(({ y }) => y));
const lengthOf = (path: string) =>
  pointsOf(path).reduce((sum, { x, y }, i, all) => {
    const last = all[i - 1];
    return last ? sum + Math.hypot(x - last.x, y - last.y) : 0;
  }, 0);

const SIZES = [320, 390, 768, 1024, 1200, 1440, 2560].flatMap((width) =>
  [176, 220, 300, 420, 700].flatMap((rim) => [140, 420].map((below) => ({ width, rim, below }))),
);
test.each(SIZES)(
  "everything fits in the sky: $width wide, $rim high, $below below",
  ({ width, rim, below }) => {
    const bowl = Math.min(width / 3 - 10, 230);
    const place = placeThings(
      { width, height: rim + below },
      { a: box(10, rim, bowl), b: box(width - bowl - 10, rim, bowl) },
    );
    const { rest, scale, eggScale } = place;
    // Half the neck is above its middle. Over the top is the paper with the question.
    expect(topOf(neckPath(place, rest, 1)) - 24 * scale).toBeGreaterThanOrEqual(0);
    // The egg hangs free above the nests.
    expect(rest.y + 12 * scale + 124 * eggScale).toBeLessThanOrEqual(rim);
    expect(place.body.y).toBeGreaterThanOrEqual(0);
  },
);

test.each(SIZES)("a long neck stays long: $width wide, $rim high", ({ width, rim, below }) => {
  const bowl = Math.min(width / 3 - 10, 230);
  const place = placeThings(
    { width, height: rim + below },
    { a: box(10, rim, bowl), b: box(width / 2, rim, bowl), c: box(width - bowl - 10, rim, bowl) },
  );
  for (const { x, y } of Object.values(place.nests)) {
    const face = sideOfNest(place, x);
    const head = headAbove(place, { x, y: y - 124 * place.eggScale }, face);
    const neck = neckPath(place, head, face);
    // Where the egg comes loose is above the middle of the nest, whichever way it looks.
    expect(mouthOf(place, head, face).x).toBeCloseTo(x);
    // Its two sides don't lie on each other.
    expect(Math.abs(head.x - place.shoulder.x)).toBeGreaterThanOrEqual(38 * place.scale);
    expect(lengthOf(neck)).toBeGreaterThan(225 * place.scale);
    expect(topOf(neck) - 24 * place.scale).toBeGreaterThanOrEqual(0);
  }
});

test("a name that starts above the nests still has the dark ground behind it", () => {
  const size = { width: 390, height: 600 };
  const nests = { a: box(10, 300, 120), b: box(10, 420, 120) };
  const usual = placeThings(size, nests);
  const higher = placeThings(size, nests, { names: 270, piles: 270 });
  expect(size.height - usual.ground).toBeGreaterThan(300);
  expect(size.height - higher.ground).toBeLessThanOrEqual(262);
  expect(higher.rest.y + 12 * higher.scale + 124 * higher.eggScale).toBeLessThanOrEqual(270);
});

test("the egg hangs above the piles, so it never hides one or takes its taps", () => {
  for (const width of [360, 390, 768, 1440]) {
    const place = placeThings(
      { width, height: 420 },
      { a: box(10, 230), b: box(180, 230) },
      { piles: 170 },
    );
    expect(place.rest.y + 12 * place.scale + 124 * place.eggScale).toBeLessThanOrEqual(170);
  }
});

const COUNTS = Array.from({ length: 24 }, (_, i) => i + 1);
test.each(COUNTS)("a pile of %i stays in its nest, and every egg shows", (count) => {
  const { spots, size } = pileOf(count);
  expect(spots).toHaveLength(count);
  for (const { x, up } of spots) {
    expect(x - size / 2).toBeGreaterThanOrEqual(-0.001);
    expect(x + size / 2).toBeLessThanOrEqual(1.001);
    // Higher than this, and in two rows of nests it covers the name above it.
    expect(up + size * 1.24).toBeLessThanOrEqual(0.45);
  }
  const apart = spots.flatMap((one, i) =>
    spots.slice(i + 1).map((two) => Math.hypot(one.x - two.x, one.up - two.up)),
  );
  expect(Math.min(...apart, 1)).toBeGreaterThan(size / 2);
});

test("an egg falls to the place where it then lies", () => {
  const nest = { x: 200, y: 400, width: 200 };
  for (const count of COUNTS) {
    const { x, y, size } = landingIn(nest, count - 1);
    const { spots, size: part } = pileOf(count);
    const inner = 0.78 * nest.width;
    expect(size).toBeCloseTo(part * inner);
    expect(x).toBeCloseTo(nest.x + ((spots.at(-1)?.x ?? NaN) - 0.5) * inner);
    // From above the rim to just inside it
    expect(y + size * 1.24).toBeGreaterThan(nest.y);
    expect(y).toBeGreaterThan(nest.y - 0.2 * nest.width);
  }
});

const PHONE = { width: 390, rem: 16, listen: false, low: false };
/** A phone held sideways. There's no room under the nests. */
const SIDEWAYS = { ...PHONE, width: 740, low: true };
const COMPUTER = { ...PHONE, width: 940 };
const SHAPES = ["Triangles", "Quadrilaterals", "Circles"];
const LONG = ["Animals that live in the sea and breathe with gills", "Others"];

test.each([
  ["three numbers", ["30", "40", "50"], PHONE, 3, "big"],
  ["four numbers", ["30", "40", "50", "60"], PHONE, 2, "big"],
  ["four numbers", ["30", "40", "50", "60"], COMPUTER, 4, "big"],
  ["a long word", SHAPES, PHONE, 2, "medium"],
  ["a long word", SHAPES, COMPUTER, 3, "medium"],
  ["a few words", ["Less than 10", "10 or more"], { ...PHONE, listen: true }, 2, "medium"],
  ["a sentence", LONG, PHONE, 2, "small"],
  ["large text", ["30", "40", "50"], { ...PHONE, rem: 32 }, 3, "big"],
  [
    "large text on a small phone",
    ["30", "40", "50"],
    { ...PHONE, width: 320, rem: 32 },
    3,
    "medium",
  ],
  ["numbers, held sideways", ["30", "40", "50"], SIDEWAYS, 3, "big", true],
  [
    "words, held sideways",
    ["Less than 10", "10 or more"],
    { ...SIDEWAYS, listen: true },
    2,
    "medium",
    true,
  ],
  ["long words, held sideways", SHAPES, SIDEWAYS, 3, "medium", false],
  // "Quadrilaterals" is 294 px wide then, and its name has room for 362.
  ["a long word in large text", SHAPES, { ...PHONE, rem: 32 }, 1, "medium", false],
  [
    "a word in large text",
    ["Triangles", "Circles"],
    { ...PHONE, width: 360, rem: 32 },
    1,
    "small",
    true,
  ],
])(
  "no word of a nest's name is broken: %s (%#)",
  (_, labels, room, columns, size, beside = false) => {
    expect(layoutFor(labels, room)).toEqual({ columns, size, beside });
  },
);
