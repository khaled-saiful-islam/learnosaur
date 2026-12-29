import type { BankGame } from "./bank";

/** What's good for the child now, the rest of the year, or all of them together */
export type ShelfName = "good" | "rest" | "all";
type ToSort = Pick<BankGame, "good_now">;
type OneShelf<T> = {
  which: ShelfName;
  games: T[];
  /** So many of them, from the first one on, are good for the child now. */ goodOnes: number;
};

/** With fewer games than this, a shelf is mostly empty. */
const FEWEST = 4;

/**
 * Which shelves there are, and what stands on each (BANK-4). What's good now always comes first. Else
 * the games keep the order they come in: the server decides that.
 */
export function shelvesOf<T extends ToSort>(games: T[]): OneShelf<T>[] {
  const good = games.filter((it) => it.good_now);
  const rest = games.filter((it) => !it.good_now);
  const goodOnes = good.length;
  const both = [...good, ...rest];
  if (both.length === 0) return [];
  if (rest.length === 0) return [{ which: "good", games: good, goodOnes }];
  if (good.length === 0) return [{ which: "rest", games: rest, goodOnes }];
  if (Math.min(good.length, rest.length) < FEWEST) return [{ which: "all", games: both, goodOnes }];
  return [
    { which: "good", games: good, goodOnes },
    { which: "rest", games: rest, goodOnes: 0 },
  ];
}
