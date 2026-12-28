import { createContext, use } from "react";
import type { Phase } from "./Board";
import type { Voice } from "./useVoice";

/** What the frame's own pieces need to know. Boards get theirs as props: see `Board.ts`. */
export type GameNow = {
  phase: Phase;
  listen: boolean;
  /** Things may be read aloud by themselves: the game is for listening, and the sound is on. */
  readsItself: boolean;
  /** The child is being asked whether to stop. */
  asking: boolean;
  calm: boolean;
  voice: Voice;
  why: string | null;
  /** Call it when something new is asked. A tap that comes right then was for what was there before. */
  onAsked: () => void;
  done: number;
  total: number;
};

export const GameContext = createContext<GameNow | null>(null);

export function useGame(): GameNow {
  const now = use(GameContext);
  if (!now) throw new Error("This belongs inside a <Game>.");
  return now;
}
