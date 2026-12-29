import { useRef, useState } from "react";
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
  /** What it asks. The next round of a longer game has other questions. */
  content: GameContent;
  order: string[];
  tries: Tries;
  done: string[];
  /** Why the last move was wrong. Nothing after a right one. */
  why: string | null;
};

function startRound(content: GameContent, last?: Round): Round {
  const ids = itemsOf(content).map(({ id }) => id);
  return {
    number: (last?.number ?? 0) + 1,
    content,
    order: shuffled(ids, last?.order ?? ids),
    tries: {},
    done: [],
    why: null,
  };
}

const itemIn = ({ content }: Round, itemId: string) =>
  itemsOf(content).find(({ id }) => id === itemId);

/** One time through the game: the order, what has been tried, and what's done. */
export function useRound(first: GameContent) {
  // The page may load the same game again halfway. The round goes on with what it started with.
  const [round, setRound] = useState(() => startRound(first));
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
    const item = itemIn(now, itemId);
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
    const item = itemIn(now, itemId);
    if (!item || now.done.includes(itemId)) return null;
    return change({ ...now, why: isRight ? null : item.why });
  }

  return {
    ...round,
    total: round.order.length,
    record,
    step,
    isOver: () => newest.current.done.length === newest.current.order.length,
    /** The same questions in another order, or these ones */
    again: (content = newest.current.content) => change(startRound(content, newest.current)),
    isNow: (number: number) => newest.current.number === number,
  };
}
