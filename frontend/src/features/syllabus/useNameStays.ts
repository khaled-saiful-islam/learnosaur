import { useLayoutEffect, useRef, useState } from "react";

/** The largest part of the screen the name may cover */
const MOST = 1 / 3;

/**
 * The name of the open topic stays at the top while its goals go by, unless large text makes it so
 * high that it would cover them. How high it is tells the page where a line can be seen.
 */
export function useNameStays(isOpen: boolean) {
  const name = useRef<HTMLHeadingElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const part = name.current;
    if (!isOpen || !part) return;
    const measure = () => {
      setHeight(part.offsetHeight);
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(part);
    return () => {
      watcher.disconnect();
    };
  }, [isOpen]);
  const stays = isOpen && height <= window.innerHeight * MOST;
  return { name, stays, covers: stays ? height : 0 };
}
