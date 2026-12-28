import { useLayoutEffect, useRef, useState } from "react";

/** The largest part of the screen a bar may cover */
const MOST = 1 / 3;

/** How high it is, with the curve of its ground, which lies over the page too */
function heightOf(bar: HTMLElement) {
  const edge = bar.querySelector<SVGElement>("[data-edge]")?.getBoundingClientRect().height ?? 0;
  return bar.offsetHeight + Math.ceil(edge);
}
const isHeld = (bar: HTMLElement) => getComputedStyle(bar).position === "sticky";

/**
 * For a bar that stays at the bottom of the screen while the page goes by. With very large text it
 * would cover what someone wants to read, and then it belongs at the end of the page instead.
 * It tells the page how much it covers, so the keyboard never stops behind it.
 */
export function useStays<T extends HTMLElement>() {
  const bar = useRef<T>(null);
  const [stays, setStays] = useState(true);
  useLayoutEffect(() => {
    const part = bar.current;
    if (!part) return;
    const page = document.documentElement.style;
    const measure = () => {
      const height = heightOf(part);
      setStays(height <= window.innerHeight * MOST);
      page.setProperty("--bar", isHeld(part) ? `${String(height)}px` : "0px");
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(part);
    window.addEventListener("resize", measure);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", measure);
      page.removeProperty("--bar");
    };
    // Once more when that has changed, because then it's held in another way.
  }, [stays]);
  return { bar, stays };
}
