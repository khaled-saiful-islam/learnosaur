import { onLeave } from "../ui/onLeave";
import { api, ApiError } from "./client";
import { useShowMe } from "./me";

const A_WEEK = 7 * 24 * 60 * 60;

/** Another tab may be in front, where a child is playing. */
const untilSeen = () =>
  new Promise<void>((resolve) => {
    const look = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", look);
      resolve();
    };
    document.addEventListener("visibilitychange", look);
    look();
  });

function storeOurHalf(key: string) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `learnosaur_page=${key}; Path=/; Max-Age=${String(A_WEEK)}; SameSite=Lax${secure}`;
}

/**
 * Send what makes this person the parent, then open their area. If they leave the page before that,
 * a child may be holding the device by then, so nothing opens (ACC-10). The browser stores its half
 * of the parent's key by itself, but the server also wants the half that only this page has (D-21).
 */
export function useBecomeParent() {
  const showMe = useShowMe();
  return async (path: string, json: unknown, celebrate?: () => Promise<void>) => {
    const stop = new AbortController();
    let left = false;
    const stopWatching = onLeave(() => {
      left = true;
      stop.abort();
    });
    /** A function, because it can change during any wait. */
    const hasLeft = () => left;
    try {
      const { key } = await api<{ key: string }>(path, { method: "POST", json, stop });
      await celebrate?.();
      await untilSeen();
      if (!hasLeft()) {
        storeOurHalf(key);
        // No need to ask who this is now. That would be one more wait to walk away from.
        showMe({ role: "parent", child: null });
        return;
      }
    } catch (error) {
      if (!hasLeft()) throw error;
    } finally {
      stopWatching();
    }
    throw new ApiError(401, "You were away, so type your password again.");
  };
}
