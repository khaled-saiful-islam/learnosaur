import { useState } from "react";

/**
 * Each shelf's place is kept in the browser's history, with this visit to the page. So Back from a
 * game leads to the eggs someone was looking at, and a new visit starts with the newest ones.
 */
type Visit = { shelves?: Record<string, number> } | null;

const visit = () => window.history.state as Visit;
const placeOf = (name: string) => visit()?.shelves?.[name] ?? 0;
function remember(name: string, first: number) {
  const now = visit();
  window.history.replaceState({ ...now, shelves: { ...now?.shelves, [name]: first } }, "");
}

export type Way = "newer" | "older";

/**
 * Which games are on the page that's open. We remember the first one's place, not the page's number:
 * after a phone is turned, other games fit, and the same ones should still be there.
 */
export function usePages(name: string, count: number, each: number) {
  const [first, setFirst] = useState(() => placeOf(name));
  const [turned, setTurned] = useState<Way | null>(null);
  const last = Math.max(0, Math.ceil(count / each) - 1);
  // The last game on a page may be gone. Then this is the page before it.
  const page = Math.min(Math.floor(first / each), last);
  const from = page * each;

  return {
    from,
    to: Math.min(from + each, count),
    /** The way they've just gone, or nothing if they've only arrived */ turned,
    isEnd: { newer: page === 0, older: page === last },
    turn: (way: Way) => {
      const next = way === "older" ? page + 1 : page - 1;
      if (next < 0 || next > last) return;
      setFirst(next * each);
      setTurned(way);
      remember(name, next * each);
    },
  };
}
