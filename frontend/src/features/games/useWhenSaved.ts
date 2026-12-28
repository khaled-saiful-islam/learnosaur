import { useEffect, useEffectEvent } from "react";
import { onSaved } from "./results";

/** For a page that shows stars: a result that was waiting may be saved while it's open. */
export function useWhenSaved(then: () => void) {
  const tell = useEffectEvent(then);
  useEffect(
    () =>
      onSaved(() => {
        tell();
      }),
    [],
  );
}
