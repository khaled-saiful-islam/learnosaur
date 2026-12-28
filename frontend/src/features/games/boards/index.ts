import type { Board } from "../Board";
import type { GameContent, GameType } from "../content";
import { PHRASES, type Phrase } from "../phrases";
import { Sort } from "./Sort";

type Kind<T extends GameType> = {
  Board: Board<T>;
  /** The heading of the finish. It's spoken too, so it comes from our own phrases. */
  finished: Phrase;
};

/** One line for each type of game. When all five are here, take away the "?". */
const KINDS: { [T in GameType]?: Kind<T> } = {
  sort: { Board: Sort, finished: PHRASES.everyEggIsHome },
};

export const isBuilt = (type: GameType) => type in KINDS;

export function kindOf<T extends GameType>({ type }: Extract<GameContent, { type: T }>): Kind<T> {
  const kind = KINDS[type];
  if (!kind) throw new Error(`There's no board for "${type}" yet.`);
  return kind;
}
