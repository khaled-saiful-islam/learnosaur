/** How high the hill is, from 0 to 1. The six years take the part from 0 to 1 of its width. */
export function riseAt(x: number) {
  const t = Math.min(1, Math.max(0, (x + 0.12) / 1.12));
  return 0.35 * t + 0.65 * t * t * (3 - 2 * t);
}

/** The years are the middle third of the hill, so it goes on to both ends of a very wide screen. */
export const PARTS = 3;
/** The signs stand on this part of its height, and it climbs over the rest. */
export const FOOT = 0.6;

/** The same hill in parts of its own box, for the drawing */
export const outline = (x: number) => FOOT + (1 - FOOT) * riseAt(x * PARTS - 1);
/** A pale one behind it, the other way round, so the sky opens over the largest dinosaurs */
export const farOutline = (x: number) =>
  0.62 + 0.2 * Math.sin(x * PARTS * 2.1 + 0.4) + 0.12 * Math.sin(x * PARTS * 4.7 + 1.2);
