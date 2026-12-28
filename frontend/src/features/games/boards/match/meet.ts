import type { Point } from "../useDrag";

type Box = Point & { width: number; height: number };

/** How far a half goes to fit onto another one. `x` and `y` are where they lie now. */
export function meetingAt(
  from: Point & { height: number },
  to: Point & { height: number },
  side: "top" | "bottom",
  teeth: number,
): Point {
  const y = side === "top" ? to.y + teeth - from.height : to.y + to.height - teeth;
  return { x: to.x - from.x, y: y - from.y };
}

/** The half that this one is held over. Nothing if none is close. */
export function nearest(mine: Box, others: { id: string; box: Box }[]): string | null {
  const middle = ({ x, y, width, height }: Box) => ({ x: x + width / 2, y: y + height / 2 });
  const from = middle(mine);
  const close = others.flatMap(({ id, box }) => {
    const to = middle(box);
    const [across, down] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
    // Above each other they fit together, so that's close too.
    const isClose = across < box.width * 0.7 && down < (mine.height + box.height) * 0.6;
    return isClose ? [{ id, away: Math.hypot(across, down * 0.6) }] : [];
  });
  return close.toSorted((a, b) => a.away - b.away)[0]?.id ?? null;
}
