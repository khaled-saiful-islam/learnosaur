import { useEffect } from "react";
import { useGuarded } from "../../api/useGuarded";
import { wait } from "../games/wait";
import { isGoing, type Build } from "./builds";

/** Between an answer and the next question */
const PAUSE_MS = 1_500;

/** How a build is going. It keeps asking until there's a game, or a reason why not. */
export function useBuild(id: string) {
  const build = useGuarded<Build>(`/api/builds/${encodeURIComponent(id)}`);
  const { data, reload } = build;
  const going = data !== null && isGoing(data);
  useEffect(() => {
    if (!going) return;
    let watching = true;
    /** A function, because it can change during any wait. */
    const isWatching = () => watching;
    const watch = async () => {
      while (isWatching()) {
        await wait(PAUSE_MS);
        if (isWatching()) await reload({ quietly: true });
      }
    };
    void watch();
    return () => {
      watching = false;
    };
  }, [going, reload]);
  return build;
}
