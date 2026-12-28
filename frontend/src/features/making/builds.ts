import type { GameType, Level, Subject } from "../games/content";

/** What the parent asks for. Never who it's for: the server and the AI only hear the year (SAFE-4). */
export type Ask = {
  /** The page chooses it. Sending the same one twice is one build. */ id: string;
  year: number;
  subject: Subject;
  level: Level;
  /** null: whatever fits best */ type: GameType | null;
  /** Codes from the list, three at most */ goals: string[];
  prompt: string;
};

export type Step = "reading" | "writing" | "checking" | "ready" | "refused" | "failed";

export type Build = {
  id: string;
  step: Step;
  /** When it's ready */ game_id: string | null;
  /** Why there's no game, in words for the parent */ problem: string | null;
  /** A prompt that would work */ instead: string | null;
};

/** How many games this family can still make, and when the next one comes back. */
export type Left = { left: number; next_at: string | null };

export type Suggestion = { prompt: string; goals: string[] };

export const MOST_GOALS = 3;
export const LONGEST_PROMPT = 300;

export const isGoing = ({ step }: Build) =>
  step === "reading" || step === "writing" || step === "checking";
export const isOver = ({ step }: Build) => step === "refused" || step === "failed";
