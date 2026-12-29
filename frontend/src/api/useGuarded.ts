import { useEffect, useState } from "react";
import { useRefreshMe } from "./me";
import { useLoad, type Read } from "./useLoad";

/** Get something only this person may see. If the server refuses, their page must close. */
export function useGuarded<T>(path: string, read?: Read<T>): ReturnType<typeof useLoad<T>> {
  const refreshMe = useRefreshMe();
  const loaded = useLoad<T>(path, read);
  const refusal = loaded.problem?.isRefusal ? loaded.problem : null;
  const [unexplained, setUnexplained] = useState(refusal);
  useEffect(() => {
    if (!refusal) return;
    void refreshMe().then(() => {
      setUnexplained(refusal);
    });
  }, [refusal, refreshMe]);
  // Most often the page is about to close, so a warning would only flash by. Wait and see.
  return refusal && refusal !== unexplained ? { ...loaded, problem: null } : loaded;
}
