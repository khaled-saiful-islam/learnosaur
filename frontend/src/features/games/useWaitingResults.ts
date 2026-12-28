import { useEffect, useEffectEvent } from "react";
import type { Me } from "../../api/me";
import { forgetResults, sendWaiting } from "./results";

/** Browsers don't always notice that the internet is back. */
const LOOK_EVERY_MS = 30_000;

/**
 * Sends results that are still waiting on the device, and forgets them once the family has signed
 * out. Use it once, where the app knows who is using it. `onSaved` is for a page that shows stars.
 */
export function useWaitingResults({ role, child }: Me, onSaved?: () => void) {
  const childId = child?.id;
  const tell = useEffectEvent(() => onSaved?.());

  useEffect(() => {
    if (role === "guest") forgetResults();
  }, [role]);

  useEffect(() => {
    if (!childId) return;
    let isHere = true;
    const look = () => {
      void sendWaiting(childId).then((saved) => {
        if (isHere && saved > 0) tell();
      });
    };
    look();
    const timer = setInterval(look, LOOK_EVERY_MS);
    window.addEventListener("online", look);
    window.addEventListener("focus", look);
    return () => {
      isHere = false;
      clearInterval(timer);
      window.removeEventListener("online", look);
      window.removeEventListener("focus", look);
    };
  }, [childId]);
}
