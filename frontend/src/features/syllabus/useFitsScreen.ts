import { useLayoutEffect, useRef, useState } from "react";

/** The room above and below it */
const AROUND = 24;

/** How much of the screen the bar at the bottom covers, if there's one */
export const coveredByBar = () =>
  Number.parseFloat(document.documentElement.style.getPropertyValue("--bar")) || 0;

/**
 * Is all of it on the screen at once? Then it can stay in sight while the page goes by. If it's
 * longer it mustn't be held: its end would be out of reach, and so would a row that the keyboard goes
 * to. Null until we know. `left` is how much of the screen it leaves free, in pixels.
 */
export function useFitsScreen<T extends HTMLElement>() {
  const part = useRef<T>(null);
  const [left, setLeft] = useState<number | null>(null);
  useLayoutEffect(() => {
    const it = part.current;
    if (!it) return;
    const measure = () => {
      setLeft(window.innerHeight - coveredByBar() - AROUND - it.offsetHeight);
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(it);
    window.addEventListener("resize", measure);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return { part, left: left ?? 0, fits: left === null ? null : left >= 0 };
}
