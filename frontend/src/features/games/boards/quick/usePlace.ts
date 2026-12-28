import { useEffect, useRef, useState } from "react";
import { layoutFor, placeRun, type Place } from "./place";

/** As `sideways` in index.css */
const LOW = 500;
const NOWHERE = placeRun({ width: 0, height: 0 }, 0, []);

/** How much room there is between its own margins */
function widthInside(row: Element | null) {
  if (!row) return null;
  const { paddingLeft, paddingRight } = getComputedStyle(row);
  return row.clientWidth - (parseFloat(paddingLeft) || 0) - (parseFloat(paddingRight) || 0);
}

/** Measures the stage and its flowers, now and whenever something changes size. */
export function usePlace(choices: string[]) {
  const stage = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>(NOWHERE);
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [room, setRoom] = useState({ width: 0, rem: 16, isLow: false });
  const layout = layoutFor(choices, room);
  const { columns, size } = layout;
  const words = choices.join("|");

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => {
      const { left, top, width, height } = element.getBoundingClientRect();
      const flowers = [...element.querySelectorAll<HTMLElement>("[data-flower]")];
      const pads = flowers.map((flower) => {
        const box = flower.getBoundingClientRect();
        return { x: box.left - left + box.width / 2, top: box.top - top, bottom: box.bottom - top };
      });
      const path = element.querySelector("[data-path]")?.clientHeight ?? 0;
      setPlace(placeRun({ width, height }, path, pads));
      setSizes(flowers.map((it) => ({ width: it.offsetWidth, height: it.offsetHeight })));
      const row = widthInside(element.querySelector("[data-row]")) ?? width;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const isLow = window.innerHeight <= LOW;
      setRoom((old) =>
        old.width === row && old.rem === rem && old.isLow === isLow
          ? old
          : { width: row, rem, isLow },
      );
    };
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    for (const part of element.querySelectorAll("[data-row], [data-row] li, [data-flower]"))
      watch.observe(part);
    return () => {
      watch.disconnect();
    };
  }, [columns, size, words]);

  return { stage, place, layout, sizes };
}
