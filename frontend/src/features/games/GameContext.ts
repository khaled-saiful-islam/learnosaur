import { createContext, use } from "react";
import type { Phase } from "./Board";
import type { Voice } from "./useVoice";

/** What the frame's own pieces need to know. Boards get theirs as props: see `Board.ts`. */
type GameNow = {
  phase: Phase;
  listen: boolean;
  /** Things may be read aloud by themselves: the game is for listening, and the sound is on. */
  readsItself: boolean;
  calm: boolean;
  voice: Voice;
  why: string | null;
  done: number;
  total: number;
};

export const GameContext = createContext<GameNow | null>(null);

export function useGame(): GameNow {
  const now = use(GameContext);
  if (!now) throw new Error("This belongs inside a <Game>.");
  return now;
}
