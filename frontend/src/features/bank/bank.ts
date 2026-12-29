import { api } from "../../api/client";
import { useGuarded } from "../../api/useGuarded";
import { range } from "../../ui/art/paint";
import type { GameContent } from "../games/content";
import type { Goal, ParentsGame } from "../games/games";
import type { Asked } from "./address";

/**
 * A ready-made game. It's in nobody's nest: only the family's own copy can be, so `shared_with` is
 * always empty. With it, the shelves and the menus take it for a game like any other.
 */
export type BankGame = ParentsGame & {
  topic: string;
  questions: number;
  goals: Goal[];
  /** The family's own copy, if they've taken it */ yours: string | null;
  /** For a goal that the child hasn't practised yet, or is still practising (BANK-4) */
  good_now: boolean;
};
export type OpenBankGame = BankGame & { content: GameContent };

type Sent<T extends BankGame> = Omit<T, "shared_with">;
type BankPage = { games: Sent<BankGame>[]; page: number; pages: number };

const inNoNest = <T extends BankGame>(game: Sent<T>) =>
  ({ ...game, shared_with: [] }) as unknown as T;

/**
 * Everything that was found, however many pages the server needs for it: about twenty games for a
 * year. So the shelf turns its own pages, and nobody meets a second kind of "next".
 */
async function readAll(path: string): Promise<BankGame[]> {
  const page = (number: number) => api<BankPage>(`${path}&page=${String(number)}`);
  const first = await page(1);
  const others = await Promise.all(range(first.pages - 1).map((i) => page(i + 2)));
  // Another one may have come in between two of them, and then one game is there twice.
  const all = new Map([first, ...others].flatMap(({ games }) => games).map((it) => [it.id, it]));
  return [...all.values()].map((it) => inNoNest<BankGame>(it));
}
const readOne = async (path: string) => inNoNest<OpenBankGame>(await api(path));

/** What a parent is looking for. The year is always known. */
export type Search = Omit<Asked, "year"> & { year: number };

export function useBankGames({ year, childId, subject, level, words }: Search) {
  const asked = Object.entries({ year, child_id: childId, subject, level, search: words })
    .filter(([, value]) => Boolean(value))
    .map(([name, value]) => [name, String(value)]);
  return useGuarded<BankGame[]>(`/api/bank?${new URLSearchParams(asked).toString()}`, readAll);
}

export const useBankGame = (id: string) =>
  useGuarded<OpenBankGame>(`/api/bank/${encodeURIComponent(id)}`, readOne);
