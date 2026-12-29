import { useGuarded } from "../../api/useGuarded";
import type { GameContent, GameType, Level, Subject } from "./content";

/** A game in its parent's list. */
export type ParentsGame = {
  id: string;
  title: string;
  type: GameType;
  subject: Subject;
  year: number;
  level: Level;
  /** The children who may play it */
  shared_with: string[];
};
/** Something from the syllabus that a game practises */
export type Goal = { code: string; words: string };
/** `listen`: a child of this game's year hears every word. Only a parent sees its goals and prompt. */
export type OpenGame = ParentsGame & {
  listen: boolean;
  content: GameContent;
  goals?: Goal[];
  /** What its parent asked for. Our own games have none. */ prompt?: string | null;
  /** AI made it, and a reason in it can be wrong now and then (D-30). */ read_first?: boolean;
};

/** The server picks them. A game from before D-32 can have up to 24. */
export const A_ROUND_ASKS = 12;

/**
 * One round of a game: 12 of its questions at most. `more`: the game has others too, so the next
 * round is worth asking for.
 */
export type GameToPlay = Pick<ParentsGame, "id" | "title" | "subject" | "level"> & {
  listen: boolean;
  content: GameContent;
  more?: boolean;
};

export const useGames = () => useGuarded<ParentsGame[]>("/api/games");
export const useGame = (id: string) => useGuarded<OpenGame>(`/api/games/${encodeURIComponent(id)}`);

export const SUBJECTS: Record<Subject, string> = {
  maths: "Maths",
  english: "English",
  science: "Science",
  computing: "Computing",
  humanities: "Humanities",
};
/** Where a parent starts. From there they can choose another one. */
export const FIRST_SUBJECT: Subject = "maths";
export const LEVELS: Record<Level, string> = {
  easy: "Easy",
  medium: "Medium",
  advanced: "Advanced",
};

export const countGames = (count: number) =>
  count === 0 ? "No games yet" : `${String(count)} game${count === 1 ? "" : "s"}`;
