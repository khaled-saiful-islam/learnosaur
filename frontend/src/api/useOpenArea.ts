import { onLeave } from "../ui/onLeave";
import { api, ApiError } from "./client";
import { useShowMe, type Me } from "./me";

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

type How<Reply> = {
  json: unknown;
  /** Who is in now. Null means nobody yet: the server has another question. */
  who: (reply: Reply) => Me | null;
  /** What to say to someone who left, and is still here after all */ away: string;
  /** Something to watch before the area opens */ celebrate?: () => Promise<void>;
  /** They left before we know who they are. */ onLeft?: () => void;
};

/**
 * Send a password or a PIN, then open that person's area. If they leave the page before that,
 * somebody else may be holding the device by then, so nothing opens (ACC-10). The browser stores
 * its half of the key by itself, but the server also wants the half that only this page has (D-21).
 */
export function useOpenArea() {
  const showMe = useShowMe();
  return async <Reply extends { key: string | null }>(
    path: string,
    { json, who, away, celebrate, onLeft }: How<Reply>,
  ): Promise<Reply> => {
    const stop = new AbortController();
    let left = false;
    const stopWatching = onLeave(() => {
      if (left) return;
      left = true;
      stop.abort();
      onLeft?.();
    });
    /** A function, because it can change during any wait. */
    const hasLeft = () => left;
    try {
      const reply = await api<Reply>(path, { method: "POST", json, stop });
      await celebrate?.();
      await untilSeen();
      if (!hasLeft()) {
        // From here on, another page means that they came in.
        stopWatching();
        const me = who(reply);
        if (me && reply.key) {
          storeOurHalf(reply.key);
          // No need to ask who this is now. That would be one more wait to walk away from.
          showMe(me);
        }
        return reply;
      }
    } catch (error) {
      if (!hasLeft()) throw error;
    } finally {
      stopWatching();
    }
    throw new ApiError(401, away);
  };
}
