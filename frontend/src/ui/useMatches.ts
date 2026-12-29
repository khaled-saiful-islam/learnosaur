import { useCallback, useSyncExternalStore } from "react";

/** Is the screen like that now? For what styles alone can't change. */
export function useMatches(query: string) {
  const onChange = useCallback(
    (then: () => void) => {
      const now = window.matchMedia(query);
      now.addEventListener("change", then);
      return () => {
        now.removeEventListener("change", then);
      };
    },
    [query],
  );
  return useSyncExternalStore(onChange, () => window.matchMedia(query).matches);
}
