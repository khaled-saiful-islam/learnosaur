import type { Child } from "../../api/me";
import type { GameType, Level, Subject } from "../games/content";

/** A game in a child's own list. New means never finished, and then there are no best stars. */
export type ChildsGame = {
  id: string;
  title: string;
  type: GameType;
  subject: Subject;
  level: Level;
  is_new: boolean;
  best_stars: number | null;
};

export type ChildsHome = Pick<Child, "nickname" | "avatar"> & {
  /** New ones first, and then the ones shared last */ games: ChildsGame[];
};

/** All the stars of one game. Then its egg hatches. */
const PERFECT = 3;

const starsOf = ({ best_stars }: ChildsGame) => best_stars ?? 0;
const isHatched = (game: ChildsGame) => starsOf(game) === PERFECT;
export const countStars = (games: ChildsGame[]) => games.reduce((sum, it) => sum + starsOf(it), 0);

/** Each of these lives on in the valley. */
export const hatchedOf = (games: ChildsGame[]) => games.filter(isHatched);

/** How its egg looks */
export function stateOf(game: ChildsGame) {
  if (game.is_new) return "whole";
  return isHatched(game) ? "hatched" : "cracked";
}

/** What to play next: a new game, or else the one with the fewest stars. The server's order decides between two. */
export const nextOf = (games: ChildsGame[]) =>
  games.toSorted((a, b) => starsOf(a) - starsOf(b)).at(0);

export function whyNext(game: ChildsGame) {
  if (game.is_new) return "New";
  if (isHatched(game)) return "Play it again";
  return starsOf(game) === PERFECT - 1 ? "One more star to get" : "Two more stars to get";
}

/** How many eggs stand beside each other on the path, and how many rows of them fit */
export type Fits = { across: number; rows: number };

/**
 * The path in pages. One row is shared out evenly, so the last page never has a single egg on a
 * long path. With more rows, each one fills up before the next begins.
 */
export function pagesOf(games: ChildsGame[], { across, rows }: Fits) {
  const count = Math.ceil(games.length / (across * rows));
  const even = Math.ceil(games.length / count);
  const each = rows === 1 ? even : across * rows;
  return Array.from({ length: count }, (_, i) => games.slice(i * each, (i + 1) * each));
}

/** Where each page begins: which game of all of them is its first */
export const startsOf = (pages: ChildsGame[][]) =>
  pages.map((_, i) => pages.slice(0, i).reduce((sum, { length }) => sum + length, 0));
