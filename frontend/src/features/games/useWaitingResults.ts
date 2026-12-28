import { useEffect } from "react";
import type { Me } from "../../api/me";
import { onMove } from "../../ui/route";
import { forgetResults, sendWaiting } from "./results";

/** Browsers don't always notice that the internet is back. */
const LOOK_EVERY_MS = 30_000;

/**
 * Sends results that are still waiting on the device, and forgets them once the device has
 * forgotten the family. Use it once, where the app knows who is using it.
 */
export function useWaitingResults({ role, child }: Me) {
  const childId = child?.id;

  useEffect(() => {
    if (role === "guest") forgetResults();
  }, [role]);

  useEffect(() => {
    if (!childId) return;
    const look = () => void sendWaiting(childId);
    look();
    // A child who comes home from a game wants to see their stars there.
    const stopMoves = onMove(look);
    const timer = setInterval(look, LOOK_EVERY_MS);
    window.addEventListener("online", look);
    window.addEventListener("focus", look);
    return () => {
      stopMoves();
      clearInterval(timer);
      window.removeEventListener("online", look);
      window.removeEventListener("focus", look);
    };
  }, [childId]);
}
