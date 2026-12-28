import type { Board } from "../Board";
import type { GameContent, GameType } from "../content";
import { PHRASES, type Phrase } from "../phrases";
import { Match } from "./Match";
import { Order } from "./Order";
import { Quick } from "./Quick";
import { Sort } from "./Sort";
import { Spot } from "./Spot";

type Kind<T extends GameType> = {
  Board: Board<T>;
  /** The heading of the finish. It's spoken too, so it comes from our own phrases. */
  finished: Phrase;
};

/** One line for each type of game. */
const KINDS: { [T in GameType]: Kind<T> } = {
  sort: { Board: Sort, finished: PHRASES.everyEggIsHome },
  match: { Board: Match, finished: PHRASES.familyIsHere },
  order: { Board: Order, finished: PHRASES.platesAreBack },
  spot: { Board: Spot, finished: PHRASES.everyFossilIsAwake },
  quick: { Board: Quick, finished: PHRASES.allTheWayHome },
};

export const kindOf = <T extends GameType>({ type }: Extract<GameContent, { type: T }>): Kind<T> =>
  KINDS[type];
