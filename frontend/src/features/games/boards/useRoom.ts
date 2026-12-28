import { useEffect, useRef, useState } from "react";

export type Room = {
  width: number;
  /** What's left on the screen between the question and the progress */
  height: number;
  /** One rem */
  rem: number;
  /** The height of what stands on the ground */
  block: number;
  /** The page is longer than the screen, so a finger has to be able to scroll it. */
  scrolls: boolean;
};

type Measured = Room & { window: string };
const NOTHING: Measured = { width: 0, height: 0, rem: 16, block: 0, scrolls: false, window: "" };

/**
 * Measures the room a board has, now and whenever something changes size. The question gets taller
 * when it explains a wrong move. Then nothing below may change size, so the most room counts.
 */
export function useRoom() {
  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(NOTHING);

  useEffect(() => {
    const element = stage.current;
    const page = element?.closest("main");
    if (!element || !page) return;
    const measure = () => {
      const [box, all] = [element.getBoundingClientRect(), page.getBoundingClientRect()];
      const around = box.top - all.top + (all.bottom - box.bottom);
      const now = {
        width: box.width,
        rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
        // Not the width of the page: a scroll bar that comes and goes changes that.
        window: `${String(window.innerWidth)} ${String(window.innerHeight)}`,
        block: element.querySelector("[data-block]")?.getBoundingClientRect().height ?? 0,
        scrolls: all.height > window.innerHeight + 1,
      };
      setRoom((old) => {
        const isSame = old.rem === now.rem && old.window === now.window;
        const height = Math.max(window.innerHeight - around, isSame ? old.height : 0);
        const next = { ...now, height };
        const keys = Object.keys(next) as (keyof Measured)[];
        return keys.every((key) => next[key] === old[key]) ? old : next;
      });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    watch.observe(page);
    for (const part of element.querySelectorAll("[data-block]")) watch.observe(part);
    window.addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  return { stage, room };
}
