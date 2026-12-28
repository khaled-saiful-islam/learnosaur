import { useSyncExternalStore } from "react";

/** The same width as `lg:` in the styles */
const WIDE = "(min-width: 64rem)";

function onResize(then: () => void) {
  const wide = window.matchMedia(WIDE);
  wide.addEventListener("change", then);
  return () => {
    wide.removeEventListener("change", then);
  };
}

/** Is there room for two columns of text? */
export const useIsWide = () =>
  useSyncExternalStore(onResize, () => window.matchMedia(WIDE).matches);
