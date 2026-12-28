import { useLayoutEffect, useRef } from "react";

/**
 * What someone pressed is gone, so the keyboard and a screen reader go on from here. Not if they've
 * gone somewhere else meanwhile.
 */
export function useGoOnFrom<T extends HTMLElement>(when: boolean) {
  const here = useRef<T>(null);
  useLayoutEffect(() => {
    if (when && document.activeElement === document.body)
      here.current?.focus({ preventScroll: true });
  }, [when]);
  return here;
}
