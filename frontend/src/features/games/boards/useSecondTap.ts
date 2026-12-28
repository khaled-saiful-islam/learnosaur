import { useMemo, useRef } from "react";

const DOUBLE_TAP_MS = 500;

/**
 * Some children double-tap everything, and mean one tap. `ui/secondTap.ts` can't know that here,
 * because the same nest or plate is still under the finger. `what` is what was tapped, and `at` is
 * the tap's own time: `null` if a key did it, because keys don't double-tap.
 */
export function useSecondTap() {
  const last = useRef({ what: "", at: -Infinity });
  return useMemo(
    () => (what: string, at: number | null) => {
      if (at === null) return false;
      const again = last.current.what === what && at - last.current.at < DOUBLE_TAP_MS;
      if (!again) last.current = { what, at };
      return again;
    },
    [],
  );
}

/** When it was tapped with a finger or the mouse, or `null` if a key or a screen reader did it. */
export const tapTime = ({ detail, timeStamp }: { detail: number; timeStamp: number }) =>
  detail > 0 ? timeStamp : null;
