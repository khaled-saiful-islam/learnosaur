import { useLayoutEffect, useRef, useState } from "react";
import type { Fits } from "./childsGames";

/** What one egg with its name needs, in letters of the usual size, so large text counts too */
const EGG_REM = 8.5;
const MOST_ACROSS = 6;
/** An arrow at each end of the path. `valley.css` gives them this much room. */
const ARROWS_REM = 11;
/** From here on the arrows stand at the ends of the path. On a phone they're under it. */
const WIDE_REM = 42;

type PathFits = Fits & { isWide: boolean };

const acrossIn = (rem: number) => Math.min(MOST_ACROSS, Math.max(1, Math.floor(rem / EGG_REM)));

function fitsIn(width: number, eggs: number): PathFits {
  const rem = width / parseFloat(getComputedStyle(document.documentElement).fontSize);
  const isWide = rem >= WIDE_REM;
  // Without arrows there's room for more of them.
  const all = acrossIn(rem);
  if (all > 4 && eggs <= all) return { across: all, rows: 1, isWide };
  const across = acrossIn(rem - (isWide ? ARROWS_REM : 0));
  if (across === 1) return { across, rows: 4, isWide };
  return { across, rows: across > 4 ? 1 : 2, isWide };
}

/** How many of these eggs fit on the path at a time. Give `path` to the box that's as wide as it can be. */
export function useFits(eggs: number) {
  const path = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState<PathFits>({ across: MOST_ACROSS, rows: 1, isWide: true });
  useLayoutEffect(() => {
    const box = path.current;
    if (!box) return;
    const measure = () => {
      if (box.clientWidth === 0) return;
      const next = fitsIn(box.clientWidth, eggs);
      setFits((now) =>
        now.across === next.across && now.rows === next.rows && now.isWide === next.isWide
          ? now
          : next,
      );
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(box);
    return () => {
      watcher.disconnect();
    };
  }, [eggs]);
  return { path, fits };
}
