import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./client";

type Loaded<T> = { data: T | null; problem: ApiError | null };

type Loading<T> = Loaded<T> & {
  /** The internet or the server failed for a moment, so this may not be the latest. */
  isOld: boolean;
  /** Quietly means: keep what's shown if the internet fails for a moment. */
  reload: (how?: { quietly?: boolean }) => Promise<void>;
  /** After a problem: go back to waiting, and ask again. */
  tryAgain: () => void;
  /** We know the answer without asking. Whatever is still on its way no longer counts. */
  replace: (data: T) => void;
};

const NOTHING_YET = { data: null, problem: null, isOld: false };

/** How to get it, if that takes more than one question. The same one each time the page is drawn. */
export type Read<T> = (path: string) => Promise<T>;

async function ask<T>(path: string, read: Read<T>): Promise<Loaded<T>> {
  try {
    return { data: await read(path), problem: null };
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
export function useLoad<T>(path: string, read: Read<T> = api): Loading<T> {
  const [state, setState] = useState<Loaded<T> & { isOld: boolean; path: string }>({
    ...NOTHING_YET,
    path,
  });
  const newest = useRef<Promise<void>>(null);

  const load = useCallback(
    ({ quietly = false } = {}) => {
      const mine: Promise<void> = ask<T>(path, read).then((answer) => {
        // Answers can arrive out of order. Only the newest question counts, so wait for that one.
        if (newest.current !== mine && newest.current) return newest.current;
        setState((old) => {
          const hasOne = old.path === path && old.data !== null;
          const isOld = quietly && hasOne && isHiccup(answer.problem);
          return { ...(isOld ? old : answer), isOld, path };
        });
        return undefined;
      });
      newest.current = mine;
      return mine;
    },
    [path, read],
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
    setState({ ...NOTHING_YET, path });
    void load();
  }, [load, path]);

  const replace = useCallback(
    (data: T) => {
      newest.current = Promise.resolve();
      setState({ data, problem: null, isOld: false, path });
    },
    [path],
  );

  // An answer belongs to its own address. One child's never stands under another child's name.
  const { data, problem, isOld } = state.path === path ? state : NOTHING_YET;
  return { data, problem, isOld, reload: load, tryAgain, replace };
}
