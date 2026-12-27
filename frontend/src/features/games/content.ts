/**
 * What's inside a game. The server has the same shapes, and checks every game against them:
 * `backend/app/games/content.py`. Change both together.
 */

type Item = {
  id: string;
  /** Shown after a wrong move */
  why: string;
  /** Read aloud instead of the item's first text, when that doesn't read well, such as "3 × 4" */
  say?: string | null;
};

export type SortContent = {
  type: "sort";
  groups: { id: string; label: string }[];
  items: (Item & { text: string; group: string })[];
};

export type MatchContent = {
  type: "match";
  pairs: (Item & { left: string; right: string })[];
};

export type OrderContent = {
  type: "order";
  /** The cards are in the right order, so shuffle them before showing them. */
  items: (Item & { ask: string; cards: string[] })[];
};

export type SpotContent = {
  type: "spot";
  /** `wrong` is the position of the one line with a mistake, counted from 0. */
  items: (Item & { ask: string; lines: string[]; wrong: number; fix: string })[];
};

export type QuickContent = {
  type: "quick";
  /** `answer` is the position of the right choice, counted from 0. */
  items: (Item & { ask: string; choices: string[]; answer: number })[];
};

export type GameContent = SortContent | MatchContent | OrderContent | SpotContent | QuickContent;
export type GameType = GameContent["type"];

export type Subject = "maths" | "english" | "science" | "computing" | "humanities";
export type Level = "easy" | "medium" | "advanced";
