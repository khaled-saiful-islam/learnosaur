import { clamp } from "../clamp";

/** Where the family stands. In pixels from the bottom left of the stage, and no React. */

export type Spot = {
  left: number;
  bottom: number;
  size: number;
  /** It looks to the left. They look at their parent, and at each other at the finish. */
  isTurned: boolean;
};
type Room = {
  width: number;
  /** The height of the strip on the hill where they wait */
  strip: number;
  /** The height of the ground with the shells, under that strip */
  block: number;
};

/** The place of the parent and of every baby there will be: `total` of them. */
export function familyOf(total: number, { width, strip, block }: Room, party: boolean) {
  const wide = Math.min(width - 12, Math.max(960, width * 0.52));
  const from = (width - wide) / 2;
  const tall = clamp(48, strip * 1.35, 190);
  const parent: Spot = { left: from, bottom: block - tall * 0.03, size: tall, isTurned: false };
  return { parent, babies: party ? cheering(total) : waiting(total) };

  /** Side by side on the hill, every second one a step behind */
  function waiting(count: number): Spot[] {
    const start = tall * 0.94;
    const each = (wide - start) / count;
    const size = clamp(24, Math.min(each * 2.4, strip * 0.74), 92);
    return Array.from({ length: count }, (_, i) => ({
      left: clamp(0, from + start + (i + 0.5) * each - size / 2, width - size),
      bottom: block - 2 + (i % 2) * strip * 0.2,
      size,
      isTurned: true,
    }));
  }

  /** In rows over all the ground where the shells were */
  function cheering(count: number): Spot[] {
    const high = block + strip * 0.2;
    // Every second row stands between those in front of it.
    const sizeFor = (columns: number) =>
      Math.min(wide / (columns + 0.5), high / (Math.ceil(count / columns) * 0.86 + 0.14));
    const columns = Array.from({ length: count }, (_, i) => i + 1).reduce((best, it) =>
      sizeFor(it) > sizeFor(best) ? it : best,
    );
    const rows = Math.ceil(count / columns);
    const size = clamp(20, sizeFor(columns), 150);
    const step = rows > 1 ? Math.min((high - size - 4) / (rows - 1), size * 0.86) : 0;
    const each = Math.min(wide / (columns + 0.5), size * 1.25);
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / columns);
      const here = Math.min(columns, count - row * columns);
      const between = here === columns && rows > 1 ? (row % 2 ? 0.25 : -0.25) : 0;
      const x = (i - row * columns - (here - 1) / 2 + between) * each;
      return {
        left: clamp(0, width / 2 + x - size / 2, width - size),
        bottom: 4 + (rows - 1 - row) * step,
        size,
        isTurned: x > 0,
      };
    });
  }
}
