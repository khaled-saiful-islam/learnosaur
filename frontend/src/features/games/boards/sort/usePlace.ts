import { useEffect, useRef, useState } from "react";
import { BOWL_HEIGHT, layoutFor, placeThings, type Place } from "./place";

const NOWHERE = placeThings({ width: 0, height: 0 }, {});
/** The same as `sideways` in index.css */
const SIDEWAYS = "(max-height: 500px) and (min-width: 560px)";

/** Measures the stage and its nests, now and whenever something changes size. */
export function usePlace(labels: string[], listen: boolean) {
  const stage = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>(NOWHERE);
  const [room, setRoom] = useState({ width: 0, rem: 16, low: false });
  const layout = layoutFor(labels, { ...room, listen });
  const { columns, size, beside } = layout;

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => {
      const { left, top, width, height } = element.getBoundingClientRect();
      const bowls = [...element.querySelectorAll<HTMLElement>("[data-bowl]")].map((bowl) => {
        const box = bowl.getBoundingClientRect();
        const rim = box.bottom - top - box.width * BOWL_HEIGHT;
        const at = { left: box.left - left, top: rim, width: box.width };
        return [bowl.dataset.bowl ?? "", at] as const;
      });
      const topOf = (what: string) =>
        Math.min(
          ...[...element.querySelectorAll(what)].map((it) => it.getBoundingClientRect().top - top),
        );
      const tops = { names: topOf("[data-sign]"), piles: topOf("li") };
      setPlace(placeThings({ width, height }, Object.fromEntries(bowls), tops));
      const nests = element.querySelector("ul")?.clientWidth ?? width;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const low = window.matchMedia(SIDEWAYS).matches;
      setRoom((old) => {
        const isSame = old.width === nests && old.rem === rem && old.low === low;
        return isSame ? old : { width: nests, rem, low };
      });
    };
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    for (const part of element.querySelectorAll("ul, li")) watch.observe(part);
    return () => {
      watch.disconnect();
    };
  }, [columns, size, beside]);

  return { stage, place, layout };
}
