import { useEffect } from "react";
import { useBusy } from "./Busy";

/**
 * Escape closes what's open, wherever the keyboard is. A tap on empty ground takes it out of the
 * question, and then the question itself wouldn't hear of it. While something is being saved it
 * does nothing, like every button.
 */
export function useEscape(close: () => void) {
  const { busy } = useBusy();
  useEffect(() => {
    if (busy) return;
    const listen = ({ key }: KeyboardEvent) => {
      if (key === "Escape") close();
    };
    document.addEventListener("keydown", listen);
    return () => {
      document.removeEventListener("keydown", listen);
    };
  }, [busy, close]);
}
