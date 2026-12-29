/** In rem, so an egg's words have room when someone makes the text larger. */
export const GAP = 1;
/** An arrow at the end of the shelf */
export const ARROW = 6.5;
/** One egg with its words, in one row or on a phone's two */
const EGG = 9.5;
const SMALL_EGG = 8.5;
/** From here on it's a wide shelf, and from here on the arrows stand beside it. */
const WIDE_FROM = 32;
const ARROWS_BESIDE_FROM = 44;

export type Fit = {
  columns: number;
  rows: number;
  hasPages: boolean;
  /** The arrows stand at the ends of the shelf, not below it. */ isBeside: boolean;
};

const howMany = (room: number, each: number) =>
  Math.max(1, Math.floor((room + GAP) / (each + GAP)));

/**
 * How many eggs stand side by side on a shelf of this width, and in how many rows (in px). On a wide
 * shelf that's one row, unless the page has room for more.
 */
export function fitOf(width: number, rem: number, count: number, wideRows = 1): Fit {
  const room = width / rem;
  const isWide = room >= WIDE_FROM;
  const each = isWide ? EGG : SMALL_EGG;
  const columns = howMany(room, each);
  const most = isWide ? wideRows : 2;
  if (count <= columns * most) {
    const rows = Math.max(1, Math.ceil(count / columns));
    return { columns, rows, hasPages: false, isBeside: false };
  }
  const isBeside = room >= ARROWS_BESIDE_FROM;
  const left = isBeside ? room - 2 * (ARROW + GAP) : room;
  return { columns: howMany(left, each), rows: most, hasPages: true, isBeside };
}
