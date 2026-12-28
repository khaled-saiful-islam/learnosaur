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
/** `listen`: a child of this game's year hears every word. */
export type OpenGame = ParentsGame & { listen: boolean; content: GameContent };

export const useGames = () => useGuarded<ParentsGame[]>("/api/games");
export const useGame = (id: string) => useGuarded<OpenGame>(`/api/games/${encodeURIComponent(id)}`);

export const SUBJECTS: Record<Subject, string> = {
  maths: "Maths",
  english: "English",
  science: "Science",
  computing: "Computing",
  humanities: "Humanities",
};
export const LEVELS: Record<Level, string> = {
  easy: "Easy",
  medium: "Medium",
  advanced: "Advanced",
};

export const countGames = (count: number) =>
  count === 0 ? "No games yet" : `${String(count)} game${count === 1 ? "" : "s"}`;
