import { useMemo, useRef, useState } from "react";
import type { GameContent } from "./content";
import { shuffled } from "./shuffle";
import type { Tries } from "./stars";

export const itemsOf = (content: GameContent) =>
  content.type === "match" ? content.pairs : content.items;

/** The server takes no more than this for one item. */
const MOST_TRIES = 99;

type Round = {
  /** Counts up with each "Play again" */
  number: number;
  order: string[];
  tries: Tries;
  done: string[];
  /** Why the last move was wrong. Nothing after a right one. */
  why: string | null;
};

const startRound = (ids: string[], last?: Round): Round => ({
  number: (last?.number ?? 0) + 1,
  order: shuffled(ids, last?.order ?? ids),
  tries: {},
  done: [],
  why: null,
});

/** One time through the game: the order, what has been tried, and what's done. */
export function useRound(content: GameContent) {
  // The page may load the same game again halfway. The round goes on with what it started with.
  const [items] = useState(() => itemsOf(content));
  const ids = useMemo(() => items.map(({ id }) => id), [items]);
  const [round, setRound] = useState(() => startRound(ids));
  /** Two taps can come before React has drawn the first one. */
  const newest = useRef(round);

  function change(next: Round) {
    newest.current = next;
    setRound(next);
    return next;
  }

  /** Nothing if it doesn't count, because the item was already done. */
  function record(itemId: string, isRight: boolean): Round | null {
    const now = newest.current;
    const item = items.find(({ id }) => id === itemId);
    if (!item || now.done.includes(itemId)) return null;
    return change({
      ...now,
      tries: { ...now.tries, [itemId]: Math.min(MOST_TRIES, (now.tries[itemId] ?? 0) + 1) },
      done: isRight ? [...now.done, itemId] : now.done,
      why: isRight ? null : item.why,
    });
  }

  /** Part of a try, so nothing is counted. After a wrong step its reason is shown again. */
  function step(itemId: string, isRight: boolean): Round | null {
    const now = newest.current;
    const item = items.find(({ id }) => id === itemId);
    if (!item || now.done.includes(itemId)) return null;
    return change({ ...now, why: isRight ? null : item.why });
  }

  return {
    ...round,
    total: ids.length,
    record,
    step,
    isOver: () => newest.current.done.length === ids.length,
    again: () => change(startRound(ids, newest.current)),
    isNow: (number: number) => newest.current.number === number,
  };
}
