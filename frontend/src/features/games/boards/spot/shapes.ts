/** Stones as they were cut, in percent of any size. */

/** Rough corners, each stone a little different */
const EDGES = [
  "M1.6 14L4 3L38 0L96 2L99.2 17L98.6 80L95 97L52 100L5 98L0.4 82Z",
  "M0.4 20L3.4 4L58 1L95.4 0L99.4 12L100 76L97 95L40 100L4.6 97L1.4 78Z",
  "M1 10L6 0L44 2L94 1L98.4 14L99.8 70L96.4 98L60 99L3.6 100L0 84Z",
  "M0.8 16L4.4 2L30 1L97 0L100 20L98.8 84L94.6 100L46 98L4 99L1.2 74Z",
];
export const edgeOf = (stone: number) => EDGES[stone % EDGES.length] ?? "";

/** Where it breaks: from its top to its bottom, near where it was pecked. */
const CRACK = [
  [70, 0],
  [63, 22],
  [72, 38],
  [58, 58],
  [66, 76],
  [54, 100],
] as const;
/** A second crack, from the first one to the left side */
const BRANCH = [
  [63, 22],
  [44, 40],
  [30, 36],
  [0, 62],
] as const;

type Points = readonly (readonly [number, number])[];
const line = (points: Points) => points.map((point) => point.join(" ")).join("L");
const cut = (...points: Points) =>
  `polygon(${points.map(([x, y]) => `${String(x)}% ${String(y)}%`).join(", ")})`;

export const CRACKS = `M${line(CRACK)}M${line(BRANCH)}`;

/** The three pieces it falls into. Together they're the whole stone, and a little more around it. */
export const PIECES = [
  cut([-5, -20], [70, -20], ...CRACK.slice(0, 2), ...BRANCH.slice(1), [-5, 62]),
  cut(...BRANCH.toReversed(), ...CRACK.slice(1), [54, 125], [-5, 125], [-5, 62]),
  cut([70, -20], [105, -20], [105, 125], [54, 125], ...CRACK.toReversed()),
];
