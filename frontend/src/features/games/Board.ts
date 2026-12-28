import type { JSX } from "react";
import type { EggLook } from "../../ui/art/GameEgg";
import type { GameContent, GameType } from "./content";
import type { Voice } from "./useVoice";

/** waiting: before Play. finished: every item is done, so nothing can be moved any more. */
export type Phase = "waiting" | "playing" | "finished";

/**
 * Everything the frame gives a board, for one round. "Play again" makes a new board, so it can keep
 * what it likes in its own state. It's already on the screen while `waiting`, as a picture.
 *
 * The frame does the rest: start, progress, the reason after a wrong move, sounds, leaving and the
 * finish. Use its `<Question>`, `<Stage>` and `<Hear>` for what every board needs.
 */
export type BoardProps<T extends GameType = GameType> = {
  content: Extract<GameContent, { type: T }>;
  /** The items' IDs, in the order of this round. `inOrder` in `shuffle.ts` turns them into items. */
  order: string[];
  /**
   * Call it at the moment the child sees whether it was right. A wrong try can come again and
   * again; after a right one the item is done. The finish waits for `until`, such as an animation.
   */
  onTry: (itemId: string, isRight: boolean, until?: Promise<unknown>) => void;
  /**
   * For an item with several moves: one of them, which isn't a try of its own. After a wrong one
   * the child hears and sees the reason again.
   */
  onStep: (itemId: string, isRight: boolean) => void;
  phase: Phase;
  /** The child may not be able to read: give every word a way to be heard that isn't also a move. */
  listen: boolean;
  /** `say` stops what's being said. `speaking` is the text being said now, so you can light it up. */
  voice: Voice;
  /** This device asked for less movement: show the result at once. */
  calm: boolean;
  /** How this game's own egg looks, for `<GameEgg>` */
  egg: EggLook;
};

export type Board<T extends GameType> = (props: BoardProps<T>) => JSX.Element;
