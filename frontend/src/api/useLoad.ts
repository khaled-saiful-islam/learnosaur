import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./client";

type Loaded<T> = { data: T | null; problem: ApiError | null };

type Loading<T> = Loaded<T> & {
  /** Quietly means: keep what's shown if the internet fails for a moment. */
  reload: (how?: { quietly?: boolean }) => Promise<void>;
  /** After a problem: go back to waiting, and ask again. */
  tryAgain: () => void;
  /** We know the answer without asking. Whatever is still on its way no longer counts. */
  replace: (data: T) => void;
};

const NOTHING_YET = { data: null, problem: null };

async function ask<T>(path: string): Promise<Loaded<T>> {
  try {
    return { data: await api<T>(path), problem: null };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { data: null, problem: error };
  }
}

/** The internet or the server failed for a moment. It says nothing about who may see what. */
const isHiccup = (problem: ApiError | null) =>
  problem !== null && (problem.status === 0 || problem.status >= 500);

/**
 * Get something from the server now, and again whenever someone comes back to this page. The
 * family may have signed out or changed something in another tab or on another device.
 */
export function useLoad<T>(path: string): Loading<T> {
  const [state, setState] = useState<Loaded<T>>(NOTHING_YET);
  const newest = useRef<Promise<void>>(null);

  const load = useCallback(
    ({ quietly = false } = {}) => {
      const mine: Promise<void> = ask<T>(path).then((answer) => {
        // Answers can arrive out of order. Only the newest question counts, so wait for that one.
        if (newest.current !== mine && newest.current) return newest.current;
        setState((old) => (quietly && old.data && isHiccup(answer.problem) ? old : answer));
        return undefined;
      });
      newest.current = mine;
      return mine;
    },
    [path],
  );

  useEffect(() => {
    const lookAgain = () => {
      if (document.visibilityState === "visible") void load({ quietly: true });
    };
    void load();
    window.addEventListener("focus", lookAgain);
    window.addEventListener("online", lookAgain);
    document.addEventListener("visibilitychange", lookAgain);
    return () => {
      window.removeEventListener("focus", lookAgain);
      window.removeEventListener("online", lookAgain);
      document.removeEventListener("visibilitychange", lookAgain);
    };
  }, [load]);

  const tryAgain = useCallback(() => {
    setState(NOTHING_YET);
    void load();
  }, [load]);

  const replace = useCallback((data: T) => {
    newest.current = Promise.resolve();
    setState({ data, problem: null });
  }, []);

  return { ...state, reload: load, tryAgain, replace };
}
