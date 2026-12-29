import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { fitOf } from "./fit";

/** Measures the shelf before anyone sees it, and again whenever it or the text changes size. */
export function useFit(count: number, wideRows?: number) {
  const box = useRef<HTMLDivElement>(null);
  const [{ width, rem }, setSize] = useState({ width: 0, rem: 16 });
  useLayoutEffect(() => {
    const shelf = box.current;
    if (!shelf) return;
    const sizeNow = () => ({
      width: shelf.clientWidth,
      rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
    });
    let last = sizeNow();
    setSize(last);
    const watcher = new ResizeObserver(() => {
      const now = sizeNow();
      if (now.width === last.width && now.rem === last.rem) return;
      last = now;
      // Before the next picture is drawn, so nobody sees half an egg when a phone is turned
      flushSync(() => {
        setSize(now);
      });
    });
    watcher.observe(shelf);
    return () => {
      watcher.disconnect();
    };
  }, []);
  return { box, ...fitOf(width, rem, count, wideRows) };
}
