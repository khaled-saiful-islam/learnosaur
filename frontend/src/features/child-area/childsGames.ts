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
  /** New ones first */ games: ChildsGame[];
};
